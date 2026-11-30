jest.mock('../src/localFiles', () => ({
  pickLocalFiles: jest.fn(),
}));

jest.mock('../src/fileStore', () => ({
  putFile: jest.fn(),
  putFileFromUri: jest.fn(),
  getFile: jest.fn(),
  getFilePath: jest.fn(),
  getUriSize: jest.fn(),
  deleteFile: jest.fn(),
  readFileHeader: jest.fn(),
  readUriHeader: jest.fn(),
}));

import { pickLocalFiles } from '../src/localFiles';
import {
  deleteFile,
  getFile,
  getFilePath,
  getUriSize,
  putFile,
  putFileFromUri,
} from '../src/fileStore';
import {
  deleteDocumentFiles,
  importAssets,
  importFromPicker,
  loadImagePages,
  readDocBytes,
  readDocPath,
} from '../src/importer';
import { encodeUtf8 } from '../src/lib/bytes';
import { JPEG_BYTES, PNG_BYTES } from './helpers/fixtures';

function asset(name, { mime = '', bytes = PNG_BYTES, uri, size } = {}) {
  return {
    name,
    mime,
    size: size != null ? size : bytes.length,
    uri,
    read: jest.fn().mockResolvedValue(bytes),
  };
}

describe('importer', () => {
  beforeEach(() => {
    putFile.mockResolvedValue(undefined);
    putFileFromUri.mockResolvedValue(PNG_BYTES.length);
    getFile.mockResolvedValue(PNG_BYTES);
    getFilePath.mockImplementation((key) => `/files/${key}.bin`);
    getUriSize.mockResolvedValue(0);
    deleteFile.mockResolvedValue(undefined);
    pickLocalFiles.mockResolvedValue([]);
  });

  describe('importAssets', () => {
    it('importa documentos y calcula título y tamaño', async () => {
      const result = await importAssets([asset('One Piece v01.CBZ')]);

      expect(result.skipped).toEqual([]);
      expect(result.docs).toHaveLength(1);
      const doc = result.docs[0];
      expect(doc.id).toMatch(/^doc_/);
      expect(doc.format).toBe('cbz');
      expect(doc.title).toBe('One Piece v01');
      expect(doc.fileName).toBe('One Piece v01.CBZ');
      expect(doc.size).toBe(PNG_BYTES.length);
      expect(doc.files).toEqual([
        {
          key: `${doc.id}:0`,
          name: 'One Piece v01.CBZ',
          mime: '',
          size: PNG_BYTES.length,
        },
      ]);
      expect(putFile).toHaveBeenCalledWith(`${doc.id}:0`, PNG_BYTES);
    });

    it('omite formatos no compatibles', async () => {
      const result = await importAssets([asset('virus.exe'), asset('notas.md')]);
      expect(result.docs).toEqual([]);
      expect(result.skipped).toEqual([
        { name: 'virus.exe', reason: 'Formato no compatible' },
        { name: 'notas.md', reason: 'Formato no compatible' },
      ]);
      expect(putFile).not.toHaveBeenCalled();
    });

    it('omite archivos vacíos y limpia lo que se hubiera escrito', async () => {
      const empty = asset('vacio.pdf', { bytes: new Uint8Array(0) });
      const result = await importAssets([empty]);

      expect(result.docs).toEqual([]);
      expect(result.skipped).toEqual([
        { name: 'vacio.pdf', reason: 'El archivo está vacío.' },
      ]);
      expect(putFile).not.toHaveBeenCalled();
      expect(deleteFile).toHaveBeenCalledWith(expect.stringMatching(/:0$/));
    });

    it('informa del error si falla el almacenamiento', async () => {
      putFile.mockRejectedValueOnce(new Error('sin espacio'));
      const result = await importAssets([asset('comic.pdf')]);

      expect(result.docs).toEqual([]);
      expect(result.skipped).toEqual([{ name: 'comic.pdf', reason: 'sin espacio' }]);
      expect(deleteFile).toHaveBeenCalledWith(expect.stringMatching(/:0$/));
    });

    it('copia desde la URI sin leer el archivo en memoria', async () => {
      const big = asset('gigante.cbr', { uri: 'content://docs/1', size: 150 * 1024 * 1024 });
      putFileFromUri.mockResolvedValueOnce(150 * 1024 * 1024);
      const result = await importAssets([big]);

      expect(result.skipped).toEqual([]);
      expect(result.docs).toHaveLength(1);
      expect(result.docs[0].format).toBe('cbr');
      expect(result.docs[0].size).toBe(150 * 1024 * 1024);
      expect(putFileFromUri).toHaveBeenCalledWith(expect.stringMatching(/:0$/), 'content://docs/1');
      expect(big.read).not.toHaveBeenCalled();
      expect(putFile).not.toHaveBeenCalled();
    });

    it('no carga en memoria un archivo grande si la copia falla', async () => {
      const big = asset('gigante.cbr', { uri: 'content://docs/1', size: 150 * 1024 * 1024 });
      putFileFromUri.mockRejectedValueOnce(new Error('sin espacio'));
      const result = await importAssets([big]);

      expect(result.docs).toEqual([]);
      expect(result.skipped).toHaveLength(1);
      expect(result.skipped[0].reason).toMatch(/espacio libre/);
      expect(big.read).not.toHaveBeenCalled();
      expect(deleteFile).toHaveBeenCalledWith(expect.stringMatching(/:0$/));
    });

    it('consulta el tamaño si la copia falla y el asset no lo trae', async () => {
      const big = asset('gigante.cbz', { uri: 'content://docs/2', size: 0 });
      putFileFromUri.mockRejectedValueOnce(new Error('fallo'));
      getUriSize.mockResolvedValueOnce(120 * 1024 * 1024);
      const result = await importAssets([big]);

      expect(getUriSize).toHaveBeenCalledWith('content://docs/2');
      expect(result.skipped[0].reason).toMatch(/espacio libre/);
      expect(big.read).not.toHaveBeenCalled();
    });

    it('usa el respaldo en memoria solo para archivos pequeños', async () => {
      const small = asset('pequeno.pdf', { uri: 'content://docs/3' });
      putFileFromUri.mockRejectedValueOnce(new Error('fallo'));
      const result = await importAssets([small]);

      expect(result.skipped).toEqual([]);
      expect(result.docs).toHaveLength(1);
      expect(small.read).toHaveBeenCalled();
      expect(putFile).toHaveBeenCalledWith(expect.stringMatching(/:0$/), PNG_BYTES);
    });

    it('agrupa varias imágenes en un solo documento ordenado', async () => {
      const result = await importAssets([
        asset('foto10.jpg', { bytes: JPEG_BYTES }),
        asset('foto2.png'),
        asset('foto1.jpg', { bytes: JPEG_BYTES }),
      ]);

      expect(result.skipped).toEqual([]);
      expect(result.docs).toHaveLength(1);
      const doc = result.docs[0];
      expect(doc.format).toBe('images');
      expect(doc.title).toBe('Imágenes (3)');
      expect(doc.fileName).toBe('3 imágenes seleccionadas');
      expect(doc.files.map((file) => file.name)).toEqual(['foto1.jpg', 'foto2.png', 'foto10.jpg']);
      expect(doc.files.map((file) => file.mime)).toEqual(['', '', '']);
      expect(doc.size).toBe(PNG_BYTES.length + JPEG_BYTES.length * 2);
    });

    it('usa el nombre del archivo si solo hay una imagen', async () => {
      const result = await importAssets([asset('portada.png')]);
      expect(result.docs[0].title).toBe('portada');
      expect(result.docs[0].fileName).toBe('portada.png');
    });

    it('limpia las imágenes ya guardadas si falla una del grupo', async () => {
      putFile
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('fallo al escribir'));
      const result = await importAssets([asset('a.png'), asset('b.png')]);

      expect(result.docs).toEqual([]);
      expect(result.skipped).toHaveLength(1);
      expect(result.skipped[0].reason).toBe('fallo al escribir');
      expect(deleteFile).toHaveBeenCalledTimes(2);
    });

    it('ordena los documentos por fecha de alta descendente', async () => {
      let clock = 1000;
      const now = jest.spyOn(Date, 'now').mockImplementation(() => {
        clock += 1000;
        return clock;
      });
      const result = await importAssets([asset('a.pdf'), asset('b.pdf')]);
      expect(result.docs).toHaveLength(2);
      expect(result.docs[0].addedAt).toBeGreaterThan(result.docs[1].addedAt);
      now.mockRestore();
    });
  });

  describe('importFromPicker', () => {
    it('pide varios archivos y los importa', async () => {
      pickLocalFiles.mockResolvedValueOnce([asset('a.txt', { bytes: encodeUtf8('hola') })]);
      const result = await importFromPicker();
      expect(pickLocalFiles).toHaveBeenCalledWith({ multiple: true });
      expect(result.docs).toHaveLength(1);
      expect(result.docs[0].format).toBe('txt');
    });
  });

  describe('lectura de documentos', () => {
    it('readDocBytes devuelve los bytes del índice pedido', async () => {
      const doc = { files: [{ key: 'a:0' }, { key: 'a:1' }] };
      await expect(readDocBytes(doc, 1)).resolves.toBe(PNG_BYTES);
      expect(getFile).toHaveBeenCalledWith('a:1');
    });

    it('readDocBytes explica si el archivo ya no existe', async () => {
      await expect(readDocBytes({ files: [] })).rejects.toThrow(
        'El archivo ya no está disponible.'
      );
      await expect(readDocBytes(null)).rejects.toThrow('El archivo ya no está disponible.');
      await expect(readDocBytes({ files: [{ key: 'x' }] }, 3)).rejects.toThrow(
        'El archivo ya no está disponible.'
      );
    });

    it('readDocBytes falla si no hay datos guardados', async () => {
      getFile.mockResolvedValueOnce(new Uint8Array(0));
      await expect(readDocBytes({ files: [{ key: 'x' }] })).rejects.toThrow(
        /No se encontraron los datos/
      );
    });

    it('readDocPath devuelve la ruta o null', () => {
      expect(readDocPath({ files: [{ key: 'a:0' }] })).toBe('/files/a:0.bin');
      expect(readDocPath({ files: [] })).toBeNull();
      expect(readDocPath(null)).toBeNull();
    });

    it('deleteDocumentFiles borra todos los archivos y tolera fallos', async () => {
      deleteFile.mockRejectedValueOnce(new Error('fallo'));
      await deleteDocumentFiles({ files: [{ key: 'a' }, { key: 'b' }] });
      expect(deleteFile).toHaveBeenCalledWith('a');
      expect(deleteFile).toHaveBeenCalledWith('b');

      deleteFile.mockClear();
      await deleteDocumentFiles(null);
      await deleteDocumentFiles({});
      expect(deleteFile).not.toHaveBeenCalled();
    });

    it('loadImagePages devuelve las páginas con nombre y MIME', async () => {
      const doc = {
        files: [
          { name: 'a.png', mime: '', key: 'a:0' },
          { name: 'b.jpg', mime: 'image/jpeg', key: 'a:1' },
        ],
      };
      const pages = await loadImagePages(doc);
      expect(pages).toHaveLength(2);
      expect(pages[0]).toMatchObject({ name: 'a.png', mime: 'image/png', bytes: PNG_BYTES });
      expect(pages[1]).toMatchObject({ name: 'b.jpg', mime: 'image/jpeg', bytes: PNG_BYTES });
    });
  });
});
