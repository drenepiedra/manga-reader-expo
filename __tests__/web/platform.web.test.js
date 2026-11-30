import { createPageUri, releasePageUri } from '../../src/lib/pageUri.web';
import { fileUri, localPath } from '../../src/lib/mangaTools.web';

describe('variantes web', () => {
  it('createPageUri crea un blob URL con el MIME indicado', () => {
    const create = jest.fn(() => 'blob:http://localhost/123');
    URL.createObjectURL = create;

    const uri = createPageUri(Uint8Array.from([1, 2]), 'image/png');

    expect(uri).toBe('blob:http://localhost/123');
    expect(create).toHaveBeenCalledTimes(1);
    const blob = create.mock.calls[0][0];
    expect(blob.type).toBe('image/png');
  });

  it('releasePageUri solo revoca blob URLs', () => {
    const revoke = jest.fn();
    URL.revokeObjectURL = revoke;

    releasePageUri('blob:http://localhost/123');
    expect(revoke).toHaveBeenCalledWith('blob:http://localhost/123');

    revoke.mockClear();
    releasePageUri('https://x.test/a.png');
    releasePageUri(null);
    expect(revoke).not.toHaveBeenCalled();
  });

  it('mangaTools.web no transforma las rutas', () => {
    expect(localPath('/tmp/a.pdf')).toBe('/tmp/a.pdf');
    expect(fileUri('/tmp/a.pdf')).toBe('/tmp/a.pdf');
  });
});
