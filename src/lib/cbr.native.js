import {
  extractCbrComicInfoPure,
  extractCbrCoverPure,
  parseCbrPure,
} from './rarPure';

// En móvil usamos el descompresor RAR puro (RAR4). Los CBR en RAR5 deben
// abrirse desde la versión web o convertirse a CBZ.
export async function parseCbr(arrayBuffer) {
  return parseCbrPure(arrayBuffer);
}

export async function extractCbrCover(arrayBuffer) {
  return extractCbrCoverPure(arrayBuffer);
}

export async function extractCbrComicInfo(arrayBuffer) {
  return extractCbrComicInfoPure(arrayBuffer);
}
