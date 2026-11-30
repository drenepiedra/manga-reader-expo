import {
  DOCUMENT_EXTENSIONS,
  FILE_ACCEPT,
  FORMATS,
  IMAGE_EXTENSIONS,
  SUPPORTED_LABEL,
  extensionOf,
  formatBytes,
  formatLabel,
  formatOf,
  imageMimeFor,
  isImageFormat,
  isImageName,
  isPageFormat,
} from '../src/format';

describe('format', () => {
  describe('extensionOf', () => {
    it('extrae la extensión en minúsculas', () => {
      expect(extensionOf('Mi Comic.CBZ')).toBe('cbz');
      expect(extensionOf('foto.WebP')).toBe('webp');
    });

    it('ignora query string y hash', () => {
      expect(extensionOf('archivo.pdf?token=1#page=2')).toBe('pdf');
      expect(extensionOf('https://x.test/a.epub?v=2')).toBe('epub');
    });

    it('devuelve cadena vacía si no hay extensión', () => {
      expect(extensionOf('README')).toBe('');
      expect(extensionOf('')).toBe('');
      expect(extensionOf(undefined)).toBe('');
    });
  });

  describe('formatOf', () => {
    it('detecta documentos por extensión', () => {
      for (const ext of DOCUMENT_EXTENSIONS) {
        expect(formatOf(`archivo.${ext}`)).toBe(ext);
      }
    });

    it('detecta imágenes por extensión', () => {
      expect(formatOf('foto.JPG')).toBe('images');
      expect(formatOf('foto.jpeg')).toBe('images');
      expect(formatOf('foto.png')).toBe('images');
      expect(formatOf('foto.avif')).toBe('images');
    });

    it('usa el MIME cuando no hay extensión útil', () => {
      expect(formatOf('sin-extension', 'application/pdf')).toBe('pdf');
      expect(formatOf('', 'application/epub+zip')).toBe('epub');
      expect(
        formatOf('', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
      ).toBe('docx');
      expect(formatOf('', 'application/msword')).toBe('doc');
      expect(formatOf('', 'application/vnd.comicbook+zip')).toBe('cbz');
      expect(formatOf('', 'application/x-cbz')).toBe('cbz');
      expect(formatOf('', 'application/x-cbr')).toBe('cbr');
      expect(formatOf('', 'application/x-rar-compressed')).toBe('cbr');
      expect(formatOf('', 'image/png')).toBe('images');
      expect(formatOf('', 'text/plain')).toBe('txt');
    });

    it('prioriza la extensión sobre el MIME', () => {
      expect(formatOf('copia.cbz', 'application/pdf')).toBe('cbz');
    });

    it('devuelve null si no reconoce el formato', () => {
      expect(formatOf('archivo.xyz')).toBeNull();
      expect(formatOf('archivo', 'application/octet-stream')).toBeNull();
      expect(formatOf()).toBeNull();
    });
  });

  describe('helpers de formato', () => {
    it('formatLabel usa la etiqueta conocida o mayúsculas', () => {
      expect(formatLabel('pdf')).toBe('PDF');
      expect(formatLabel('images')).toBe('IMÁGENES');
      expect(formatLabel('desconocido')).toBe('DESCONOCIDO');
      expect(formatLabel(null)).toBe('');
    });

    it('isPageFormat solo acepta imágenes, CBZ y CBR', () => {
      expect(isPageFormat('images')).toBe(true);
      expect(isPageFormat('cbz')).toBe(true);
      expect(isPageFormat('cbr')).toBe(true);
      expect(isPageFormat('pdf')).toBe(false);
      expect(isPageFormat('txt')).toBe(false);
    });

    it('isImageFormat solo acepta imágenes sueltas', () => {
      expect(isImageFormat('images')).toBe(true);
      expect(isImageFormat('cbz')).toBe(false);
    });

    it('imageMimeFor devuelve el MIME correcto', () => {
      expect(imageMimeFor('a.jpg')).toBe('image/jpeg');
      expect(imageMimeFor('a.jpeg')).toBe('image/jpeg');
      expect(imageMimeFor('a.png')).toBe('image/png');
      expect(imageMimeFor('a.webp')).toBe('image/webp');
      expect(imageMimeFor('a.gif')).toBe('image/gif');
      expect(imageMimeFor('a.avif')).toBe('image/avif');
      expect(imageMimeFor('a.bmp')).toBe('image/bmp');
      expect(imageMimeFor('a.svg')).toBe('image/svg+xml');
      expect(imageMimeFor('a.xyz')).toBe('application/octet-stream');
    });

    it('isImageName reconoce también SVG en mayúsculas', () => {
      expect(isImageName('a.PNG')).toBe(true);
      expect(isImageName('a.svg')).toBe(true);
      expect(isImageName('a.pdf')).toBe(false);
    });
  });

  describe('formatBytes', () => {
    it('formatea bytes, KB, MB y GB', () => {
      expect(formatBytes(0)).toBe('0 B');
      expect(formatBytes(512)).toBe('512 B');
      expect(formatBytes(1023)).toBe('1023 B');
      expect(formatBytes(1024)).toBe('1.0 KB');
      expect(formatBytes(1536)).toBe('1.5 KB');
      expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
      expect(formatBytes(1.5 * 1024 * 1024)).toBe('1.5 MB');
      expect(formatBytes(1024 * 1024 * 1024)).toBe('1.00 GB');
      expect(formatBytes(1.5 * 1024 * 1024 * 1024)).toBe('1.50 GB');
    });

    it('tolera valores raros', () => {
      expect(formatBytes(null)).toBe('0 B');
      expect(formatBytes(undefined)).toBe('0 B');
      expect(formatBytes('1024')).toBe('1.0 KB');
    });
  });

  it('expone catálogos coherentes', () => {
    expect(FORMATS.pdf.mime).toBe('application/pdf');
    expect(new Set(DOCUMENT_EXTENSIONS).size).toBe(DOCUMENT_EXTENSIONS.length);
    expect(new Set(IMAGE_EXTENSIONS).size).toBe(IMAGE_EXTENSIONS.length);
    expect(SUPPORTED_LABEL).toContain('CBZ');
    expect(SUPPORTED_LABEL).toContain('CBR');
    expect(FILE_ACCEPT).toContain('.pdf');
    expect(FILE_ACCEPT).toContain('.cbz');
    expect(FILE_ACCEPT).toContain('.webp');
  });
});
