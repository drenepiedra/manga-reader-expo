import { decodeTextSmart, decodeUtf16le, decodeWindows1252, toUint8 } from './bytes';
import { decodeEntities, stripHtml, textToHtml, wrapHtmlDocument } from './html';

const OLE_MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

function startsWith(bytes, prefix) {
  if (bytes.length < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) if (bytes[i] !== prefix[i]) return false;
  return true;
}

function detectUtf16Offset(bytes) {
  let start = 0;
  let end = bytes.length;
  while (start < end && bytes[start] === 0) start++;
  while (end > start && bytes[end - 1] === 0) end--;
  if (end - start < 8) return null;

  let evenZeros = 0;
  let oddZeros = 0;
  let evenCount = 0;
  let oddCount = 0;
  for (let i = start; i < end; i++) {
    const isZero = bytes[i] === 0;
    if (i % 2 === 0) {
      evenCount++;
      if (isZero) evenZeros++;
    } else {
      oddCount++;
      if (isZero) oddZeros++;
    }
  }

  const oddRatio = oddCount ? oddZeros / oddCount : 0;
  const evenRatio = evenCount ? evenZeros / evenCount : 0;
  // En UTF-16LE el texto ASCII ocupa las posiciones pares y los ceros las impares.
  if (oddRatio > 0.6 && oddRatio > evenRatio + 0.3) return 0;
  if (evenRatio > 0.6 && evenRatio > oddRatio + 0.3) return 1;
  return null;
}

function isPrintableChar(code) {
  if (code === 9 || code === 10 || code === 13) return true;
  if (code < 32 || code === 0x7f) return false;
  if (code >= 0x200b && code <= 0x200f) return false;
  if (code >= 0xfff0 && code <= 0xffff) return false;
  return true;
}

function cleanLines(raw) {
  const found = [];
  const normalized = String(raw).replace(
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,
    '\n'
  );
  for (const line of normalized.replace(/\r\n?/g, '\n').split('\n')) {
    const compact = line.replace(/[\t \u00a0]+/g, ' ').trim();
    if (compact.length < 2) continue;

    let printable = 0;
    let words = 0;
    let inWord = false;
    for (const ch of compact) {
      const code = ch.codePointAt(0);
      if (isPrintableChar(code)) printable++;
      const isWordChar = /[0-9A-Za-z\u00c0-\u024f\u0370-\u03ff\u0400-\u04ff\u3000-\u9fff]/.test(ch);
      if (isWordChar) {
        if (!inWord) words++;
        inWord = true;
      } else if (ch !== "'" && ch !== '’' && ch !== '-') {
        inWord = false;
      }
    }

    const ratio = printable / compact.length;
    if (ratio < 0.9 || words === 0) continue;
    if (found.length && found[found.length - 1] === compact) continue;
    found.push(compact);
  }
  return found;
}

function stripRtf(value) {
  return decodeEntities(
    String(value)
      .replace(/\\par[d]?/gi, '\n')
      .replace(/\{\\\*[\s\S]*?\}/g, '')
      .replace(/\\'([0-9a-f]{2})/gi, (match, hex) => String.fromCharCode(parseInt(hex, 16)))
      .replace(/\\[a-z]+-?\d*\s?/gi, '')
      .replace(/[{}]/g, '')
  );
}

function decodeDocBytes(bytes) {
  const offset = detectUtf16Offset(bytes);
  if (offset !== null) {
    return decodeUtf16le(bytes, offset);
  }
  return decodeWindows1252(bytes);
}

export function extractDocText(arrayBuffer, fallbackTitle = '') {
  const bytes = toUint8(arrayBuffer);

  // Algunos archivos .doc son en realidad RTF o HTML.
  const head = decodeWindows1252(bytes.subarray(0, 400))
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trimStart();
  if (head.startsWith('{\\rtf')) {
    const text = cleanLines(stripRtf(decodeDocBytes(bytes))).join('\n');
    return { text: text || stripRtf(decodeDocBytes(bytes)).trim(), title: fallbackTitle };
  }
  if (/^<(!doctype|html)/i.test(head)) {
    const text = stripHtml(decodeTextSmart(bytes));
    return { text, title: fallbackTitle };
  }

  // Word 97-2003 (OLE) y variantes: extraemos las secuencias de texto legibles.
  // Las versiones modernas de Word usan streams con una tabla de piezas; este
  // heurístico lee el texto visible en la gran mayoría de documentos.
  const text = cleanLines(decodeDocBytes(bytes)).join('\n');
  return { text, title: fallbackTitle };
}

export function parseDoc(arrayBuffer, fallbackTitle = '') {
  const { text, title } = extractDocText(arrayBuffer, fallbackTitle);
  const cleaned = (text || '').trim();
  if (!cleaned) {
    throw new Error(
      'No se pudo extraer texto de este DOC. Prueba a guardarlo como DOCX o PDF desde Word.'
    );
  }
  return {
    title,
    text: cleaned,
    html: wrapHtmlDocument(textToHtml(cleaned), title),
    isApproximate: true,
    isLegacyDoc: startsWith(toUint8(arrayBuffer), OLE_MAGIC),
  };
}
