import * as FileSystem from 'expo-file-system/legacy';
import { fromBase64, toBase64 } from './lib/bytes';

const ROOT = `${FileSystem.documentDirectory || ''}manga-reader/`;

async function ensureRoot() {
  try {
    const info = await FileSystem.getInfoAsync(ROOT);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(ROOT, { intermediates: true });
    }
  } catch (error) {
    // Si el directorio ya existe, continuamos.
  }
}

function pathFor(key) {
  return `${ROOT}${encodeURIComponent(key)}.bin`;
}

export function getFilePath(key) {
  return pathFor(key);
}

export async function putFile(key, bytes) {
  await ensureRoot();
  await FileSystem.writeAsStringAsync(pathFor(key), toBase64(bytes), {
    encoding: 'base64',
  });
}

export async function putFileFromUri(key, uri) {
  await ensureRoot();
  const destination = pathFor(key);

  // Si el origen es un archivo local (p. ej. la caché del picker en iOS),
  // moverlo es instantáneo y no duplica el espacio en disco.
  if (String(uri).startsWith('file://')) {
    try {
      await FileSystem.moveAsync({ from: uri, to: destination });
      const info = await FileSystem.getInfoAsync(destination);
      return Number(info.size) || 0;
    } catch (error) {
      // Volúmenes distintos o permisos: copiamos de forma normal.
    }
  }

  await FileSystem.copyAsync({ from: uri, to: destination });
  const info = await FileSystem.getInfoAsync(destination);
  return Number(info.size) || 0;
}

export async function getUriSize(uri) {
  const info = await FileSystem.getInfoAsync(uri);
  return Number(info.size) || 0;
}

export async function readFileHeader(key, length = 16) {
  const base64 = await FileSystem.readAsStringAsync(pathFor(key), {
    encoding: 'base64',
    position: 0,
    length,
  });
  return fromBase64(base64);
}

export async function readUriHeader(uri, length = 16) {
  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: 'base64',
    position: 0,
    length,
  });
  return fromBase64(base64);
}

export async function getFile(key) {
  const base64 = await FileSystem.readAsStringAsync(pathFor(key), { encoding: 'base64' });
  return fromBase64(base64);
}

export async function deleteFile(key) {
  try {
    await FileSystem.deleteAsync(pathFor(key), { idempotent: true });
  } catch (error) {
    // silencioso
  }
}

// Portadas y caché de páginas son datos derivados/regenerables: van a Caches,
// no a Documents, para cumplir las guías de almacenamiento de iOS y no
// ocupar copias de seguridad con datos que se pueden recrear.
const CACHE_ROOT = `${FileSystem.cacheDirectory || ''}manga-reader/`;

async function ensureCacheRoot() {
  try {
    const info = await FileSystem.getInfoAsync(CACHE_ROOT);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(CACHE_ROOT, { intermediates: true });
    }
  } catch (error) {
    // Si ya existe, continuamos.
  }
}

function cachePathFor(key) {
  return `${CACHE_ROOT}${encodeURIComponent(key)}.bin`;
}

export async function putCacheFile(key, bytes) {
  await ensureCacheRoot();
  await FileSystem.writeAsStringAsync(cachePathFor(key), toBase64(bytes), {
    encoding: 'base64',
  });
}

export async function getCacheFile(key) {
  const base64 = await FileSystem.readAsStringAsync(cachePathFor(key), {
    encoding: 'base64',
  });
  return fromBase64(base64);
}

export async function deleteCacheFile(key) {
  try {
    await FileSystem.deleteAsync(cachePathFor(key), { idempotent: true });
  } catch (error) {
    // silencioso
  }
}

export async function bytesFromUri(uri) {
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
  return fromBase64(base64);
}

// Comprueba si un archivo (file:// o ruta) sigue existiendo. Se usa para la
// caché de páginas extraídas de CBR: si la carpeta temporal desaparece,
// volvemos a extraer el cómic.
export async function fileExists(uri) {
  if (!uri) return false;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return Boolean(info.exists);
  } catch (error) {
    return false;
  }
}

export async function deleteUri(uri) {
  if (!uri) return;
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch (error) {
    // silencioso
  }
}
