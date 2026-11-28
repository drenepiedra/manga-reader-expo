import { bytesToDataUrl } from './bytes';

// En móvil no redimensionamos (evita dependencias nativas extra); se guarda
// la primera imagen como portada.
export async function makeThumbnail(value, mime) {
  return bytesToDataUrl(value, mime || 'image/jpeg');
}

export async function makePdfThumbnail() {
  return null;
}
