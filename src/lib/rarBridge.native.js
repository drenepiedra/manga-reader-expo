import { fromBase64, toBase64, toUint8 } from './bytes';

// Puente entre React Native y el WebView oculto que ejecuta UnRAR (WASM).
// El CBR se envía por trozos con confirmación (backpressure) y las imágenes se
// reciben una a una, para no mantener un único mensaje gigante en memoria.

let view = null;
let ready = false;
let readyWaiters = [];
let sequence = 0;
let messageSeq = 0;
const pending = new Map();
const READY_TIMEOUT = 20000;
const EXTRACT_TIMEOUT = 300000;
const CHUNK_SIZE = 512 * 1024;
const ACK_TIMEOUT = 60000;

export function setRarView(ref) {
  if (view !== ref) {
    view = ref;
    ready = false;
  }
}

export function resetRarReady() {
  ready = false;
}

function resolveReady() {
  ready = true;
  const waiters = readyWaiters;
  readyWaiters = [];
  waiters.forEach((waiter) => waiter.resolve());
}

function waitReady() {
  if (ready && view) return Promise.resolve();
  if (!view) return Promise.reject(new Error('El motor RAR no está disponible.'));

  return new Promise((resolve, reject) => {
    const waiter = {
      resolve: () => {
        clearTimeout(timer);
        resolve();
      },
      reject: (error) => {
        clearTimeout(timer);
        reject(error);
      },
    };

    const timer = setTimeout(() => {
      readyWaiters = readyWaiters.filter((entry) => entry !== waiter);
      reject(new Error('El motor RAR no está listo.'));
    }, READY_TIMEOUT);

    readyWaiters.push(waiter);
  });
}

function clearEntry(id, entry) {
  if (entry.timer) clearTimeout(entry.timer);
  if (entry.ackWait) {
    entry.ackWait.reject(new Error('La extracción del CBR se interrumpió.'));
    entry.ackWait = null;
  }
  pending.delete(id);
}

function failEntry(id, entry, error) {
  clearEntry(id, entry);
  entry.reject(error);
}

function armTimeout(id, entry) {
  if (entry.timer) clearTimeout(entry.timer);
  entry.timer = setTimeout(() => {
    failEntry(id, entry, new Error('La extracción del CBR tardó demasiado.'));
  }, EXTRACT_TIMEOUT);
}

export function handleRarMessage(event) {
  let message;
  try {
    message = JSON.parse(event.nativeEvent.data);
  } catch (error) {
    return;
  }

  if (message.type === 'ready') {
    resolveReady();
    return;
  }

  const entry = pending.get(message.id);
  if (!entry) return;

  if (message.type === 'ack') {
    armTimeout(message.id, entry);
    if (entry.ackWait) {
      const waiter = entry.ackWait;
      entry.ackWait = null;
      waiter.resolve();
    }
    return;
  }

  if (message.type === 'file') {
    entry.files.push({ name: message.name, bytes: fromBase64(message.base64) });
    armTimeout(message.id, entry);
    return;
  }

  if (message.type === 'error' || message.error) {
    failEntry(message.id, entry, new Error(message.error || 'No se pudo extraer el CBR.'));
    return;
  }

  if (message.type === 'done') {
    clearEntry(message.id, entry);
    entry.resolve(entry.files);
    return;
  }

  // Compatibilidad con respuestas antiguas que traían todos los archivos juntos.
  if (Array.isArray(message.files)) {
    clearEntry(message.id, entry);
    entry.resolve(
      message.files.map((file) => ({ name: file.name, bytes: fromBase64(file.base64) }))
    );
  }
}

function waitAck(id) {
  const entry = pending.get(id);
  if (!entry) return Promise.reject(new Error('La extracción del CBR se interrumpió.'));

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      entry.ackWait = null;
      reject(new Error('El motor RAR no respondió.'));
    }, ACK_TIMEOUT);

    function resolveAck() {
      clearTimeout(timer);
      resolve();
    }

    function rejectAck(error) {
      clearTimeout(timer);
      reject(error);
    }

    entry.ackWait = { resolve: resolveAck, reject: rejectAck };
  });
}

export function markRarFailed(reason) {
  const error = new Error(reason || 'No se pudo iniciar el motor RAR.');
  ready = false;

  const waiters = readyWaiters;
  readyWaiters = [];
  waiters.forEach((waiter) => waiter.reject(error));

  Array.from(pending.entries()).forEach(([id, entry]) => {
    failEntry(id, entry, error);
  });
}

export async function extractWithRarWebView(buffer, mode = 'all') {
  if (!view) throw new Error('El motor RAR no está disponible.');
  await waitReady();

  const bytes = toUint8(buffer);
  const id = `r${Date.now()}_${++sequence}`;

  return new Promise((resolve, reject) => {
    const entry = { files: [], resolve, reject, timer: null, ackWait: null };
    pending.set(id, entry);
    armTimeout(id, entry);

    (async () => {
      try {
        view.postMessage(
          JSON.stringify({ type: 'begin', id, mode, size: bytes.length, seq: ++messageSeq })
        );
        await waitAck(id);

        for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
          if (!pending.has(id)) return;
          const chunk = bytes.subarray(offset, Math.min(offset + CHUNK_SIZE, bytes.length));
          view.postMessage(
            JSON.stringify({ type: 'chunk', id, data: toBase64(chunk), seq: ++messageSeq })
          );
          await waitAck(id);
        }

        if (!pending.has(id)) return;
        view.postMessage(JSON.stringify({ type: 'finish', id, seq: ++messageSeq }));
      } catch (error) {
        const current = pending.get(id);
        if (current) failEntry(id, current, error);
      }
    })();
  });
}
