import { pagesFromExtracted } from './archive';
import { decodeTextSmart } from './bytes';
import { parseComicInfo } from './comicInfo';
import {
  extractCbrComicInfoPure,
  extractCbrCoverPure,
  parseCbrPure,
} from './rarPure';
import { extractWithRarWebView } from './rarBridge';

// En móvil extraemos los CBR con el motor UnRAR/WASM dentro de un WebView
// oculto, así que funcionan tanto RAR4 como RAR5. El descompresor puro se
// mantiene como respaldo por si el WebView no está disponible.
let queue = Promise.resolve();

function toEntries(files) {
  return (files || []).map((file) => ({
    name: file.name,
    bytes: file.bytes,
  }));
}

export function parseCbr(arrayBuffer) {
  const task = queue.then(async () => {
    let webviewError = null;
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
      const first = webviewError?.message || 'El motor RAR no pudo abrir el archivo.';
      const second = pureError?.message || '';
      throw new Error(
        `No se pudo abrir el CBR. ${first}${second ? ` Respaldo: ${second}` : ''} Comprueba también que el RAR no esté cifrado ni dividido en varias partes (part1, part2…).`
      );
    }
  });
  queue = task.catch(() => {});
  return task;
}

// Extrae solo la primera imagen del RAR para usarla como portada.
export function extractCbrCover(arrayBuffer) {
  const task = queue.then(async () => {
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
export function extractCbrComicInfo(arrayBuffer) {
  const task = queue.then(async () => {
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
