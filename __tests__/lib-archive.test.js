import {
  archiveName,
  assertPages,
  detectImageMime,
  pagesFromExtracted,
  pagesFromImageFiles,
} from '../src/lib/archive';
import { encodeUtf8 } from '../src/lib/bytes';
import {
  AVIF_BYTES,
  BMP_BYTES,
  GIF_BYTES,
  JPEG_BYTES,
  PNG_BYTES,
  SVG_BYTES,
  WEBP_BYTES,
  XML_SVG_BYTES,
} from './helpers/fixtures';

describe('lib/archive', () => {
  describe('detectImageMime', () => {
    it('reconoce las firmas de imágenes compatibles', () => {
      expect(detectImageMime(PNG_BYTES)).toBe('image/png');
      expect(detectImageMime(JPEG_BYTES)).toBe('image/jpeg');
      expect(detectImageMime(GIF_BYTES)).toBe('image/gif');
      expect(detectImageMime(WEBP_BYTES)).toBe('image/webp');
      expect(detectImageMime(BMP_BYTES)).toBe('image/bmp');
      expect(detectImageMime(AVIF_BYTES)).toBe('image/avif');
      expect(detectImageMime(SVG_BYTES)).toBe('image/svg+xml');
      expect(detectImageMime(XML_SVG_BYTES)).toBe('image/svg+xml');
    });

    it('devuelve null si no reconoce el contenido', () => {
      expect(detectImageMime(new Uint8Array(0))).toBeNull();
      expect(detectImageMime(encodeUtf8('texto plano'))).toBeNull();
      expect(detectImageMime(null)).toBeNull();
    });
  });

  describe('archiveName', () => {
    it('normaliza barras y quita la inicial', () => {
      expect(archiveName('carpeta\\pagina.png')).toBe('carpeta/pagina.png');
      expect(archiveName('/pagina.png')).toBe('pagina.png');
      expect(archiveName('')).toBe('');
      expect(archiveName(null)).toBe('');
    });
  });

  describe('pagesFromExtracted', () => {
    it('detecta imágenes por extensión o por bytes y las ordena naturalmente', () => {
      const pages = pagesFromExtracted([
        { name: 'pagina10.png', bytes: PNG_BYTES },
        { name: 'pagina2.bin', bytes: JPEG_BYTES },
        { name: 'pagina1.jpg', bytes: JPEG_BYTES },
      ]);

      expect(pages.map((page) => page.name)).toEqual(['pagina1.jpg', 'pagina2.bin', 'pagina10.png']);
      expect(pages[1].mime).toBe('image/jpeg');
      expect(pages[2].mime).toBe('image/png');
    });

    it('ignora archivos vacíos o sin bytes', () => {
      const pages = pagesFromExtracted([
        { name: 'vacia.png', bytes: new Uint8Array(0) },
        { name: 'nula.png' },
        { name: 'ok.png', bytes: PNG_BYTES },
        null,
      ]);
      expect(pages).toHaveLength(1);
      expect(pages[0].name).toBe('ok.png');
    });

    it('normaliza nombres con barras invertidas', () => {
      const pages = pagesFromExtracted([{ name: 'carpeta\\pagina.png', bytes: PNG_BYTES }]);
      expect(pages[0].name).toBe('carpeta/pagina.png');
    });

    it('da un error útil con las extensiones encontradas', () => {
      expect(() =>
        pagesFromExtracted(
          [
            { name: 'leeme.txt', bytes: encodeUtf8('hola') },
            { name: 'datos.json', bytes: encodeUtf8('{}') },
          ],
          'El CBZ'
        )
      ).toThrow(/El CBZ no contiene imágenes compatibles/);

      try {
        pagesFromExtracted(
          [
            { name: 'leeme.txt', bytes: encodeUtf8('hola') },
            { name: 'datos.json', bytes: encodeUtf8('{}') },
          ],
          'El CBZ'
        );
      } catch (error) {
        expect(error.message).toContain('.txt');
        expect(error.message).toContain('.json');
      }
    });

    it('menciona archivos cifrados o divididos en el error', () => {
      expect(() => pagesFromExtracted([])).toThrow(/cifrado|dividido/);
    });
  });

  describe('pagesFromImageFiles', () => {
    it('usa el MIME indicado o lo deduce de la extensión', () => {
      const pages = pagesFromImageFiles([
        { name: 'a.png', bytes: PNG_BYTES },
        { name: 'b.jpg', bytes: JPEG_BYTES, mime: 'image/custom' },
      ]);
      expect(pages[0].mime).toBe('image/png');
      expect(pages[1].mime).toBe('image/custom');
    });
  });

  describe('assertPages', () => {
    it('devuelve las páginas si hay alguna', () => {
      const pages = [{ name: 'a', bytes: PNG_BYTES }];
      expect(assertPages(pages, 'El PDF')).toBe(pages);
    });

    it('lanza un error claro si no hay páginas', () => {
      expect(() => assertPages([], 'El PDF')).toThrow(
        'El PDF no contiene imágenes compatibles.'
      );
    });
  });
});
