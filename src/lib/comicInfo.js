import { decodeEntities } from './html';

function tagValue(xml, tag) {
  const match = String(xml).match(
    new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i')
  );
  if (!match) return '';
  const raw = match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  return decodeEntities(raw.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function toNumber(value) {
  if (value == null || value === '') return null;
  const parsed = parseFloat(String(value).replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseComicInfo(xml) {
  if (!xml) return null;
  const series = tagValue(xml, 'Series');
  const title = tagValue(xml, 'Title');
  const number = toNumber(tagValue(xml, 'Number'));
  const volume = toNumber(tagValue(xml, 'Volume'));
  const year = toNumber(tagValue(xml, 'Year'));
  const writer = tagValue(xml, 'Writer');
  const genre = tagValue(xml, 'Genre');
  const summary = tagValue(xml, 'Summary');
  const pageCount = toNumber(tagValue(xml, 'PageCount'));

  if (!series && !title && !writer && !summary) return null;

  return {
    series: series || '',
    title: title || '',
    number,
    volume,
    year: year ? Math.trunc(year) : null,
    writer,
    genre,
    summary,
    pageCount: pageCount ? Math.trunc(pageCount) : null,
  };
}

// Deduce serie y número a partir del nombre: "One Piece v01", "Berserk 03"...
export function inferSeries(name) {
  // Protegemos los puntos decimales ("v1.5") antes de convertir los puntos y
  // guiones bajos separadores en espacios.
  const original = String(name || '')
    .replace(/(\d)\.(\d)/g, '$1\u0000$2')
    .replace(/[_\.]+/g, ' ')
    .replace(/\u0000/g, '.')
    .replace(/\s+/g, ' ')
    .trim();
  if (!original) return null;

  const patterns = [
    /^(.*?)(?:\s*[-–—]\s*|\s+)(?:v|vol|volume|tomo|tom|ch|chapter|cap|capitulo|ep|episode)\s*\.?\s*(\d+(?:\.\d+)?)\b/i,
    /^(.*?)\s+(\d{1,4})$/,
  ];

  for (const pattern of patterns) {
    const match = original.match(pattern);
    if (match && match[1] && match[1].trim().length >= 2) {
      return { series: match[1].trim(), number: match[2], inferred: true };
    }
  }
  return null;
}

export function getSeriesInfo(doc) {
  if (doc && doc.comic && doc.comic.series) {
    return {
      series: doc.comic.series,
      number: doc.comic.number != null ? doc.comic.number : doc.comic.volume,
    };
  }
  return inferSeries(doc && doc.title);
}

export function seriesKey(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}
