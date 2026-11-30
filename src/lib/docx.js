import JSZip from 'jszip';
import { decodeEntities, escapeHtml, stripHtml, textToHtml, wrapHtmlDocument } from './html';
import { resolvePath } from './paths';
import { imageMimeFor } from '../format';
import MangaTools, { localPath } from './mangaTools';

function getEntry(zip, path) {
  if (!path) return null;
  const clean = String(path).replace(/^\/+/, '');
  let entry = zip.file(clean);
  if (entry) return entry;
  const lower = clean.toLowerCase();
  const key = Object.keys(zip.files).find((name) => name.toLowerCase() === lower);
  return key ? zip.file(key) : null;
}

async function readText(zip, path) {
  const entry = getEntry(zip, path);
  return entry ? entry.async('string') : '';
}

function attr(tag, name) {
  const match = String(tag).match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  return match ? decodeEntities(match[2] != null ? match[2] : match[3]) : '';
}

function parseRels(xml) {
  const rels = {};
  const regex = /<Relationship\b[^>]*>/gi;
  let match;
  while ((match = regex.exec(xml)) !== null) {
    const tag = match[0];
    const id = attr(tag, 'Id');
    if (!id) continue;
    if (/external/i.test(attr(tag, 'TargetMode'))) continue;
    const target = attr(tag, 'Target');
    if (!target) continue;
    rels[id] = target.startsWith('/') ? target.replace(/^\/+/, '') : resolvePath('word', target);
  }
  return rels;
}

const TOKEN_RE =
  /<w:t\b[^>]*>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*\/?>|<w:br\b[^>]*\/?>|<a:blip\b[^>]*?r:(?:embed|link)="([^"]+)"[^>]*?\/?>|<v:imagedata\b[^>]*?r:id="([^"]+)"[^>]*?\/?>/gi;

export async function parseDocx(arrayBuffer, fallbackTitle = '', filePath = null) {
  if (MangaTools && typeof MangaTools.docxText === 'function' && filePath) {
    try {
      const nativeText = await MangaTools.docxText(localPath(filePath));
      if (nativeText && nativeText.trim()) {
        return {
          title: fallbackTitle,
          html: wrapHtmlDocument(textToHtml(nativeText), fallbackTitle),
          text: nativeText,
        };
      }
    } catch (error) {
      // Respaldo con JSZip.
    }
  }

  const zip = await JSZip.loadAsync(arrayBuffer);
  const documentXml = await readText(zip, 'word/document.xml');
  if (!documentXml) throw new Error('El DOCX no contiene word/document.xml.');

  const rels = parseRels(await readText(zip, 'word/_rels/document.xml.rels'));
  const core = await readText(zip, 'docProps/core.xml');
  const title =
    decodeEntities((core.match(/<dc:title\b[^>]*>([\s\S]*?)<\/dc:title>/i) || [])[1] || '').trim() ||
    fallbackTitle;

  const imageCache = {};
  const imageHtml = async (rid) => {
    if (!rid) return '';
    if (imageCache[rid] !== undefined) return imageCache[rid];
    const path = rels[rid];
    const entry = getEntry(zip, path);
    if (!entry) {
      imageCache[rid] = '';
      return '';
    }
    const base64 = await entry.async('base64');
    imageCache[rid] = `<img class="doc-image" src="data:${imageMimeFor(path)};base64,${base64}" alt="" />`;
    return imageCache[rid];
  };

  const htmlParts = [];
  const textParts = [];
  const paragraphRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/gi;
  let paragraph;
  while ((paragraph = paragraphRegex.exec(documentXml)) !== null) {
    const content = paragraph[1];
    const styleName = attr((content.match(/<w:pStyle\b[^>]*>/i) || [])[0] || '', 'w:val');
    const headingLevel = (styleName.match(/^(?:heading|t[ií]tulo)\s*([1-6])$/i) || [])[1];

    let html = '';
    let text = '';
    let match;
    TOKEN_RE.lastIndex = 0;
    while ((match = TOKEN_RE.exec(content)) !== null) {
      if (match[1] != null) {
        const value = decodeEntities(match[1]);
        text += value;
        html += escapeHtml(value);
      } else if (/^<w:tab/i.test(match[0])) {
        text += '\t';
        html += '&nbsp;&nbsp;&nbsp;&nbsp;';
      } else if (/^<w:br/i.test(match[0])) {
        text += '\n';
        html += '<br />';
      } else {
        const rid = match[2] || match[3];
        html += await imageHtml(rid);
        text += ' [imagen] ';
      }
    }

    const trimmedText = text.replace(/[ \t]+/g, ' ').trim();
    textParts.push(trimmedText);

    if (!html.trim()) {
      htmlParts.push('<p class="empty">&nbsp;</p>');
    } else if (headingLevel) {
      htmlParts.push(`<h${headingLevel}>${html}</h${headingLevel}>`);
    } else {
      htmlParts.push(`<p>${html}</p>`);
    }
  }

  if (!htmlParts.length) throw new Error('El DOCX está vacío o no se pudo interpretar.');

  const body = htmlParts.join('\n');
  return {
    title,
    html: wrapHtmlDocument(body, title),
    text: textParts.filter(Boolean).join('\n\n') || stripHtml(body),
  };
}
