import {
  decodeEntities,
  escapeHtml,
  stripHtml,
  textToHtml,
  wrapHtmlDocument,
} from '../src/lib/html';

describe('lib/html', () => {
  describe('escapeHtml', () => {
    it('escapa los cinco caracteres peligrosos', () => {
      expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
        '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;'
      );
    });

    it('trata null y undefined como cadena vacía', () => {
      expect(escapeHtml(null)).toBe('');
      expect(escapeHtml(undefined)).toBe('');
    });
  });

  describe('decodeEntities', () => {
    it('decodifica entidades con nombre y numéricas', () => {
      expect(decodeEntities('&amp; &lt; &gt; &quot; &apos;')).toBe('& < > " \'');
      expect(decodeEntities('&nbsp;')).toBe(' ');
      expect(decodeEntities('&hellip; &mdash; &raquo;')).toBe('… — »');
      expect(decodeEntities('&oacute; &ntilde; &iexcl; &iquest;')).toBe('ó ñ ¡ ¿');
    });

    it('decodifica entidades decimales y hexadecimales', () => {
      expect(decodeEntities('&#65;&#x42;&#x1F44B;')).toBe('AB👋');
    });

    it('conserva entidades desconocidas o inválidas', () => {
      const unknown = '&desconocida;';
      const invalidHex = '&#xZZ;';
      const outOfRange = '&#99999999;';
      expect(decodeEntities(unknown)).toBe(unknown);
      expect(decodeEntities(invalidHex)).toBe(invalidHex);
      expect(decodeEntities(outOfRange)).toBe(outOfRange);
    });

    it('tolera valores nulos', () => {
      expect(decodeEntities(null)).toBe('');
      expect(decodeEntities(undefined)).toBe('');
    });
  });

  describe('stripHtml', () => {
    it('convierte bloques y saltos en líneas', () => {
      expect(stripHtml('<p>Uno</p><p>Dos</p>')).toBe('Uno\nDos');
      expect(stripHtml('Uno<br>Dos<br/>Tres')).toBe('Uno\nDos\nTres');
      expect(stripHtml('<div>Uno</div><div>Dos</div>')).toBe('Uno\nDos');
      expect(stripHtml('<li>Uno</li><li>Dos</li>')).toBe('Uno\nDos');
    });

    it('elimina script, style y head', () => {
      const html =
        '<html><head><title>No</title><style>p{color:red}</style></head><body><p>Hola</p><script>alert(1)</script></body></html>';
      const text = stripHtml(html);
      expect(text).toBe('Hola');
      expect(text).not.toContain('alert');
      expect(text).not.toContain('color');
    });

    it('decodifica entidades y normaliza espacios', () => {
      expect(stripHtml('<p>Hola&nbsp;&nbsp;mundo</p>')).toBe('Hola mundo');
      expect(stripHtml('  a   b  \n\n\n  c  ')).toBe('a b\n\nc');
      expect(stripHtml('<p>A</p><p></p><p></p><p>B</p>')).toBe('A\n\nB');
    });

    it('tolera valores nulos', () => {
      expect(stripHtml(null)).toBe('');
    });
  });

  describe('textToHtml', () => {
    it('separa párrafos por líneas en blanco', () => {
      expect(textToHtml('Uno\n\nDos')).toBe('<p>Uno</p>\n<p>Dos</p>');
    });

    it('convierte saltos simples en <br>', () => {
      expect(textToHtml('Uno\nDos')).toBe('<p>Uno<br>Dos</p>');
    });

    it('escapa el contenido', () => {
      expect(textToHtml('<b> & "comillas"</b>')).toBe(
        '<p>&lt;b&gt; &amp; &quot;comillas&quot;&lt;/b&gt;</p>'
      );
    });

    it('devuelve un párrafo vacío si no hay texto', () => {
      expect(textToHtml('')).toBe('<p></p>');
      expect(textToHtml('   \n\n  ')).toBe('<p></p>');
      expect(textToHtml(null)).toBe('<p></p>');
    });
  });

  describe('wrapHtmlDocument', () => {
    it('incluye título escapado y CSP restrictiva', () => {
      const html = wrapHtmlDocument('<p>Hola</p>', 'Título <malo>');
      expect(html).toContain('<title>Título &lt;malo&gt;</title>');
      expect(html).toContain('Content-Security-Policy');
      expect(html).toContain("script-src 'none'");
      expect(html).toContain("connect-src 'none'");
      expect(html).toContain("object-src 'none'");
      expect(html).toContain('<p>Hola</p>');
    });

    it('elimina enlaces y formularios del cuerpo', () => {
      const html = wrapHtmlDocument(
        '<a href="https://evil.test" target="_blank" rel="noopener">Enlace</a>' +
          '<form action="x"><input value="y" /></form>' +
          '<iframe src="https://evil.test"></iframe>' +
          '<meta http-equiv="refresh" content="0;url=https://evil.test">' +
          '<p>Texto</p>',
        'Doc'
      );

      expect(html).toContain('Enlace');
      expect(html).toContain('<p>Texto</p>');
      expect(html).not.toContain('href=');
      expect(html).not.toContain('target=');
      expect(html).not.toContain('rel=');
      expect(html).not.toContain('<form');
      expect(html).not.toContain('<input');
      expect(html).not.toContain('<iframe');
      expect(html).not.toContain('http-equiv="refresh"');
      expect(html).not.toContain('evil.test');
    });

    it('acepta cuerpo vacío', () => {
      const html = wrapHtmlDocument(null, '');
      expect(html).toContain('<body></body>');
      expect(html).toContain('<title></title>');
    });
  });
});
