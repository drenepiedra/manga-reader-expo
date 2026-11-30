const mockFileStore = {
  getCacheFile: jest.fn(),
  putCacheFile: jest.fn(),
  deleteCacheFile: jest.fn(),
};

const mockImporter = {
  readDocBytes: jest.fn(),
  readDocHeader: jest.fn(),
  readDocPath: jest.fn(),
};

const mockThumb = {
  makeThumbnail: jest.fn(),
  makePdfThumbnail: jest.fn(),
  makeDocxCover: jest.fn(),
  isCoverAvailable: jest.fn(),
};

const mockCoverSources = {
  coverFromZip: jest.fn(),
  coverFromEpub: jest.fn(),
  coverFromDocx: jest.fn(),
};

const mockCbr = {
  extractCbrCover: jest.fn(),
};

jest.mock('../src/fileStore', () => mockFileStore);
jest.mock('../src/importer', () => mockImporter);
jest.mock('../src/lib/thumb', () => mockThumb);
jest.mock('../src/lib/coverSources', () => mockCoverSources);
jest.mock('../src/lib/cbr', () => mockCbr);

import { encodeUtf8 } from '../src/lib/bytes';
import { PNG_BYTES, buildCbz } from './helpers/fixtures';

let covers;

const DOC_BASE = {
  id: 'doc1',
  format: 'images',
  title: 'Foto',
  fileName: 'foto.png',
  files: [{ key: 'doc1:0', name: 'foto.png', mime: '', size: 10 }],
};

describe('covers', () => {
  beforeEach(() => {
    jest.resetModules();
    covers = require('../src/covers');

    mockFileStore.getCacheFile.mockResolvedValue(null);
    mockFileStore.putCacheFile.mockResolvedValue(undefined);
    mockFileStore.deleteCacheFile.mockResolvedValue(undefined);
    mockImporter.readDocBytes.mockResolvedValue(PNG_BYTES);
    mockImporter.readDocHeader.mockResolvedValue(Uint8Array.from([0x50, 0x4b, 0x03, 0x04]));
    mockImporter.readDocPath.mockReturnValue('/files/doc1.bin');
    mockThumb.isCoverAvailable.mockResolvedValue(true);
    mockThumb.makeThumbnail.mockResolvedValue('data:image/jpeg;base64,NUEVA');
    mockThumb.makePdfThumbnail.mockResolvedValue('data:image/jpeg;base64,PDF');
    mockThumb.makeDocxCover.mockResolvedValue(null);
    mockCoverSources.coverFromZip.mockResolvedValue({ name: 'cover.png', bytes: PNG_BYTES });
    mockCoverSources.coverFromEpub.mockResolvedValue({ name: 'cover.png', bytes: PNG_BYTES });
    mockCoverSources.coverFromDocx.mockResolvedValue(null);
    mockCbr.extractCbrCover.mockResolvedValue({ name: 'cover.png', bytes: PNG_BYTES });
  });

  it('peekCover distingue "sin intentar" de "sin portada"', async () => {
    const doc = { ...DOC_BASE };
    expect(covers.peekCover(doc)).toBeUndefined();

    mockImporter.readDocBytes.mockResolvedValue(new Uint8Array(0));
    await covers.loadCover(doc);
    expect(covers.peekCover(doc)).toBeNull();
  });

  it('reutiliza una portada guardada válida', async () => {
    const url = 'data:image/png;base64,GUARDADA';
    mockFileStore.getCacheFile.mockResolvedValue(encodeUtf8(url));
    mockThumb.isCoverAvailable.mockResolvedValue(true);

    await expect(covers.loadCover({ ...DOC_BASE })).resolves.toBe(url);
    expect(mockThumb.makeThumbnail).not.toHaveBeenCalled();
  });

  it('regenera si la portada guardada ya no está disponible', async () => {
    mockFileStore.getCacheFile.mockResolvedValue(encodeUtf8('file:///tmp/cover.jpg'));
    mockThumb.isCoverAvailable.mockResolvedValue(false);

    await expect(covers.loadCover({ ...DOC_BASE })).resolves.toBe(
      'data:image/jpeg;base64,NUEVA'
    );
    expect(mockThumb.makeThumbnail).toHaveBeenCalled();
  });

  it('genera y guarda la portada de una imagen suelta', async () => {
    const doc = { ...DOC_BASE };
    const url = await covers.loadCover(doc);

    expect(url).toBe('data:image/jpeg;base64,NUEVA');
    expect(mockImporter.readDocBytes).toHaveBeenCalledWith(doc, 0);
    expect(mockThumb.makeThumbnail).toHaveBeenCalledWith(PNG_BYTES, 'image/png');
    expect(mockFileStore.putCacheFile).toHaveBeenCalledWith(
      'cover:doc1',
      expect.any(Uint8Array)
    );
  });

  it('genera portada desde un CBZ (ZIP)', async () => {
    const doc = { ...DOC_BASE, format: 'cbz', files: [{ key: 'doc1:0' }] };
    mockImporter.readDocBytes.mockResolvedValue(await buildCbz({ pages: 1 }));

    await covers.loadCover(doc);

    expect(mockCoverSources.coverFromZip).toHaveBeenCalled();
    expect(mockCbr.extractCbrCover).not.toHaveBeenCalled();
    expect(mockThumb.makeThumbnail).toHaveBeenCalled();
  });

  it('genera portada desde un CBR (RAR)', async () => {
    const doc = { ...DOC_BASE, format: 'cbr', files: [{ key: 'doc1:0' }] };
    mockImporter.readDocBytes.mockResolvedValue(Uint8Array.from([0x52, 0x61, 0x72, 0x21]));
    mockImporter.readDocHeader.mockResolvedValue(Uint8Array.from([0x52, 0x61, 0x72, 0x21]));

    await covers.loadCover(doc);

    expect(mockCbr.extractCbrCover).toHaveBeenCalled();
    expect(mockCoverSources.coverFromZip).not.toHaveBeenCalled();
    expect(mockThumb.makeThumbnail).toHaveBeenCalled();
  });

  it('genera portada desde EPUB', async () => {
    const doc = { ...DOC_BASE, format: 'epub', files: [{ key: 'doc1:0' }] };
    await covers.loadCover(doc);
    expect(mockCoverSources.coverFromEpub).toHaveBeenCalled();
  });

  it('genera portada desde PDF nativo usando la ruta del archivo', async () => {
    const doc = { ...DOC_BASE, format: 'pdf', files: [{ key: 'doc1:0' }] };
    mockImporter.readDocPath.mockReturnValue('/files/doc1.bin');

    await expect(covers.loadCover(doc)).resolves.toBe('data:image/jpeg;base64,PDF');

    // En móvil el generador nativo lee el PDF desde la ruta: no hace falta
    // cargar todos los bytes en JavaScript.
    expect(mockThumb.makePdfThumbnail).toHaveBeenCalledWith(null, '/files/doc1.bin');
    expect(mockImporter.readDocBytes).not.toHaveBeenCalled();
  });

  it('genera portada desde PDF web usando los bytes', async () => {
    const doc = { ...DOC_BASE, format: 'pdf', files: [{ key: 'doc1:0' }] };
    mockImporter.readDocPath.mockReturnValue(null);

    await expect(covers.loadCover(doc)).resolves.toBe('data:image/jpeg;base64,PDF');
    expect(mockThumb.makePdfThumbnail).toHaveBeenCalledWith(PNG_BYTES, null);
  });

  it('usa la portada incrustada de DOCX', async () => {
    const doc = { ...DOC_BASE, format: 'docx', files: [{ key: 'doc1:0' }] };
    mockCoverSources.coverFromDocx.mockResolvedValue({ name: 'word/media/a.png', bytes: PNG_BYTES });

    await covers.loadCover(doc);

    expect(mockCoverSources.coverFromDocx).toHaveBeenCalled();
    expect(mockThumb.makeDocxCover).not.toHaveBeenCalled();
    expect(mockThumb.makeThumbnail).toHaveBeenCalled();
  });

  it('cae en el generador nativo de DOCX si no hay imagen incrustada', async () => {
    const doc = { ...DOC_BASE, format: 'docx', files: [{ key: 'doc1:0' }] };
    mockThumb.makeDocxCover.mockResolvedValue({ name: 'cover.png', bytes: PNG_BYTES });

    await covers.loadCover(doc);

    expect(mockThumb.makeDocxCover).toHaveBeenCalledWith('/files/doc1.bin');
    expect(mockThumb.makeThumbnail).toHaveBeenCalled();
  });

  it('devuelve null para formatos sin portada o documentos sin archivos', async () => {
    await expect(covers.loadCover({ ...DOC_BASE, format: 'txt' })).resolves.toBeNull();
    await expect(covers.loadCover({ ...DOC_BASE, files: [] })).resolves.toBeNull();
  });

  it('devuelve null y no rompe si la generación falla', async () => {
    mockImporter.readDocBytes.mockRejectedValue(new Error('archivo perdido'));
    await expect(covers.loadCover({ ...DOC_BASE })).resolves.toBeNull();
    expect(covers.peekCover({ id: 'doc1' })).toBeNull();
  });

  it('no genera dos veces la misma portada en paralelo', async () => {
    const doc = { ...DOC_BASE };
    const [a, b] = await Promise.all([covers.loadCover(doc), covers.loadCover(doc)]);

    expect(a).toBe('data:image/jpeg;base64,NUEVA');
    expect(b).toBe(a);
    expect(mockImporter.readDocBytes).toHaveBeenCalledTimes(1);
    expect(mockThumb.makeThumbnail).toHaveBeenCalledTimes(1);
  });

  it('deleteCover limpia memoria y disco', async () => {
    const doc = { ...DOC_BASE };
    await covers.loadCover(doc);
    expect(covers.peekCover(doc)).toBe('data:image/jpeg;base64,NUEVA');

    await covers.deleteCover(doc.id);

    expect(covers.peekCover(doc)).toBeUndefined();
    expect(mockFileStore.deleteCacheFile).toHaveBeenCalledWith('cover:doc1');
  });

  it('cachea null para no reintentar en cada render', async () => {
    const doc = { ...DOC_BASE };
    mockImporter.readDocBytes.mockResolvedValue(new Uint8Array(0));
    await covers.loadCover(doc);
    await covers.loadCover(doc);
    expect(mockImporter.readDocBytes).toHaveBeenCalledTimes(1);
    expect(covers.peekCover(doc)).toBeNull();
  });
});
