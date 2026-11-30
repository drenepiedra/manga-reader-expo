import {
  bytesFromUri,
  deleteCacheFile,
  deleteFile,
  getCacheFile,
  getFile,
  getFilePath,
  putCacheFile,
  putFile,
} from '../../src/fileStore.web';

const bytesOf = (...values) => Uint8Array.from(values);

describe('fileStore.web (respaldo en memoria sin IndexedDB)', () => {
  it('guarda, lee y borra archivos', async () => {
    expect(typeof indexedDB).toBe('undefined');

    await putFile('doc:0', bytesOf(1, 2, 3));
    await expect(getFile('doc:0')).resolves.toEqual(bytesOf(1, 2, 3));

    await deleteFile('doc:0');
    await expect(getFile('doc:0')).resolves.toBeNull();
  });

  it('devuelve copias para no mutar lo guardado', async () => {
    await putFile('doc:1', bytesOf(4, 5));
    const first = await getFile('doc:1');
    first[0] = 99;

    await expect(getFile('doc:1')).resolves.toEqual(bytesOf(4, 5));
  });

  it('usa un prefijo separado para portadas y caché', async () => {
    await putCacheFile('cover:abc', bytesOf(7));
    await expect(getCacheFile('cover:abc')).resolves.toEqual(bytesOf(7));
    await expect(getFile('cover:abc')).resolves.toBeNull();
    await expect(getFile('cache:cover:abc')).resolves.toEqual(bytesOf(7));

    await deleteCacheFile('cover:abc');
    await expect(getCacheFile('cover:abc')).resolves.toBeNull();
  });

  it('tolera leer claves que no existen', async () => {
    await expect(getFile('no-existe')).resolves.toBeNull();
    await expect(getCacheFile('no-existe')).resolves.toBeNull();
  });

  it('en web no hay ruta de archivo nativa', () => {
    expect(getFilePath('doc:0')).toBeNull();
  });

  describe('bytesFromUri', () => {
    it('descarga una URL remota', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: async () => bytesOf(9, 8).buffer,
      });

      await expect(bytesFromUri('https://x.test/a.png')).resolves.toEqual(bytesOf(9, 8));
      expect(global.fetch).toHaveBeenCalledWith('https://x.test/a.png');
    });

    it('falla con un error legible si la respuesta no es correcta', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 404,
        arrayBuffer: async () => new ArrayBuffer(0),
      });
      await expect(bytesFromUri('https://x.test/no.png')).rejects.toThrow(/404/);
    });

    it('acepta data: aunque response.ok sea false', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 0,
        arrayBuffer: async () => bytesOf(1).buffer,
      });
      await expect(bytesFromUri('data:image/png;base64,AQ==')).resolves.toEqual(bytesOf(1));
    });
  });
});
