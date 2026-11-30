import * as FileSystem from 'expo-file-system/legacy';
import { toBase64 } from './bytes';
import { bytesFromUri } from '../fileStore';
import MangaTools, { fileUri, localPath } from './mangaTools';

const COVER_DIR = `${FileSystem.cacheDirectory}manga-reader-covers/`;

async function ensureCoverDir() {
  try {
    await FileSystem.makeDirectoryAsync(COVER_DIR, { intermediates: true });
  } catch (error) {
    // Ya existe.
  }
}

function extensionForMime(mime) {
  const type = String(mime || '').toLowerCase();
  if (type.includes('png')) return 'png';
  if (type.includes('webp')) return 'webp';
  if (type.includes('gif')) return 'gif';
  if (type.includes('bmp')) return 'bmp';
  if (type.includes('svg')) return 'svg';
  return 'jpg';
}

export async function makeThumbnail(value, mime) {
  await ensureCoverDir();
  const path = `${COVER_DIR}cover_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}.${extensionForMime(mime)}`;
  await FileSystem.writeAsStringAsync(path, toBase64(value), { encoding: 'base64' });
  return path;
}

export async function makePdfThumbnail(value, filePath) {
  if (!MangaTools || typeof MangaTools.pdfThumbnail !== 'function' || !filePath) return null;

  try {
    await ensureCoverDir();
    const output = `${COVER_DIR}pdf_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 8)}.jpg`;
    const result = await MangaTools.pdfThumbnail(localPath(filePath), localPath(output), 480);
    return result ? fileUri(result) : null;
  } catch (error) {
    return null;
  }
}

export async function makeDocxCover(filePath) {
  if (!MangaTools || typeof MangaTools.docxCover !== 'function' || !filePath) return null;

  const directory = `${FileSystem.cacheDirectory}manga-docx-cover/${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}/`;

  try {
    const file = await MangaTools.docxCover(localPath(filePath), localPath(directory));
    if (!file || !file.path) return null;
    return {
      name: file.name,
      bytes: await bytesFromUri(fileUri(file.path)),
    };
  } catch (error) {
    return null;
  } finally {
    await FileSystem.deleteAsync(directory, { idempotent: true }).catch(() => {});
  }
}

export async function isCoverAvailable(uri) {
  if (!uri) return false;
  if (String(uri).startsWith('data:')) return false;
  if (!String(uri).startsWith('file://')) return true;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return Boolean(info.exists);
  } catch (error) {
    return false;
  }
}
