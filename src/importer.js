import { pickLocalFiles } from './localFiles';
import { deleteFile, getFile, getFilePath, putFile } from './fileStore';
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

async function storeAsset(docId, index, asset) {
  const bytes = toUint8(await asset.read());
  if (!bytes.length) throw new Error('El archivo está vacío.');
  const key = `${docId}:${index}`;
  await putFile(key, bytes);
  return {
    key,
    name: asset.name,
    mime: asset.mime || '',
    size: bytes.length,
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

export async function importAssets(assets) {
  const list = (assets || []).filter(Boolean);
  const docs = [];
  const skipped = [];
  const images = [];

  for (const asset of list) {
    const format = formatOf(asset.name, asset.mime);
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
