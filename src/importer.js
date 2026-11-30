import { pickLocalFiles } from './localFiles';
import {
  deleteFile,
  getFile,
  getFilePath,
  getUriSize,
  putFile,
  putFileFromUri,
  readFileHeader,
  readUriHeader,
} from './fileStore';
import { formatOf, imageMimeFor, isImageFormat } from './format';
import { naturalCompare, nameWithoutExt } from './lib/paths';
import { toUint8 } from './lib/bytes';

let counter = 0;

function createId() {
  counter += 1;
  return `doc_${Date.now().toString(36)}_${counter.toString(36)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

// Límite para el respaldo en memoria: leer un archivo grande como base64
// agota la RAM y cierra la app sin avisar (CBR/CBZ de 50-200 MB).
const MAX_MEMORY_IMPORT = 25 * 1024 * 1024;

async function storeAsset(docId, index, asset) {
  const key = `${docId}:${index}`;
  let size = 0;
  let copyError = null;

  // Copiamos (o movemos) el archivo directamente desde su URI, en segundo
  // plano, sin cargarlo en memoria.
  if (asset.uri) {
    try {
      size = await putFileFromUri(key, asset.uri);
    } catch (error) {
      copyError = error;
      size = 0;
    }
  }

  if (!size) {
    if (copyError) {
      let hint = Number(asset.size) || 0;
      if (!hint && asset.uri) {
        hint = await getUriSize(asset.uri).catch(() => 0);
      }
      if (!hint || hint > MAX_MEMORY_IMPORT) {
        throw new Error(
          'No se pudo copiar el archivo a la aplicación. Comprueba que haya espacio libre en el dispositivo e inténtalo de nuevo.'
        );
      }
    }
    const bytes = toUint8(await asset.read());
    if (!bytes.length) throw new Error('El archivo está vacío.');
    await putFile(key, bytes);
    size = bytes.length;
  }

  return {
    key,
    name: asset.name,
    mime: asset.mime || '',
    size,
  };
}

function buildDoc({ id, format, title, fileName, files, addedAt }) {
  return {
    id,
    format,
    title,
    fileName,
    files,
    size: files.reduce((total, file) => total + (file.size || 0), 0),
    addedAt,
  };
}

function formatFromMagic(bytes) {
  if (!bytes || bytes.length < 4) return null;
  if (bytes[0] === 0x52 && bytes[1] === 0x61 && bytes[2] === 0x72 && bytes[3] === 0x21) {
    return 'cbr';
  }
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return 'cbz';
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return 'pdf';
  }
  return null;
}

export async function importAssets(assets) {
  const list = (assets || []).filter(Boolean);
  const docs = [];
  const skipped = [];
  const images = [];

  for (const asset of list) {
    let format = formatOf(asset.name, asset.mime);
    if (!format && asset.uri) {
      try {
        format = formatFromMagic(await readUriHeader(asset.uri, 8));
      } catch (error) {
        format = null;
      }
    }
    if (!format) {
      skipped.push({ name: asset.name, reason: 'Formato no compatible' });
      continue;
    }
    if (isImageFormat(format)) images.push(asset);
    else {
      const id = createId();
      try {
        const file = await storeAsset(id, 0, asset);
        docs.push(
          buildDoc({
            id,
            format,
            title: nameWithoutExt(asset.name) || asset.name,
            fileName: asset.name,
            files: [file],
            addedAt: Date.now(),
          })
        );
      } catch (error) {
        await deleteFile(`${id}:0`).catch(() => {});
        skipped.push({ name: asset.name, reason: error.message || 'No se pudo leer el archivo' });
      }
    }
  }

  if (images.length) {
    const id = createId();
    const ordered = [...images].sort((a, b) => naturalCompare(a.name, b.name));
    const files = [];
    try {
      for (let i = 0; i < ordered.length; i++) {
        files.push(await storeAsset(id, i, ordered[i]));
      }
      const title =
        ordered.length === 1 ? nameWithoutExt(ordered[0].name) : `Imágenes (${ordered.length})`;
      docs.push(
        buildDoc({
          id,
          format: 'images',
          title: title || 'Imágenes',
          fileName:
            ordered.length === 1 ? ordered[0].name : `${ordered.length} imágenes seleccionadas`,
          files,
          addedAt: Date.now(),
        })
      );
    } catch (error) {
      for (const file of files) await deleteFile(file.key).catch(() => {});
      await deleteFile(`${id}:${files.length}`).catch(() => {});
      skipped.push({
        name: ordered.length === 1 ? ordered[0].name : `${ordered.length} imágenes`,
        reason: error.message || 'No se pudieron leer las imágenes',
      });
    }
  }

  docs.sort((a, b) => b.addedAt - a.addedAt);
  return { docs, skipped };
}

export async function importFromPicker() {
  const assets = await pickLocalFiles({ multiple: true });
  return importAssets(assets);
}

export async function readDocBytes(doc, index = 0) {
  if (!doc || !doc.files || !doc.files[index]) {
    throw new Error('El archivo ya no está disponible.');
  }
  const bytes = await getFile(doc.files[index].key);
  if (!bytes || !bytes.length) {
    throw new Error('No se encontraron los datos del archivo. Vuelve a importarlo.');
  }
  return bytes;
}

export function readDocPath(doc, index = 0) {
  if (!doc || !doc.files || !doc.files[index]) return null;
  return getFilePath(doc.files[index].key);
}

export async function readDocHeader(doc, index = 0, length = 8) {
  if (!doc || !doc.files || !doc.files[index]) return new Uint8Array(0);
  try {
    return await readFileHeader(doc.files[index].key, length);
  } catch (error) {
    return (await readDocBytes(doc, index)).subarray(0, length);
  }
}

export async function deleteDocumentFiles(doc) {
  if (!doc || !doc.files) return;
  for (const file of doc.files) {
    await deleteFile(file.key).catch(() => {});
  }
}

export async function loadImagePages(doc) {
  const pages = [];
  const files = doc.files || [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const bytes = await readDocBytes(doc, i);
    pages.push({
      name: file.name,
      mime: file.mime || imageMimeFor(file.name) || 'image/jpeg',
      bytes,
    });
  }
  return pages;
}
