import unrar from './rar/Unrar';
import { detectImageMime, pagesFromExtracted } from './archive';
import { isImageName } from '../format';
import { decodeTextSmart } from './bytes';
import { parseComicInfo } from './comicInfo';

// Descompresor RAR puro en JavaScript (RAR 1.5 / 2.0 / 2.9 = RAR4).
// Se usa como respaldo en web y como motor principal en React Native.
export function parseCbrPure(arrayBuffer) {
  let files;
  try {
    files = unrar(arrayBuffer);
  } catch (error) {
    throw new Error('No se pudo leer el archivo CBR. Puede estar dañado o usar una versión de RAR no compatible.');
  }

  const entries = (files || [])
    .filter((file) => file && file.isValid && file.fileData && file.fileData.length)
    .map((file) => ({ name: file.filename, bytes: file.fileData }));

  if (!entries.length) {
    throw new Error(
      'No se pudo extraer el CBR. Puede ser un RAR5 no compatible en esta plataforma, estar cifrado con contraseña o dividido en partes. Prueba a convertirlo a CBZ.'
    );
  }

  const pages = pagesFromExtracted(entries, 'El CBR');
  return { pages, count: pages.length };
}

// Primera imagen del RAR (para la portada de la card).
export function extractCbrCoverPure(arrayBuffer) {
  let files;
  try {
    files = unrar(arrayBuffer);
  } catch (error) {
    return null;
  }

  for (const file of files || []) {
    if (!file || !file.fileData || !file.fileData.length) continue;
    if (isImageName(file.filename) || detectImageMime(file.fileData)) {
      return { name: file.filename, bytes: file.fileData };
    }
  }
  return null;
}

export function extractCbrComicInfoPure(arrayBuffer) {
  let files;
  try {
    files = unrar(arrayBuffer);
  } catch (error) {
    return null;
  }

  const entry = (files || []).find(
    (file) => file && file.fileData && /(^|\/)comicinfo\.xml$/i.test(file.filename)
  );
  return entry ? parseComicInfo(decodeTextSmart(entry.fileData)) : null;
}
