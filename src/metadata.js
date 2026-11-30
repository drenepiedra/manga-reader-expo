import { extractCbrComicInfo } from './lib/cbr';
import { inferSeries } from './lib/comicInfo';
import { comicInfoFromZip } from './lib/comicMetadata';
import { sniffArchive } from './lib/comic';
import { readDocBytes, readDocHeader, readDocPath } from './importer';

export async function enrichDoc(doc) {
  if (!doc || (doc.format !== 'cbz' && doc.format !== 'cbr')) {
    return { comicChecked: true };
  }

  try {
    const path = readDocPath(doc);
    const header = await readDocHeader(doc, 0, 8);
    const kind = sniffArchive(header);

    let comic = null;

    if (kind === 'rar' && path) {
      comic = await extractCbrComicInfo(null, path);
    } else {
      const buffer = await readDocBytes(doc, 0);
      comic =
        kind === 'rar'
          ? await extractCbrComicInfo(buffer, path)
          : await comicInfoFromZip(buffer);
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
