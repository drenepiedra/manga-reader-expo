import * as FileSystem from 'expo-file-system';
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

export async function putFile(key, bytes) {
  await ensureRoot();
  await FileSystem.writeAsStringAsync(pathFor(key), toBase64(bytes), {
    encoding: 'base64',
  });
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

export async function bytesFromUri(uri) {
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
  return fromBase64(base64);
}
