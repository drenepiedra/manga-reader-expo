jest.mock('../src/importer', () => ({
  readDocBytes: jest.fn(),
  readDocPath: jest.fn(),
}));

jest.mock('../src/lib/cbr', () => ({
  extractCbrComicInfo: jest.fn(),
}));

import { readDocBytes, readDocPath } from '../src/importer';
import { extractCbrComicInfo } from '../src/lib/cbr';
import { enrichDoc } from '../src/metadata';
import { encodeUtf8 } from '../src/lib/bytes';
import { COMIC_INFO_XML, PNG_BYTES, buildCbz, buildZip } from './helpers/fixtures';

describe('metadata/enrichDoc', () => {
  beforeEach(() => {
    readDocBytes.mockResolvedValue(PNG_BYTES);
    readDocPath.mockReturnValue('/files/comic.cbr');
    extractCbrComicInfo.mockResolvedValue(null);
  });

  it('marca como comprobados los formatos que no son cómics', async () => {
    for (const format of ['pdf', 'epub', 'txt', 'docx', 'images']) {
      await expect(enrichDoc({ format, title: 'x' })).resolves.toEqual({ comicChecked: true });
    }
    expect(readDocBytes).not.toHaveBeenCalled();
  });

  it('lee ComicInfo.xml de un CBZ real', async () => {
    readDocBytes.mockResolvedValue(await buildCbz({ comicInfo: COMIC_INFO_XML }));
    const result = await enrichDoc({ format: 'cbz', title: 'One Piece v01' });

    expect(result.comicChecked).toBe(true);
    expect(result.comic).toMatchObject({
      series: 'One Piece',
      title: 'Romance Dawn',
      number: 1,
      writer: 'Eiichiro Oda',
    });
  });

  it('deduce la serie del título si el CBZ no trae ComicInfo', async () => {
    readDocBytes.mockResolvedValue(await buildCbz());
    const result = await enrichDoc({ format: 'cbz', title: 'Berserk 03' });

    expect(result).toEqual({
      comic: { series: 'Berserk', number: '03', inferred: true },
      comicChecked: true,
    });
  });

  it('deja comic en null si no hay metadatos ni serie deducible', async () => {
    readDocBytes.mockResolvedValue(await buildCbz());
    await expect(enrichDoc({ format: 'cbz', title: 'Documento suelto' })).resolves.toEqual({
      comic: null,
      comicChecked: true,
    });
  });

  it('usa el extractor nativo/web de CBR cuando el archivo es RAR', async () => {
    readDocBytes.mockResolvedValue(Uint8Array.from([0x52, 0x61, 0x72, 0x21, 0x00]));
    extractCbrComicInfo.mockResolvedValue({ series: 'Rar Series', number: 2 });

    const result = await enrichDoc({ format: 'cbr', title: 'Rar 2' });

    expect(extractCbrComicInfo).toHaveBeenCalledWith(
      Uint8Array.from([0x52, 0x61, 0x72, 0x21, 0x00]),
      '/files/comic.cbr'
    );
    expect(result.comic).toEqual({ series: 'Rar Series', number: 2 });
  });

  it('marca comprobado aunque falle la lectura', async () => {
    readDocBytes.mockRejectedValue(new Error('archivo perdido'));
    await expect(enrichDoc({ format: 'cbz', title: 'One Piece v01' })).resolves.toEqual({
      comicChecked: true,
    });
  });

  it('marca comprobado si el ZIP está dañado', async () => {
    readDocBytes.mockResolvedValue(encodeUtf8('no es un zip'));
    await expect(enrichDoc({ format: 'cbz', title: 'x' })).resolves.toEqual({
      comicChecked: true,
    });
  });

  it('tolera documentos nulos', async () => {
    await expect(enrichDoc(null)).resolves.toEqual({ comicChecked: true });
  });

  it('incluye un ZIP válido sin imágenes para metadatos', async () => {
    readDocBytes.mockResolvedValue(await buildZip({ 'leeme.txt': 'x' }));
    await expect(enrichDoc({ format: 'cbz', title: 'Serie 7' })).resolves.toEqual({
      comic: { series: 'Serie', number: '7', inferred: true },
      comicChecked: true,
    });
  });
});
