jest.mock('../src/fileStore', () => ({
  getCacheFile: jest.fn(),
  putCacheFile: jest.fn(),
  deleteCacheFile: jest.fn(),
  fileExists: jest.fn(),
  deleteUri: jest.fn(),
}));

import {
  deleteCacheFile,
  deleteUri,
  fileExists,
  getCacheFile,
  putCacheFile,
} from '../src/fileStore';
import {
  cachePages,
  deletePageCache,
  readCachedPages,
} from '../src/pageCache';
import { PNG_BYTES } from './helpers/fixtures';

describe('pageCache', () => {
  beforeEach(() => {
    getCacheFile.mockResolvedValue(null);
    putCacheFile.mockResolvedValue(undefined);
    deleteCacheFile.mockResolvedValue(undefined);
    fileExists.mockResolvedValue(true);
    deleteUri.mockResolvedValue(undefined);
  });

  describe('readCachedPages', () => {
    it('devuelve null si el documento no tiene páginas cacheadas', async () => {
      await expect(readCachedPages({})).resolves.toBeNull();
      await expect(readCachedPages({ pages: [] })).resolves.toBeNull();
    });

    it('devuelve null si falta cualquier página', async () => {
      getCacheFile
        .mockResolvedValueOnce(PNG_BYTES)
        .mockResolvedValueOnce(null);
      await expect(
        readCachedPages({
          pages: [
            { key: 'page:1:0', name: 'a.png', mime: 'image/png' },
            { key: 'page:1:1', name: 'b.png', mime: 'image/png' },
          ],
        })
      ).resolves.toBeNull();
    });

    it('devuelve las páginas con sus bytes y valores por defecto', async () => {
      getCacheFile.mockResolvedValue(PNG_BYTES);
      const pages = await readCachedPages({
        pages: [{ key: 'page:1:0' }, { key: 'page:1:1', name: 'b.png', mime: 'image/jpeg' }],
      });

      expect(pages).toHaveLength(2);
      expect(pages[0]).toEqual({ name: '', mime: 'image/jpeg', bytes: PNG_BYTES });
      expect(pages[1]).toEqual({ name: 'b.png', mime: 'image/jpeg', bytes: PNG_BYTES });
    });

    it('reutiliza rutas de CBR extraído sin leer sus bytes', async () => {
      const pages = await readCachedPages({
        pages: [
          { key: 'page:1:0', uri: 'file:///tmp/page-0.jpg', name: 'p1.jpg', mime: 'image/jpeg' },
        ],
      });

      expect(pages).toEqual([
        {
          name: 'p1.jpg',
          mime: 'image/jpeg',
          uri: 'file:///tmp/page-0.jpg',
          size: 0,
        },
      ]);
      expect(getCacheFile).not.toHaveBeenCalled();
    });

    it('devuelve null si un archivo extraído ya no existe', async () => {
      fileExists.mockResolvedValue(false);
      await expect(
        readCachedPages({ pages: [{ key: 'page:1:0', uri: 'file:///tmp/page-0.jpg' }] })
      ).resolves.toBeNull();
    });
  });

  describe('cachePages', () => {
    it('guarda cada página y devuelve el manifiesto', async () => {
      const manifest = await cachePages(
        { id: 'doc1' },
        [
          { name: 'a.png', mime: 'image/png', bytes: PNG_BYTES },
          { bytes: PNG_BYTES },
        ]
      );

      expect(putCacheFile).toHaveBeenNthCalledWith(1, 'page:doc1:0', PNG_BYTES);
      expect(putCacheFile).toHaveBeenNthCalledWith(2, 'page:doc1:1', PNG_BYTES);
      expect(manifest).toEqual([
        { key: 'page:doc1:0', name: 'a.png', mime: 'image/png', size: PNG_BYTES.length },
        { key: 'page:doc1:1', name: '', mime: 'image/jpeg', size: PNG_BYTES.length },
      ]);
    });

    it('guarda la ruta de una página ya extraída sin copiar sus bytes', async () => {
      const manifest = await cachePages(
        { id: 'doc1' },
        [{ name: 'p1.jpg', mime: 'image/jpeg', uri: 'file:///tmp/page-0.jpg', size: 99 }]
      );

      expect(putCacheFile).not.toHaveBeenCalled();
      expect(manifest).toEqual([
        {
          key: 'page:doc1:0',
          uri: 'file:///tmp/page-0.jpg',
          name: 'p1.jpg',
          mime: 'image/jpeg',
          size: 99,
        },
      ]);
    });

    it('hace rollback si falla a mitad', async () => {
      putCacheFile
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('sin espacio'));

      const result = await cachePages(
        { id: 'doc1' },
        [{ bytes: PNG_BYTES }, { bytes: PNG_BYTES }]
      );

      expect(result).toBeNull();
      expect(deleteCacheFile).toHaveBeenCalledWith('page:doc1:0');
      expect(deleteCacheFile).not.toHaveBeenCalledWith('page:doc1:1');
    });
  });

  describe('deletePageCache', () => {
    it('borra todas las páginas del manifiesto', async () => {
      await deletePageCache({ pages: [{ key: 'a' }, { key: 'b' }] });
      expect(deleteCacheFile).toHaveBeenCalledWith('a');
      expect(deleteCacheFile).toHaveBeenCalledWith('b');
    });

    it('borra también los archivos de páginas extraídas de CBR', async () => {
      await deletePageCache({
        pages: [{ key: 'page:1:0', uri: 'file:///tmp/page-0.jpg' }],
      });
      expect(deleteUri).toHaveBeenCalledWith('file:///tmp/page-0.jpg');
      expect(deleteCacheFile).toHaveBeenCalledWith('page:1:0');
    });

    it('tolera documentos sin páginas', async () => {
      await deletePageCache(null);
      await deletePageCache({});
      await deletePageCache({ pages: [] });
      expect(deleteCacheFile).not.toHaveBeenCalled();
      expect(deleteUri).not.toHaveBeenCalled();
    });
  });
});
