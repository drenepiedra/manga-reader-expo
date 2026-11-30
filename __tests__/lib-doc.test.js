import { extractDocText, parseDoc } from '../src/lib/doc';
import { encodeUtf8 } from '../src/lib/bytes';

const OLE_MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

function utf16le(text) {
  const out = [];
  for (const char of text) {
    const code = char.charCodeAt(0);
    out.push(code & 0xff, (code >> 8) & 0xff);
  }
  return Uint8Array.from(out);
}

describe('lib/doc', () => {
  describe('extractDocText', () => {
    it('extrae texto de un RTF', () => {
      const rtf = encodeUtf8('{\\rtf1\\ansi Hola\\par Mundo}');
      const result = extractDocText(rtf, 'rtf');
      expect(result.text).toBe('Hola\nMundo');
      expect(result.title).toBe('rtf');
    });

    it('extrae texto de un HTML disfrazado de DOC', () => {
      const html = encodeUtf8(
        '<!doctype html><html><head><style>p{}</style></head><body><p>Hola</p><script>x</script><p>Mundo</p></body></html>'
      );
      const result = extractDocText(html);
      expect(result.text).toBe('Hola\nMundo');
    });

    it('detecta UTF-16LE sin BOM', () => {
      const result = extractDocText(utf16le('Hola mundo'));
      expect(result.text).toBe('Hola mundo');
    });

    it('decodifica Windows-1252 cuando no es UTF-16', () => {
      const bytes = Uint8Array.from([0x48, 0x6f, 0x6c, 0x61, 0x20, 0xe9]);
      const result = extractDocText(bytes);
      expect(result.text).toBe('Hola é');
    });

    it('limpia controles, líneas vacías y duplicados seguidos', () => {
      const bytes = encodeUtf8('Uno\n\nDos\nDos\n\nTres');
      const result = extractDocText(bytes);
      expect(result.text).toBe('Uno\nDos\nTres');
    });
  });

  describe('parseDoc', () => {
    it('devuelve texto, HTML y marca DOC antiguo por su firma OLE', () => {
      const bytes = Uint8Array.from([...OLE_MAGIC, ...encodeUtf8('Hola documento')]);
      const result = parseDoc(bytes, 'Viejo');
      expect(result.title).toBe('Viejo');
      expect(result.text).toContain('Hola documento');
      expect(result.isLegacyDoc).toBe(true);
      expect(result.isApproximate).toBe(true);
      expect(result.html).toContain('<p>');
      expect(result.html).toContain('Content-Security-Policy');
    });

    it('no marca como OLE un RTF', () => {
      const result = parseDoc(encodeUtf8('{\\rtf1 Hola}'));
      expect(result.isLegacyDoc).toBe(false);
    });

    it('lanza un error claro si no hay texto', () => {
      expect(() => parseDoc(new Uint8Array(0))).toThrow(/No se pudo extraer texto/);
      expect(() => parseDoc(Uint8Array.from([0x00, 0x01, 0x02]))).toThrow(
        /guardarlo como DOCX o PDF/
      );
    });
  });
});
