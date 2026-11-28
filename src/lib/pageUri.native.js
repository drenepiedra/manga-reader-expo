import { bytesToDataUrl } from './bytes';

export function createPageUri(bytes, mime) {
  return bytesToDataUrl(bytes, mime || 'image/jpeg');
}

export function releasePageUri() {
  // Las data URLs no necesitan liberarse.
}
