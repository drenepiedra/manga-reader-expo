import { extractCbrComicInfo } from './lib/cbr';
import { inferSeries } from './lib/comicInfo';
import { comicInfoFromZip } from './lib/comicMetadata';
import { sniffArchive } from './lib/comic';
import { readDocBytes, readDocPath } from './importer';

export async function enrichDoc(doc) {
  if (!doc || (doc.format !== 'cbz' && doc.format !== 'cbr')) {
    return { comicChecked: true };
  }

  try {
    const buffer = await readDocBytes(doc, 0);
    let comic = null;

    if (sniffArchive(buffer) === 'rar') {
      comic = await extractCbrComicInfo(buffer, readDocPath(doc));
    } else {
      comic = await comicInfoFromZip(buffer);
    }

    if (!comic) {
      const inferred = inferSeries(doc.title);
      if (inferred) {
        comic = { series: inferred.series, number: inferred.number, inferred: true };
      }
    }

    return { comic: comic || null, comicChecked: true };
  } catch (error) {
    return { comicChecked: true };
  }
}
