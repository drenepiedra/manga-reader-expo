import JSZip from 'jszip';
import { extensionOf, isImageName } from '../format';
import { pagesFromExtracted } from './archive';

const TEXT_EXTENSIONS = new Set([
  'xml',
  'txt',
  'nfo',
  'json',
  'css',
  'html',
  'htm',
  'js',
  'md',
  'url',
  'sfv',
]);

export async function parseCbz(arrayBuffer) {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const entries = Object.values(zip.files).filter(
    (entry) =>
      !entry.dir &&
      !/(^|\/)__MACOSX\//i.test(entry.name) &&
      !/(^|\/)\._/.test(entry.name)
  );

  const files = [];
  for (const entry of entries) {
    // Evita leer archivos de texto/metadatos grandes que no son páginas.
    if (!isImageName(entry.name) && TEXT_EXTENSIONS.has(extensionOf(entry.name))) continue;
    files.push({ name: entry.name, bytes: await entry.async('uint8array') });
  }

  const pages = pagesFromExtracted(files, 'El CBZ');
  return { pages, count: pages.length };
}
