import { toUint8 } from './lib/bytes';

const DB_NAME = 'manga-reader-files';
const STORE = 'files';
const memoryFallback = new Map();

let dbPromise = null;

function hasIndexedDb() {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openDb() {
  if (!hasIndexedDb()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('No se pudo abrir IndexedDB.'));
  });
  return dbPromise;
}

async function getDb() {
  try {
    return await openDb();
  } catch (error) {
    return null;
  }
}

function runTransaction(db, mode, action) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    action(tx.objectStore(STORE));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Error de almacenamiento.'));
    tx.onabort = () => reject(tx.error || new Error('Operación cancelada.'));
  });
}

export async function putFile(key, bytes) {
  const copy = new Uint8Array(bytes);
  const db = await getDb();
  if (!db) {
    memoryFallback.set(key, copy);
    return;
  }
  await runTransaction(db, 'readwrite', (store) => store.put(copy.buffer, key));
}

export async function putFileFromUri() {
  throw new Error('La copia directa solo está disponible en la app móvil.');
}

export async function getUriSize() {
  // En web el tamaño ya viene del File seleccionado; no hace falta consultarlo.
  return 0;
}

export async function readFileHeader(key, length = 16) {
  const bytes = await getFile(key);
  return bytes ? bytes.subarray(0, length) : new Uint8Array(0);
}

export async function readUriHeader(uri, length = 16) {
  const bytes = await bytesFromUri(uri);
  return bytes.subarray(0, length);
}

export async function getFile(key) {
  const db = await getDb();
  if (!db) {
    const memory = memoryFallback.get(key);
    return memory ? new Uint8Array(memory) : null;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const request = tx.objectStore(STORE).get(key);
    request.onsuccess = () => {
      const stored = request.result;
      if (!stored) resolve(null);
      else if (stored instanceof ArrayBuffer) resolve(new Uint8Array(stored));
      else resolve(toUint8(stored));
    };
    request.onerror = () => reject(request.error || new Error('No se pudo leer el archivo.'));
  });
}

export async function deleteFile(key) {
  memoryFallback.delete(key);
  const db = await getDb();
  if (!db) return;
  await runTransaction(db, 'readwrite', (store) => store.delete(key));
}

// Datos derivados y regenerables (portadas y caché de páginas). En web se
// guardan en el mismo IndexedDB, pero con un prefijo distinto.
const CACHE_PREFIX = 'cache:';

export function putCacheFile(key, bytes) {
  return putFile(`${CACHE_PREFIX}${key}`, bytes);
}

export function getCacheFile(key) {
  return getFile(`${CACHE_PREFIX}${key}`);
}

export function deleteCacheFile(key) {
  return deleteFile(`${CACHE_PREFIX}${key}`);
}

export async function bytesFromUri(uri) {
  const response = await fetch(uri);
  if (!response.ok && !String(uri).startsWith('data:')) {
    throw new Error(`No se pudo leer el archivo (${response.status}).`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

// En web no existen rutas de archivo persistentes: las páginas se guardan en
// IndexedDB y se sirven como blob URLs mientras la app está abierta.
export async function fileExists(uri) {
  return typeof uri === 'string' && (uri.startsWith('data:') || uri.startsWith('blob:'));
}

export async function deleteUri() {
  // Los blob URLs se liberan con releasePageUri.
}

export function getFilePath() {
  return null;
}
