import { parseCbz } from './cbz';
import { parseCbr } from './cbr';
import { toUint8 } from './bytes';

// Detecta el contenedor real, sin fiarse de la extensión.
export function sniffArchive(value) {
  const bytes = toUint8(value);
  if (bytes.length >= 4) {
    if (bytes[0] === 0x50 && bytes[1] === 0x4b && [0x03, 0x05, 0x07].includes(bytes[2])) {
      return 'zip';
    }
    if (bytes[0] === 0x52 && bytes[1] === 0x61 && bytes[2] === 0x72 && bytes[3] === 0x21) {
      return 'rar';
    }
    if (bytes[0] === 0x37 && bytes[1] === 0x7a && bytes[2] === 0xbc && bytes[3] === 0xaf) {
      return '7z';
    }
  }
  return 'unknown';
}

export async function parseComic(value, filePath = null, kind = null) {
  const actual = kind || sniffArchive(value);
  if (actual === 'zip') {
    if (!value) throw new Error('El archivo CBZ no está disponible.');
    return parseCbz(value);
  }
  if (actual === 'rar') return parseCbr(value, filePath);
  if (actual === '7z') {
    throw new Error(
      'Este archivo es un 7z, no un RAR/ZIP. Extrae las imágenes y vuelve a empaquetarlas como CBZ (ZIP) para poder leerlo.'
    );
  }
  throw new Error(
    'El archivo no es un CBR/CBZ válido: no se reconoce ni ZIP ni RAR. Comprueba que la descarga no esté dañada.'
  );
}
