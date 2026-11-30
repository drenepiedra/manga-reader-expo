import { deleteCacheFile, getCacheFile, putCacheFile } from './fileStore';
import { readDocBytes, readDocHeader, readDocPath } from './importer';
import { decodeTextSmart, encodeUtf8 } from './lib/bytes';
import { sniffArchive } from './lib/comic';
import { extractCbrCover } from './lib/cbr';
import { coverFromDocx, coverFromEpub, coverFromZip } from './lib/coverSources';
import { detectImageMime } from './lib/archive';
import { isCoverAvailable, makeDocxCover, makePdfThumbnail, makeThumbnail } from './lib/thumb';
import { imageMimeFor } from './format';

const cache = new Map();

function keyFor(docId) {
  return `cover:${docId}`;
}

// undefined = aún no se ha intentado, null = no tiene portada.
export function peekCover(doc) {
  return cache.has(doc.id) ? cache.get(doc.id) : undefined;
}

async function generateCover(doc) {
  try {
    if (!doc || !doc.files || !doc.files.length) return null;

    if (doc.format === 'pdf') {
      const path = readDocPath(doc);
      return await makePdfThumbnail(path ? null : await readDocBytes(doc, 0), path);
    }

    const path = readDocPath(doc);
    let buffer = null;
    let source = null;

    if (doc.format === 'images') {
      buffer = await readDocBytes(doc, 0);
      const file = doc.files[0];
      source = {
        bytes: buffer,
        mime: file.mime || imageMimeFor(file.name) || detectImageMime(buffer),
      };
    } else if (doc.format === 'cbz' || doc.format === 'cbr') {
      const kind = sniffArchive(await readDocHeader(doc, 0, 8));
      if (kind === 'rar' && path) {
        source = await extractCbrCover(null, path);
      } else {
        buffer = await readDocBytes(doc, 0);
        if (kind === 'rar') {
          source = await extractCbrCover(buffer, path);
        } else {
          source = await coverFromZip(buffer);
        }
      }
    } else if (doc.format === 'epub') {
      buffer = await readDocBytes(doc, 0);
      source = await coverFromEpub(buffer);
    } else if (doc.format === 'docx') {
      buffer = await readDocBytes(doc, 0);
      try {
        source = await coverFromDocx(buffer);
      } catch (error) {
        source = null;
      }
      if (!source) {
        source = await makeDocxCover(path);
      }
    } else {
      return null;
    }

    if (!source || !source.bytes || !source.bytes.length) return null;

    const mime =
      source.mime ||
      detectImageMime(source.bytes) ||
      imageMimeFor(source.name) ||
      'image/jpeg';
    return await makeThumbnail(source.bytes, mime);
  } catch (error) {
    return null;
  }
}

const inflight = new Map();

export function loadCover(doc) {
  if (cache.has(doc.id)) return Promise.resolve(cache.get(doc.id));
  if (inflight.has(doc.id)) return inflight.get(doc.id);

  const task = (async () => {
    try {
      const stored = await getCacheFile(keyFor(doc.id));
      if (stored && stored.length) {
        const url = decodeTextSmart(stored);
        if (
          typeof url === 'string' &&
          (url.startsWith('data:image/') || url.startsWith('file://') || url.startsWith('blob:')) &&
          (await isCoverAvailable(url))
        ) {
          cache.set(doc.id, url);
          return url;
        }
      }
    } catch (error) {
      // seguimos generando la portada
    }

    const url = await generateCover(doc);
    cache.set(doc.id, url);
    if (url) {
      try {
        await putCacheFile(keyFor(doc.id), encodeUtf8(url));
      } catch (error) {
        // la portada se muestra igualmente durante esta sesión
      }
    }
    return url;
  })();

  inflight.set(doc.id, task);
  task.finally(() => inflight.delete(doc.id));
  return task;
}

export async function deleteCover(docId) {
  cache.delete(docId);
  try {
    await deleteCacheFile(keyFor(docId));
  } catch (error) {
    // silencioso
  }
}
