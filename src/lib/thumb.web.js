import { loadPdfJs } from './pdfjs';

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new window.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('No se pudo decodificar la imagen.'));
    image.decoding = 'async';
    image.src = source;
  });
}

export async function makeThumbnail(value, mime) {
  if (typeof document === 'undefined') return null;
  const blob = new Blob([value], { type: mime || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  try {
    const image = await loadImage(url);
    let width = image.naturalWidth || image.width;
    let height = image.naturalHeight || image.height;
    if (!width || !height) return null;

    const scale = Math.min(1, 480 / width, 800 / height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.75);
  } catch (error) {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function makePdfThumbnail(value) {
  if (typeof document === 'undefined') return null;
  try {
    const pdfjs = await loadPdfJs();
    if (!pdfjs) return null;

    const pdf = await pdfjs.getDocument({ data: value, isEvalSupported: false }).promise;
    try {
      const page = await pdf.getPage(1);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(1.8, 480 / base.width);
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext('2d');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: context, viewport }).promise;
      return canvas.toDataURL('image/jpeg', 0.78);
    } finally {
      pdf.destroy();
    }
  } catch (error) {
    return null;
  }
}

export async function isCoverAvailable(uri) {
  return Boolean(uri);
}


export async function makeDocxCover() {
  return null;
}

