import * as FileSystem from 'expo-file-system/legacy';
import { pagesFromExtracted } from './archive';
import { decodeTextSmart } from './bytes';
import { parseComicInfo } from './comicInfo';
import { bytesFromUri } from '../fileStore';
import MangaTools, { fileUri, localPath } from './mangaTools';
import {
  extractCbrComicInfoPure,
  extractCbrCoverPure,
  parseCbrPure,
} from './rarPure';
import { extractWithRarWebView } from './rarBridge';

// En móvil extraemos los CBR con junrar (Java nativo, RAR4/RAR5/RAR7).
// Si por alguna razón el módulo nativo no está disponible, se conserva el
// motor UnRAR/WASM del WebView oculto y, por último, el descompresor JS puro.
let queue = Promise.resolve();

function toEntries(files) {
  return (files || []).map((file) => ({
    name: file.name,
    bytes: file.bytes,
  }));
}

async function extractWithNative(filePath, mode) {
  if (!MangaTools || typeof MangaTools.extractRar !== 'function' || !filePath) {
    throw new Error('El extractor nativo de CBR no está disponible.');
  }

  const directory = `${FileSystem.cacheDirectory}manga-rar/${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}/`;

  try {
    const files = await MangaTools.extractRar(localPath(filePath), localPath(directory), mode);
    const entries = [];
    for (const file of files || []) {
      entries.push({
        name: file.name,
        bytes: await bytesFromUri(fileUri(file.path)),
      });
    }
    return entries;
  } finally {
    await FileSystem.deleteAsync(directory, { idempotent: true }).catch(() => {});
  }
}

export function parseCbr(arrayBuffer, filePath = null) {
  const task = queue.then(async () => {
    let nativeError = null;
    let webviewError = null;

    if (filePath) {
      try {
        const entries = await extractWithNative(filePath, 'all');
        if (entries.length) {
          const pages = pagesFromExtracted(entries, 'El CBR');
          return { pages, count: pages.length };
        }
      } catch (error) {
        nativeError = error;
      }
    }

    try {
      const files = await extractWithRarWebView(arrayBuffer, 'all');
      if (!files.length) throw new Error('El RAR no contiene imágenes compatibles.');
      const pages = pagesFromExtracted(toEntries(files), 'El CBR');
      return { pages, count: pages.length };
    } catch (error) {
      webviewError = error;
    }

    try {
      return parseCbrPure(arrayBuffer);
    } catch (pureError) {
      const messages = [
        nativeError?.message,
        webviewError?.message,
        pureError?.message,
      ].filter(Boolean);
      throw new Error(
        `No se pudo abrir el CBR. ${messages.join(' ')} Comprueba también que el RAR no esté cifrado ni dividido en varias partes (part1, part2…).`
      );
    }
  });
  queue = task.catch(() => {});
  return task;
}

// Extrae solo la primera imagen del RAR para usarla como portada.
export function extractCbrCover(arrayBuffer, filePath = null) {
  const task = queue.then(async () => {
    if (filePath) {
      try {
        const entries = await extractWithNative(filePath, 'first');
        if (entries.length) return { name: entries[0].name, bytes: entries[0].bytes };
      } catch (error) {
        // Respaldo WebView/puro.
      }
    }

    try {
      const files = await extractWithRarWebView(arrayBuffer, 'first');
      if (files.length) {
        return { name: files[0].name, bytes: files[0].bytes };
      }
    } catch (error) {
      // Respaldo puro (RAR4).
    }
    return extractCbrCoverPure(arrayBuffer);
  });
  queue = task.catch(() => null);
  return task;
}

// Lee ComicInfo.xml sin extraer las imágenes.
export function extractCbrComicInfo(arrayBuffer, filePath = null) {
  const task = queue.then(async () => {
    if (filePath) {
      try {
        const entries = await extractWithNative(filePath, 'comicInfo');
        if (entries.length) {
          return parseComicInfo(decodeTextSmart(entries[0].bytes));
        }
      } catch (error) {
        // Respaldo WebView/puro.
      }
    }

    try {
      const files = await extractWithRarWebView(arrayBuffer, 'comicInfo');
      if (files.length) {
        return parseComicInfo(decodeTextSmart(files[0].bytes));
      }
    } catch (error) {
      // Respaldo puro (RAR4).
    }
    return extractCbrComicInfoPure(arrayBuffer);
  });
  queue = task.catch(() => null);
  return task;
}
