import { deleteCacheFile, getCacheFile, putCacheFile } from './fileStore';
import { toUint8 } from './lib/bytes';

// Caché de páginas ya extraídas de CBZ/CBR. Guarda los bytes originales de
// cada imagen para no volver a descomprimir el archivo al reabrir el cómic.
export async function readCachedPages(doc) {
  if (!doc.pages || !doc.pages.length) return null;
  const pages = [];
  for (const entry of doc.pages) {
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
      await putCacheFile(key, pages[i].bytes);
      written.push(key);
      manifest.push({
        key,
        name: pages[i].name || '',
        mime: pages[i].mime || 'image/jpeg',
        size: pages[i].bytes.length,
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
    await deleteCacheFile(entry.key).catch(() => {});
  }
}
