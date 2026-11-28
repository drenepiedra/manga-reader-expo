import { detectImageMime, pagesFromExtracted } from './archive';
import { isImageName } from '../format';
import { decodeTextSmart } from './bytes';
import { parseComicInfo } from './comicInfo';
import {
  extractCbrComicInfoPure,
  extractCbrCoverPure,
  parseCbrPure,
} from './rarPure';

let modulePromise = null;
let queue = Promise.resolve();

function loadEngine() {
  if (modulePromise) return modulePromise;

  modulePromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      reject(new Error('El motor RAR necesita un navegador.'));
      return;
    }

    const start = () => {
      const factory = window.Module;
      if (typeof factory !== 'function') {
        reject(new Error('No se pudo iniciar el motor RAR.'));
        return;
      }
      factory({
        print: () => {},
        printErr: () => {},
      })
        .then((module) => resolve(module))
        .catch((error) => reject(error));
    };

    if (typeof window.Module === 'function') {
      start();
      return;
    }

    const script = document.createElement('script');
    script.src = new URL('unrar/unrar.js', document.baseURI).href;
    script.async = true;
    script.onload = start;
    script.onerror = () => reject(new Error('No se pudo cargar el motor RAR de la web.'));
    document.head.appendChild(script);
  });

  return modulePromise;
}

async function extractWithWasm(arrayBuffer, options = {}) {
  const { firstImageOnly = false, namePattern = null } = options;
  const module = await loadEngine();
  const path = `/manga-${Date.now()}-${Math.random().toString(36).slice(2)}.rar`;
  let archive = null;
  let command = null;

  try {
    module.FS.writeFile(path, new Uint8Array(arrayBuffer));
    command = new module.CommandData();
    archive = new module.Archive(command);

    if (!archive.openFile(path) || !archive.isArchive(true)) {
      throw new Error('El archivo no es un RAR válido.');
    }

    const entries = [];
    while (archive.readHeader() > 0) {
      const type = archive.getHeaderType();
      if (type === module.FILE_HEAD_VALUE) {
        if (!archive.isDirectory()) {
          const name = archive.getFileName();
          const wanted = !namePattern || namePattern.test(name);

          if (wanted) {
            const vector = archive.readFileData();
            try {
              const pointer = module.getFileDataPtr(vector);
              const size = module.getFileDataSize(vector);
              if (pointer && size > 0) {
                const bytes = new Uint8Array(module.HEAPU8.buffer, pointer, size).slice();
                const isImage = isImageName(name) || Boolean(detectImageMime(bytes));
                if (namePattern) {
                  entries.push({ name, bytes });
                } else if (!firstImageOnly || isImage) {
                  entries.push({ name, bytes });
                }
                if (firstImageOnly && isImage) break;
                if (namePattern) break;
              }
            } finally {
              if (vector && typeof vector.delete === 'function') vector.delete();
            }
          }
        }
      } else if (type === module.ENDARC_HEAD_VALUE) {
        break;
      }
      archive.seekToNext();
    }

    if (!entries.length && !namePattern) throw new Error('El RAR no contiene archivos.');
    return entries;
  } finally {
    try {
      if (archive && typeof archive.delete === 'function') archive.delete();
      if (command && typeof command.delete === 'function') command.delete();
    } catch (error) {
      // limpieza best-effort
    }
    try {
      module.FS.unlink(path);
    } catch (error) {
      // limpieza best-effort
    }
  }
}

export function parseCbr(arrayBuffer) {
  const task = queue.then(async () => {
    if (typeof WebAssembly === 'undefined') {
      try {
        return parseCbrPure(arrayBuffer);
      } catch (error) {
        throw new Error(
          'No se pudo abrir el CBR: este RAR necesita WebAssembly y está desactivado en el navegador. Actívalo en los Escudos/Ajustes de Brave o usa otro navegador. También puedes extraer las imágenes y guardarlas como CBZ.'
        );
      }
    }

    let entries;
    try {
      entries = await extractWithWasm(arrayBuffer);
    } catch (wasmError) {
      // Respaldo puro en JS (RAR4) por si el motor WASM falla.
      try {
        return parseCbrPure(arrayBuffer);
      } catch (pureError) {
        const wasmMessage = wasmError.message || 'El motor RAR no pudo abrir el archivo.';
        const pureMessage = pureError.message || '';
        const hint =
          typeof WebAssembly === 'undefined'
            ? ' WebAssembly está desactivado en este navegador.'
            : ' Si usas Brave, revisa que los Escudos no estén bloqueando WebAssembly para este sitio.';
        throw new Error(
          `No se pudo abrir el CBR. ${wasmMessage}${pureMessage ? ` Respaldo: ${pureMessage}` : ''}${hint} Comprueba también que el RAR no esté cifrado ni dividido en varias partes (part1, part2…).`
        );
      }
    }

    if (!entries.length) {
      throw new Error(
        'El RAR no contiene archivos extraíbles. Puede estar protegido con contraseña o ser un archivo dividido en partes.'
      );
    }

    const pages = pagesFromExtracted(entries, 'El CBR');
    return { pages, count: pages.length };
  });
  queue = task.catch(() => {});
  return task;
}

// Extrae solo la primera imagen del RAR para usarla como portada.
export function extractCbrCover(arrayBuffer) {
  const task = queue.then(async () => {
    if (typeof WebAssembly === 'undefined') return extractCbrCoverPure(arrayBuffer);
    try {
      const entries = await extractWithWasm(arrayBuffer, { firstImageOnly: true });
      return entries[0] || null;
    } catch (error) {
      return extractCbrCoverPure(arrayBuffer);
    }
  });
  queue = task.catch(() => null);
  return task;
}

// Lee ComicInfo.xml sin extraer las imágenes.
export function extractCbrComicInfo(arrayBuffer) {
  const task = queue.then(async () => {
    if (typeof WebAssembly === 'undefined') return extractCbrComicInfoPure(arrayBuffer);
    try {
      const entries = await extractWithWasm(arrayBuffer, {
        namePattern: /(^|\/)comicinfo\.xml$/i,
      });
      if (!entries.length) return null;
      return parseComicInfo(decodeTextSmart(entries[0].bytes));
    } catch (error) {
      return extractCbrComicInfoPure(arrayBuffer);
    }
  });
  queue = task.catch(() => null);
  return task;
}
