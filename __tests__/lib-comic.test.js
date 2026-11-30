import { parseCbz } from '../src/lib/cbz';
import { parseComic, sniffArchive } from '../src/lib/comic';
import { comicInfoFromZip } from '../src/lib/comicMetadata';
import { encodeUtf8 } from '../src/lib/bytes';
import {
  COMIC_INFO_XML,
  JPEG_BYTES,
  PNG_BYTES,
  buildCbz,
  buildZip,
} from './helpers/fixtures';

describe('lib/comic, cbz y metadatos', () => {
  describe('sniffArchive', () => {
    it('detecta ZIP, RAR y 7z por sus firmas', () => {
      expect(sniffArchive(Uint8Array.from([0x50, 0x4b, 0x03, 0x04]))).toBe('zip');
      expect(sniffArchive(Uint8Array.from([0x50, 0x4b, 0x05, 0x06]))).toBe('zip');
      expect(sniffArchive(Uint8Array.from([0x50, 0x4b, 0x07, 0x08]))).toBe('zip');
      expect(sniffArchive(Uint8Array.from([0x52, 0x61, 0x72, 0x21]))).toBe('rar');
      expect(sniffArchive(Uint8Array.from([0x37, 0x7a, 0xbc, 0xaf]))).toBe('7z');
      expect(sniffArchive(encodeUtf8('nada'))).toBe('unknown');
      expect(sniffArchive(new Uint8Array(0))).toBe('unknown');
      expect(sniffArchive(null)).toBe('unknown');
    });
  });

  describe('parseCbz', () => {
    it('extrae las páginas y ordena naturalmente', async () => {
      const buffer = await buildCbz({ pages: 10 });
      const result = await parseCbz(buffer);
      expect(result.count).toBe(10);
      expect(result.pages.map((page) => page.name)).toEqual(
        Array.from({ length: 10 }, (_, i) => `page-${i + 1}.${i % 2 === 0 ? 'png' : 'jpg'}`)
      );
      expect(result.pages[0].mime).toBe('image/png');
      expect(result.pages[1].mime).toBe('image/jpeg');
    });

    it('ignora metadatos, textos y archivos de macOS', async () => {
      const buffer = await buildCbz({
        pages: 2,
        comicInfo: COMIC_INFO_XML,
        extra: {
          'notas.txt': 'texto',
          'datos.json': '{}',
          '__MACOSX/._page-1.png': PNG_BYTES,
          '__MACOSX/duplicado.png': PNG_BYTES,
          '._page-2.png': PNG_BYTES,
          'carpeta/portada.jpg': JPEG_BYTES,
        },
      });

      const result = await parseCbz(buffer);
      expect(result.pages.map((page) => page.name)).toEqual([
        'carpeta/portada.jpg',
        'page-1.png',
        'page-2.jpg',
      ]);
    });

    it('detecta imágenes sin extensión por sus bytes', async () => {
      const buffer = await buildZip({
        '001': PNG_BYTES,
        '002': JPEG_BYTES,
        'leeme.md': '# hola',
      });
      const result = await parseCbz(buffer);
      expect(result.count).toBe(2);
      expect(result.pages.map((page) => page.mime)).toEqual(['image/png', 'image/jpeg']);
    });

    it('falla con un mensaje claro si no hay imágenes', async () => {
      const buffer = await buildZip({ 'leeme.txt': 'hola', 'datos.xml': '<x/>' });
      await expect(parseCbz(buffer)).rejects.toThrow(/no contiene imágenes compatibles/);
    });
  });

  describe('comicInfoFromZip', () => {
    it('lee ComicInfo.xml en cualquier carpeta y mayúsculas', async () => {
      for (const name of ['ComicInfo.xml', 'sub/COMICINFO.XML', 'Sub/ComicInfo.xml']) {
        const buffer = await buildZip({ [name]: COMIC_INFO_XML, 'page.png': PNG_BYTES });
        await expect(comicInfoFromZip(buffer)).resolves.toMatchObject({
          series: 'One Piece',
          number: 1,
        });
      }
    });

    it('devuelve null si no hay ComicInfo.xml', async () => {
      const buffer = await buildZip({ 'page.png': PNG_BYTES });
      await expect(comicInfoFromZip(buffer)).resolves.toBeNull();
    });
  });

  describe('parseComic', () => {
    it('abre ZIP como CBZ', async () => {
      const buffer = await buildCbz({ pages: 2 });
      const result = await parseComic(buffer);
      expect(result.count).toBe(2);
    });

    it('explica que 7z no es compatible', async () => {
      const buffer = Uint8Array.from([0x37, 0x7a, 0xbc, 0xaf, 0x00]);
      await expect(parseComic(buffer)).rejects.toThrow(/7z/);
      await expect(parseComic(buffer)).rejects.toThrow(/CBZ \(ZIP\)/);
    });

    it('explica que el archivo no es un cómic válido', async () => {
      await expect(parseComic(encodeUtf8('no soy un zip'))).rejects.toThrow(
        /no es un CBR\/CBZ válido/
      );
    });
  });
});
