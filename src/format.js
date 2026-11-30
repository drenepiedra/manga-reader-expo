export const FORMATS = {
  pdf: { label: 'PDF', color: '#c0392b', icon: 'document-text-outline', mime: 'application/pdf' },
  epub: { label: 'EPUB', color: '#2e8b57', icon: 'book-outline', mime: 'application/epub+zip' },
  docx: { label: 'DOCX', color: '#2c5aa0', icon: 'document-outline', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  doc: { label: 'DOC', color: '#3d6fa5', icon: 'document-outline', mime: 'application/msword' },
  txt: { label: 'TXT', color: '#6b7280', icon: 'reader-outline', mime: 'text/plain' },
  cbz: { label: 'CBZ', color: '#b7791f', icon: 'images-outline', mime: 'application/vnd.comicbook+zip' },
  cbr: { label: 'CBR', color: '#8b5cf6', icon: 'images-outline', mime: 'application/x-cbr' },
  images: { label: 'IMÁGENES', color: '#0f766e', icon: 'image-outline', mime: 'image/*' },
};

export const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'bmp'];
export const DOCUMENT_EXTENSIONS = ['pdf', 'epub', 'docx', 'doc', 'txt', 'cbz', 'cbr'];

export const SUPPORTED_LABEL = 'PDF · EPUB · DOCX · DOC · TXT · CBZ · CBR · JPG / PNG / WEBP / GIF';

export const FILE_ACCEPT = [
  ...DOCUMENT_EXTENSIONS.map((ext) => `.${ext}`),
  ...IMAGE_EXTENSIONS.map((ext) => `.${ext}`),
].join(',');

export function extensionOf(name = '') {
  const clean = String(name).split(/[?#]/)[0];
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx + 1).toLowerCase() : '';
}

export function formatOf(name = '', mime = '') {
  const ext = extensionOf(name);
  if (IMAGE_EXTENSIONS.includes(ext)) return 'images';
  if (DOCUMENT_EXTENSIONS.includes(ext)) return ext;

  const type = String(mime || '').toLowerCase();
  if (type.includes('pdf')) return 'pdf';
  if (type.includes('epub')) return 'epub';
  if (type.includes('wordprocessingml')) return 'docx';
  if (type.includes('msword')) return 'doc';
  if (type.includes('comicbook') || type.includes('x-cbz')) return 'cbz';
  if (type.includes('rar') || type.includes('x-cbr') || type.includes('comicbook-rar')) return 'cbr';
  if (type.startsWith('image/')) return 'images';
  if (type.startsWith('text/')) return 'txt';
  return null;
}

export function formatLabel(format) {
  return (FORMATS[format] && FORMATS[format].label) || String(format || '').toUpperCase();
}

export function isPageFormat(format) {
  return format === 'images' || format === 'cbz' || format === 'cbr';
}

export function isImageFormat(format) {
  return format === 'images';
}

export function imageMimeFor(name = '') {
  switch (extensionOf(name)) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'avif':
      return 'image/avif';
    case 'bmp':
      return 'image/bmp';
    case 'svg':
      return 'image/svg+xml';
    default:
      return 'application/octet-stream';
  }
}

export function isImageName(name = '') {
  return IMAGE_EXTENSIONS.includes(extensionOf(name)) || extensionOf(name) === 'svg';
}

export function formatBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
  return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
