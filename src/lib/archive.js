import { toUint8 } from './bytes';
import { extensionOf, imageMimeFor, isImageName } from '../format';
import { naturalCompare } from './paths';

export { isImageName };

export function archiveName(name) {
  return String(name || '').replace(/\\/g, '/').replace(/^\/+/, '');
}

function ascii(bytes, start, end) {
  let out = '';
  for (let i = start; i < end && i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

export function detectImageMime(value) {
  const bytes = toUint8(value);
  if (!bytes.length) return null;

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (bytes.length >= 6 && /^GIF8[79]a$/.test(ascii(bytes, 0, 6))) return 'image/gif';
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') {
    return 'image/webp';
  }
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) return 'image/bmp';
  if (bytes.length >= 12 && ascii(bytes, 4, 8) === 'ftyp') {
    const brand = ascii(bytes, 8, 12);
    if (brand === 'avif' || brand === 'avis' || brand === 'mif1') return 'image/avif';
  }

  const head = ascii(bytes, 0, Math.min(bytes.length, 400)).trimStart();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) {
    return 'image/svg+xml';
  }
  return null;
}

export function pagesFromImageFiles(files) {
  return files.map((file) => ({
    name: archiveName(file.name),
    mime: file.mime || imageMimeFor(file.name),
    bytes: file.bytes,
  }));
}

export function pagesFromExtracted(files, label = 'El archivo') {
  const candidates = (files || []).filter((file) => file && file.bytes && file.bytes.length);
  const images = [];
  const foundExtensions = new Set();

  for (const file of candidates) {
    const mime = isImageName(file.name)
      ? imageMimeFor(file.name)
      : detectImageMime(file.bytes);
    if (mime) {
      images.push({ ...file, mime });
    } else {
      const ext = extensionOf(file.name);
      if (ext) foundExtensions.add(`.${ext}`);
    }
  }

  if (!images.length) {
    const found = [...foundExtensions].slice(0, 8).join(', ');
    const detail = found ? ` Archivos encontrados: ${found}.` : '';
    throw new Error(
      `${label} no contiene imágenes compatibles.${detail} Se admiten JPG, PNG, WEBP, GIF, AVIF, BMP y SVG. Si el archivo está cifrado o dividido en partes (part1, part2…), no se puede extraer.`
    );
  }

  images.sort((a, b) => naturalCompare(a.name, b.name));
  return pagesFromImageFiles(images);
}

export function assertPages(pages, formatLabel) {
  if (!pages.length) {
    throw new Error(`${formatLabel} no contiene imágenes compatibles.`);
  }
  return pages;
}
