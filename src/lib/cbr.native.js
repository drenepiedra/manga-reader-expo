import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { archiveName, detectImageMime, pagesFromExtracted } from './archive';
import { isImageName, imageMimeFor } from '../format';
import { naturalCompare } from './paths';
import { decodeTextSmart, fromBase64 } from './bytes';
import { parseComicInfo } from './comicInfo';
import { bytesFromUri, getUriSize, readUriHeader } from '../fileStore';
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

// Por encima de este tamaño no cargamos el CBR completo en memoria como
// respaldo: convertir cientos de MB a base64 cierra la app sin avisar.
const MAX_MEMORY_FALLBACK = 64 * 1024 * 1024;

function toEntries(files) {
  return (files || []).map((file) => ({
    name: file.name,
    bytes: file.bytes,
  }));
}

function tempDirectory() {
  return `${FileSystem.cacheDirectory}manga-rar/${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}/`;
}

async function removeDirectory(directory) {
  if (!directory) return;
  await FileSystem.deleteAsync(directory, { idempotent: true }).catch(() => {});
}

// Extrae el RAR al almacenamiento y devuelve las rutas de los archivos, sin
// leer su contenido en memoria. La carpeta se conserva para que el lector
// pueda mostrar las páginas de forma perezosa desde disco.
async function extractNativeFiles(filePath, mode) {
  if (!MangaTools || typeof MangaTools.extractRar !== 'function' || !filePath) {
    throw new Error('El extractor nativo de CBR no está disponible.');
  }

  // junrar usa java.time/java.nio.file, disponibles desde Android 8 (API 26).
  if (Platform.OS === 'android' && Number(Platform.Version) < 26) {
    throw new Error('El extractor nativo de CBR requiere Android 8 o superior.');
  }

  const directory = tempDirectory();
  try {
    const files = await MangaTools.extractRar(localPath(filePath), localPath(directory), mode);
    return { files: Array.isArray(files) ? files : [], directory };
  } catch (error) {
    await removeDirectory(directory);
    throw error;
  }
}

// Variante para portada/ComicInfo: solo se necesita el primer archivo, así
// que se lee únicamente ese y se borra la carpeta temporal.
async function extractWithNative(filePath, mode) {
  const result = await extractNativeFiles(filePath, mode);
  try {
    const entries = [];
    for (const file of result.files) {
      entries.push({
        name: file.name,
        bytes: await bytesFromUri(fileUri(file.path)),
      });
    }
    return entries;
  } finally {
    await removeDirectory(result.directory);
  }
}

async function nativePagesFromFiles(files) {
  const pages = [];
  for (const file of files) {
    if (!file || !file.path) continue;
    const name = archiveName(file.name || '');
    const uri = fileUri(file.path);
    let mime = isImageName(name) ? imageMimeFor(name) : null;
    if (!mime) {
      try {
        mime = detectImageMime(await readUriHeader(uri, 16));
      } catch (error) {
        mime = null;
      }
    }
    if (!mime) continue;
    pages.push({ name, mime, uri, size: Number(file.size) || 0 });
  }

  pages.sort((a, b) => naturalCompare(a.name, b.name));
  if (!pages.length) {
    throw new Error(
      'El CBR no contiene imágenes compatibles. Se admiten JPG, PNG, WEBP, GIF, AVIF, BMP y SVG.'
    );
  }
  return pages;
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
    let directory = null;

    if (filePath) {
      try {
        const result = await extractNativeFiles(filePath, 'all');
        directory = result.directory;
        if (result.files.length) {
          const pages = await nativePagesFromFiles(result.files);
          return { pages, count: pages.length, directory };
        }
        await removeDirectory(directory);
        directory = null;
      } catch (error) {
        nativeError = error;
        await removeDirectory(directory);
        directory = null;
      }
    }

    if (!buffer && filePath) {
      // Solo el respaldo en memoria si el archivo es manejable. Un CBR de
      // 150 MB no cabe dos veces (base64 + bytes) en la RAM de un móvil.
      const size = await getUriSize(filePath).catch(() => 0);
      if (size > MAX_MEMORY_FALLBACK) {
        const detail = nativeError?.message ? ` ${nativeError.message}` : '';
        throw new Error(
          `No se pudo abrir el CBR (${Math.round(size / (1024 * 1024))} MB).${detail} Comprueba que no esté cifrado ni dividido en partes (part1, part2…).`
        );
      }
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
