import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { pagesFromExtracted } from './archive';
import { decodeTextSmart, fromBase64 } from './bytes';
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

  // junrar usa java.time/java.nio.file, disponibles desde Android 8 (API 26).
  if (Platform.OS === 'android' && Number(Platform.Version) < 26) {
    throw new Error('El extractor nativo de CBR requiere Android 8 o superior.');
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

async function readPathBytes(filePath) {
  const base64 = await FileSystem.readAsStringAsync(filePath, { encoding: 'base64' });
  return fromBase64(base64);
}

export function parseCbr(arrayBuffer, filePath = null) {
  const task = queue.then(async () => {
    let buffer = arrayBuffer;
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

    if (!buffer && filePath) {
      try {
        buffer = await readPathBytes(filePath);
      } catch (error) {
        buffer = null;
      }
    }

    if (buffer) {
      try {
        const files = await extractWithRarWebView(buffer, 'all');
        if (!files.length) throw new Error('El RAR no contiene imágenes compatibles.');
        const pages = pagesFromExtracted(toEntries(files), 'El CBR');
        return { pages, count: pages.length };
      } catch (error) {
        webviewError = error;
      }
    }

    try {
      if (!buffer) throw new Error('No se pudo leer el archivo CBR.');
      return parseCbrPure(buffer);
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
    let buffer = arrayBuffer;

    if (filePath) {
      try {
        const entries = await extractWithNative(filePath, 'first');
        if (entries.length) return { name: entries[0].name, bytes: entries[0].bytes };
      } catch (error) {
        // Sin portada nativa: no leemos el CBR completo solo para la portada.
      }
    }

    if (!buffer) return null;

    try {
      const files = await extractWithRarWebView(buffer, 'first');
      if (files.length) {
        return { name: files[0].name, bytes: files[0].bytes };
      }
    } catch (error) {
      // Respaldo puro (RAR4).
    }

    return extractCbrCoverPure(buffer);
  });
  queue = task.catch(() => null);
  return task;
}

// Lee ComicInfo.xml sin extraer las imágenes.
export function extractCbrComicInfo(arrayBuffer, filePath = null) {
  const task = queue.then(async () => {
    let buffer = arrayBuffer;

    if (filePath) {
      try {
        const entries = await extractWithNative(filePath, 'comicInfo');
        if (entries.length) {
          return parseComicInfo(decodeTextSmart(entries[0].bytes));
        }
      } catch (error) {
        // Sin metadatos nativos: no leemos el CBR completo solo para el XML.
      }
    }

    if (!buffer) return null;

    try {
      const files = await extractWithRarWebView(buffer, 'comicInfo');
      if (files.length) {
        return parseComicInfo(decodeTextSmart(files[0].bytes));
      }
    } catch (error) {
      // Respaldo puro (RAR4).
    }
    return extractCbrComicInfoPure(buffer);
  });
  queue = task.catch(() => null);
  return task;
}
