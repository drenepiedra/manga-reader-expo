import JSZip from 'jszip';
import { parseComicInfo } from './comicInfo';

export async function comicInfoFromZip(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const entry = Object.values(zip.files).find(
    (file) => !file.dir && /(^|\/)comicinfo\.xml$/i.test(file.name)
  );
  if (!entry) return null;
  return parseComicInfo(await entry.async('string'));
}
