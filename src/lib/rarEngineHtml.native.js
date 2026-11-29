import { UNRAR_JS, UNRAR_WASM_BASE64 } from './unrarEngine.native';

// Puente que se ejecuta dentro del WebView oculto. Extrae CBR con el mismo
// motor WASM que usa la versión web, por lo que admite RAR4 y RAR5.
//
// El archivo se transfiere por trozos para no enviar un único mensaje enorme
// con el CBR completo en base64. Las imágenes también se devuelven una a una.
const BRIDGE = `
(function () {
  var WASM_B64 = ${JSON.stringify(UNRAR_WASM_BASE64)};
  var enginePromise = null;
  var session = null;
  var queue = Promise.resolve();
  var lastSeq = 0;

  function b64ToBytes(value) {
    var binary = atob(value);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function bytesToB64(bytes) {
    var binary = '';
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function isImageName(name) {
    return /\\.(jpe?g|png|webp|gif|avif|bmp|svg)$/i.test(name);
  }

  function looksImage(b) {
    if (!b || !b.length) return false;
    if (b[0] === 0xff && b[1] === 0xd8) return true;
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return true;
    if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return true;
    if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57) return true;
    if (b[0] === 0x42 && b[1] === 0x4d) return true;
    if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return true;
    return false;
  }

  function getEngine() {
    if (!enginePromise) {
      var wasm = b64ToBytes(WASM_B64);
      enginePromise = Module({ wasmBinary: wasm, print: function () {}, printErr: function () {} });
    }
    return enginePromise;
  }

  function post(object) {
    window.ReactNativeWebView.postMessage(JSON.stringify(object));
  }

  function yieldToBridge() {
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
  }

  async function begin(data) {
    if (session) {
      try {
        if (session.module && session.path) session.module.FS.unlink(session.path);
      } catch (error) {
        // limpieza best-effort
      }
      session = null;
    }
    var m = await getEngine();
    var path = '/rar_' + data.id + '.rar';
    m.FS.writeFile(path, new Uint8Array(0));
    session = {
      id: data.id,
      mode: data.mode || 'all',
      path: path,
      size: data.size || 0,
      received: 0,
      module: m,
    };
    post({ id: data.id, type: 'ack' });
  }

  function append(data) {
    if (!session || session.id !== data.id) {
      throw new Error('La sesión de extracción RAR no es válida.');
    }
    var bytes = b64ToBytes(data.data);
    var stream = session.module.FS.open(session.path, 'a');
    try {
      session.module.FS.write(stream, bytes, 0, bytes.length);
    } finally {
      session.module.FS.close(stream);
    }
    session.received += bytes.length;
    post({ id: data.id, type: 'ack' });
  }

  async function postFile(id, name, bytes) {
    post({ id: id, type: 'file', name: name, base64: bytesToB64(bytes) });
    await yieldToBridge();
  }

  async function extract(id) {
    var current = session;
    var archive = null;
    var command = null;
    try {
      if (!current || current.id !== id) {
        throw new Error('La sesión de extracción RAR no es válida.');
      }
      if (current.received !== current.size) {
        throw new Error('La transferencia del CBR quedó incompleta.');
      }

      var m = current.module;
      command = new m.CommandData();
      archive = new m.Archive(command);
      if (!archive.openFile(current.path) || !archive.isArchive(true)) {
        throw new Error('El archivo no es un RAR válido.');
      }

      while (archive.readHeader() > 0) {
        var type = archive.getHeaderType();
        if (type === m.FILE_HEAD_VALUE) {
          if (!archive.isDirectory()) {
            var name = archive.getFileName();
            var wanted = current.mode === 'comicInfo'
              ? /(^|\\/)comicinfo\\.xml$/i.test(name)
              : true;
            if (wanted) {
              var vector = archive.readFileData();
              try {
                var pointer = m.getFileDataPtr(vector);
                var size = m.getFileDataSize(vector);
                if (pointer && size > 0) {
                  var bytes = new Uint8Array(m.HEAPU8.buffer, pointer, size).slice();
                  var image = isImageName(name) || looksImage(bytes);
                  if (current.mode === 'comicInfo') {
                    await postFile(id, name, bytes);
                    break;
                  }
                  if (current.mode === 'first') {
                    if (image) {
                      await postFile(id, name, bytes);
                      break;
                    }
                  } else if (image) {
                    await postFile(id, name, bytes);
                  }
                }
              } finally {
                if (vector && typeof vector.delete === 'function') vector.delete();
              }
            }
          }
        } else if (type === m.ENDARC_HEAD_VALUE) {
          break;
        }
        archive.seekToNext();
      }

      post({ id: id, type: 'done' });
    } catch (error) {
      post({ id: id, type: 'error', error: (error && error.message) || String(error) });
    } finally {
      try {
        if (archive && typeof archive.delete === 'function') archive.delete();
        if (command && typeof command.delete === 'function') command.delete();
        if (current && current.module && current.module.FS) current.module.FS.unlink(current.path);
      } catch (error) {
        // limpieza best-effort
      }
      if (session === current) session = null;
    }
  }

  async function handleMessage(data) {
    if (!data || !data.type) return;
    if (data.type === 'begin') {
      await begin(data);
    } else if (data.type === 'chunk') {
      append(data);
    } else if (data.type === 'finish') {
      await extract(data.id);
    }
  }

  function onMessage(event) {
    var data;
    try {
      data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
    } catch (error) {
      return;
    }
    if (data && data.id) {
      if (typeof data.seq === 'number') {
        if (data.seq <= lastSeq) return;
        lastSeq = data.seq;
      }
      queue = queue.then(function () { return handleMessage(data); }).catch(function (error) {
        post({ id: data.id, type: 'error', error: (error && error.message) || String(error) });
        try {
          if (session && session.module && session.path) session.module.FS.unlink(session.path);
        } catch (cleanupError) {
          // limpieza best-effort
        }
        session = null;
      });
    }
  }

  document.addEventListener('message', onMessage);
  window.addEventListener('message', onMessage);
  post({ type: 'ready' });
})();
`;

const SAFE_ENGINE = UNRAR_JS.replace(/<\/script/gi, '<\\/script');

export const RAR_ENGINE_HTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>RAR</title>
</head>
<body>
<script>${SAFE_ENGINE}</script>
<script>${BRIDGE}</script>
</body>
</html>`;
