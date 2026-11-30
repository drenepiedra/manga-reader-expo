import {
  bytesToDataUrl,
  decodeTextSmart,
  decodeUtf16le,
  decodeUtf8,
  decodeWindows1252,
  encodeUtf8,
  fromBase64,
  toBase64,
  toUint8,
} from '../src/lib/bytes';

const bytesOf = (...values) => Uint8Array.from(values);

describe('lib/bytes', () => {
  describe('toUint8', () => {
    it('conserva Uint8Array y acepta ArrayBuffer, vistas y arrays', () => {
      const original = bytesOf(1, 2, 3);
      expect(toUint8(original)).toBe(original);

      expect(Array.from(toUint8(original.buffer))).toEqual([1, 2, 3]);

      const view = new DataView(original.buffer, 1, 2);
      expect(Array.from(toUint8(view))).toEqual([2, 3]);

      expect(Array.from(toUint8([9, 8]))).toEqual([9, 8]);
    });

    it('devuelve un array vacío para valores no binarios', () => {
      expect(toUint8(null).length).toBe(0);
      expect(toUint8('texto').length).toBe(0);
      expect(toUint8(undefined).length).toBe(0);
    });
  });

  describe('base64', () => {
    it('codifica sin depender de btoa', () => {
      expect(toBase64(bytesOf(...encodeUtf8('Man')))).toBe('TWFu');
      expect(toBase64(bytesOf(0))).toBe('AA==');
      expect(toBase64(bytesOf(0, 0))).toBe('AAA=');
      expect(toBase64(bytesOf(0, 0, 0))).toBe('AAAA');
      expect(toBase64(bytesOf())).toBe('');
    });

    it('hace ida y vuelta con todos los valores de byte', () => {
      const all = Uint8Array.from({ length: 256 }, (_, index) => index);
      expect(Array.from(fromBase64(toBase64(all)))).toEqual(Array.from(all));
    });

    it('ignora caracteres no base64', () => {
      expect(Array.from(fromBase64('T W\nF\tu=='))).toEqual(Array.from(encodeUtf8('Man')));
      expect(fromBase64('').length).toBe(0);
      expect(fromBase64(null).length).toBe(0);
    });

    it('construye data URLs', () => {
      expect(bytesToDataUrl(bytesOf(1, 2), 'image/png')).toBe('data:image/png;base64,AQI=');
      expect(bytesToDataUrl(bytesOf())).toBe('data:application/octet-stream;base64,');
    });
  });

  describe('decodificadores de texto', () => {
    it('decodeWindows1252 respeta los caracteres especiales', () => {
      expect(decodeWindows1252(bytesOf(0x80))).toBe('€');
      expect(decodeWindows1252(bytesOf(0x93, 0x61, 0x94))).toBe('“a”');
      expect(decodeWindows1252(bytesOf(0x48, 0x6f, 0x6c, 0x61))).toBe('Hola');
      expect(decodeWindows1252(bytesOf(0xe9))).toBe('é');
    });

    it('decodeUtf16le decode con y sin offset', () => {
      expect(decodeUtf16le(bytesOf(0x48, 0x00, 0x69, 0x00))).toBe('Hi');
      expect(decodeUtf16le(bytesOf(0xff, 0xfe, 0x48, 0x00, 0x69, 0x00), 2)).toBe('Hi');
      expect(decodeUtf16le(bytesOf(0x48))).toBe('');
    });

    it('decodeUtf8 quita BOM y decodifica multibyte', () => {
      const text = 'Hola ñ 👋';
      expect(decodeUtf8(encodeUtf8(text))).toBe(text);
      expect(decodeUtf8(bytesOf(0xef, 0xbb, 0xbf, ...encodeUtf8('ok')))).toBe('ok');
    });

    it('decodeUtf8 sustituye secuencias inválidas sin romper', () => {
      expect(decodeUtf8(bytesOf(0xff))).toBe('\uFFFD');
      expect(decodeUtf8(bytesOf(0xc3))).toBe('\uFFFD');
      expect(decodeUtf8(bytesOf(0xc3, 0x28))).toBe('\uFFFD(');
    });

    it('encodeUtf8 produce los bytes esperados', () => {
      expect(Array.from(encodeUtf8('A'))).toEqual([0x41]);
      expect(Array.from(encodeUtf8('ñ'))).toEqual([0xc3, 0xb1]);
      expect(Array.from(encodeUtf8('€'))).toEqual([0xe2, 0x82, 0xac]);
      expect(Array.from(encodeUtf8('😀'))).toEqual([0xf0, 0x9f, 0x98, 0x80]);
      expect(Array.from(encodeUtf8(null))).toEqual([]);
    });
  });

  describe('decodeTextSmart', () => {
    it('detecta UTF-16LE con BOM', () => {
      const bytes = bytesOf(0xff, 0xfe, 0x48, 0x00, 0x6f, 0x00, 0x6c, 0x00, 0x61, 0x00);
      expect(decodeTextSmart(bytes)).toBe('Hola');
    });

    it('detecta UTF-16BE con BOM', () => {
      const bytes = bytesOf(0xfe, 0xff, 0x00, 0x48, 0x00, 0x69);
      expect(decodeTextSmart(bytes)).toBe('Hi');
    });

    it('usa UTF-8 en el resto de casos', () => {
      expect(decodeTextSmart(encodeUtf8('Texto normal'))).toBe('Texto normal');
      expect(decodeTextSmart(bytesOf())).toBe('');
    });
  });
});
