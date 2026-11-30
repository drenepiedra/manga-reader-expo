import {
  deleteCacheFile,
  deleteUri,
  fileExists,
  getCacheFile,
  putCacheFile,
} from './fileStore';
import { toUint8 } from './lib/bytes';

// Caché de páginas ya extraídas de CBZ/CBR. En web copia los bytes de cada
// imagen. En móvil, cuando la página ya es un archivo extraído del CBR, solo
// guarda su ruta para no volver a cargar todas las imágenes en memoria.
export async function readCachedPages(doc) {
  if (!doc.pages || !doc.pages.length) return null;
  const pages = [];
  for (const entry of doc.pages) {
    if (!entry) return null;

    if (entry.uri) {
      const exists = typeof fileExists === 'function' ? await fileExists(entry.uri) : false;
      if (!exists) return null;
      pages.push({
        name: entry.name || '',
        mime: entry.mime || 'image/jpeg',
        uri: entry.uri,
        size: entry.size || 0,
      });
      continue;
    }

    if (!entry.key) return null;
    const stored = await getCacheFile(entry.key).catch(() => null);
    if (!stored || !stored.length) return null;
    pages.push({
      name: entry.name || '',
      mime: entry.mime || 'image/jpeg',
      bytes: toUint8(stored),
    });
  }
  return pages;
}

export async function cachePages(doc, pages) {
  const manifest = [];
  const written = [];
  try {
    for (let i = 0; i < pages.length; i++) {
      const key = `page:${doc.id}:${i}`;
      const page = pages[i] || {};

      // La página ya vive como archivo (CBR extraído nativamente): no hace
      // falta copiarla ni codificarla, solo recordar dónde está.
      if (page.uri) {
        manifest.push({
          key,
          uri: page.uri,
          name: page.name || '',
          mime: page.mime || 'image/jpeg',
          size: page.size || 0,
        });
        continue;
      }

      await putCacheFile(key, page.bytes);
      written.push(key);
      manifest.push({
        key,
        name: page.name || '',
        mime: page.mime || 'image/jpeg',
        size: page.bytes.length,
      });
    }
    return manifest;
  } catch (error) {
    for (const key of written) await deleteCacheFile(key).catch(() => {});
    return null;
  }
}

export async function deletePageCache(doc) {
  for (const entry of (doc && doc.pages) || []) {
    if (!entry) continue;
    if (entry.uri && typeof deleteUri === 'function') {
      await deleteUri(entry.uri).catch(() => {});
    }
    if (entry.key) {
      await deleteCacheFile(entry.key).catch(() => {});
    }
  }
}
