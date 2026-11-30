import {
  assetsFromFileList,
  fileToAsset,
  pickLocalFiles,
} from '../../src/localFiles.web';

function makeFile(name, { type = '', bytes = Uint8Array.from([1, 2, 3]) } = {}) {

  return {
    name,
    type,
    size: bytes.length,
    arrayBuffer: jest.fn().mockResolvedValue(bytes.buffer),
  };
}

describe('localFiles.web', () => {
  it('convierte un File en asset', async () => {
    const bytes = Uint8Array.from([1, 2, 3]);
    const file = makeFile('comic.cbz', { type: 'application/x-cbz', bytes });
    const asset = fileToAsset(file);

    expect(asset).toMatchObject({
      name: 'comic.cbz',
      size: 3,
      mime: 'application/x-cbz',
    });
    await expect(asset.read()).resolves.toEqual(bytes.buffer);
  });

  it('filtra archivos sin nombre y conserva el orden', () => {
    const assets = assetsFromFileList([
      makeFile('b.png'),
      null,
      { size: 1 },
      makeFile('a.jpg', { type: 'image/jpeg' }),
    ]);
    expect(assets.map((asset) => asset.name)).toEqual(['b.png', 'a.jpg']);
  });

  it('abre un input de archivos y resuelve con la selección', async () => {
    const click = jest
      .spyOn(HTMLInputElement.prototype, 'click')
      .mockImplementation(() => {});

    const promise = pickLocalFiles({ multiple: true });

    const input = document.querySelector('input[type="file"]');
    expect(input).toBeTruthy();
    expect(input.multiple).toBe(true);
    expect(input.accept).toContain('.cbz');
    expect(click).toHaveBeenCalled();

    const file = makeFile('seleccion.pdf', { type: 'application/pdf' });
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.onchange();

    const assets = await promise;
    expect(assets).toHaveLength(1);
    expect(assets[0].name).toBe('seleccion.pdf');
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });

  it('resuelve vacío si el usuario cierra el selector sin elegir', async () => {
    jest.useFakeTimers();
    jest.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});

    const promise = pickLocalFiles();
    const input = document.querySelector('input[type="file"]');
    Object.defineProperty(input, 'files', { value: [], configurable: true });

    window.dispatchEvent(new window.Event('focus'));
    jest.advanceTimersByTime(600);

    await expect(promise).resolves.toEqual([]);
    jest.useRealTimers();
  });
});
