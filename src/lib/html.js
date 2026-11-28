const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  laquo: '«',
  raquo: '»',
  ldquo: '“',
  rdquo: '”',
  lsquo: '‘',
  rsquo: '’',
  oacute: 'ó',
  aacute: 'á',
  eacute: 'é',
  iacute: 'í',
  uacute: 'ú',
  ntilde: 'ñ',
  iexcl: '¡',
  iquest: '¿',
};

export function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function decodeEntities(value) {
  return String(value == null ? '' : value).replace(/&(#x?[0-9a-f]+|[a-z][a-z0-9]*);/gi, (match, entity) => {
    if (entity[0] === '#') {
      const isHex = entity[1] === 'x' || entity[1] === 'X';
      const code = parseInt(isHex ? entity.slice(2) : entity.slice(1), isHex ? 16 : 10);
      if (!Number.isFinite(code)) return match;
      try {
        return String.fromCodePoint(code);
      } catch (e) {
        return match;
      }
    }
    const named = NAMED_ENTITIES[entity.toLowerCase()];
    return named == null ? match : named;
  });
}

export function stripHtml(value) {
  const text = String(value == null ? '' : value)
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<head\b[\s\S]*?<\/head>/gi, ' ')
    .replace(/<\/(p|div|section|article|h[1-6]|li|tr|blockquote)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  return decodeEntities(text)
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function textToHtml(value) {
  const paragraphs = String(value == null ? '' : value)
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  if (!paragraphs.length) return '<p></p>';
  return paragraphs
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

const BASE_STYLES = `
  :root { color-scheme: light; }
  html, body { margin: 0; padding: 0; background: #ffffff; }
  body {
    color: #1c1c1e;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 17px;
    line-height: 1.6;
    padding: 20px 22px 48px;
    max-width: 900px;
    margin: 0 auto;
    word-wrap: break-word;
  }
  img, svg, video { max-width: 100% !important; height: auto !important; }
  image { max-width: 100%; }
  p { margin: 0 0 1em; }
  h1, h2, h3, h4, h5, h6 { line-height: 1.25; margin: 1.4em 0 0.6em; }
  h1 { font-size: 1.7em; } h2 { font-size: 1.4em; } h3 { font-size: 1.2em; }
  a { color: #0a58ca; }
  blockquote { margin: 0 0 1em 1em; padding-left: 1em; border-left: 3px solid #d0d0d5; color: #444; }
  pre { white-space: pre-wrap; font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 14px; }
  table { border-collapse: collapse; max-width: 100%; }
  td, th { border: 1px solid #ddd; padding: 4px 8px; }
  .epub-section { padding-bottom: 12px; }
  .epub-section + .epub-section { border-top: 1px solid #eee; padding-top: 24px; }
  .doc-image { display: block; margin: 12px auto; }
`;

export function wrapHtmlDocument(body, title = '') {
  const safeBody = String(body || '')
    // Enlaces externos: se conserva el texto, pero no la navegación.
    .replace(/\s(href|target|rel)\s*=\s*("[^"]*"|'[^']*')/gi, '')
    // Nada de formularios, marcos, objetos ni metas dentro del documento.
    .replace(/<(iframe|object|embed|form|input|button|textarea|select)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<(iframe|object|embed|form|input|button|textarea|select|meta|base|link)\b[^>]*\/?>/gi, '');

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; font-src data:; media-src data: blob:; script-src 'none'; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; manifest-src 'none'; worker-src 'none'" />
<title>${escapeHtml(title)}</title>
<style>${BASE_STYLES}</style>
</head>
<body>${safeBody}</body>
</html>`;
}
