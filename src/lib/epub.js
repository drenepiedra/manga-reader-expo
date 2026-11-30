import JSZip from 'jszip';
import { decodeEntities, stripHtml, wrapHtmlDocument } from './html';
import { dirname, resolvePath } from './paths';
import { imageMimeFor } from '../format';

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
  if (!entry) return '';
  return entry.async('string');
}

async function readBase64(zip, path) {
  const entry = getEntry(zip, path);
  if (!entry) return null;
  return entry.async('base64');
}

function attr(tag, name) {
  const match = String(tag).match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  return match ? decodeEntities(match[2] != null ? match[2] : match[3]) : '';
}

async function inlineCss(zip, css, cssPath) {
  const regex = /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi;
  let output = '';
  let last = 0;
  let match;
  while ((match = regex.exec(css)) !== null) {
    output += css.slice(last, match.index);
    const ref = match[2];
    if (/^(data:|https?:|#|\/\/)/i.test(ref)) {
      output += match[0];
    } else {
      const path = resolvePath(dirname(cssPath), ref);
      const base64 = await readBase64(zip, path);
      if (base64) {
        output += `url(data:${imageMimeFor(path)};base64,${base64})`;
      } else {
        output += match[0];
      }
    }
    last = match.index + match[0].length;
  }
  output += css.slice(last);
  return output;
}

async function inlineImages(zip, html, basePath) {
  const tags = [];
  let marked = String(html).replace(/<(?:img|image)\b[^>]*>/gi, (tag) => {
    tags.push(tag);
    return `@@EPUB_IMG_${tags.length - 1}@@`;
  });

  for (let i = 0; i < tags.length; i++) {
    let tag = tags[i];
    const attrName = /\sxlink:href\s*=/i.test(tag)
      ? 'xlink:href'
      : /\shref\s*=/i.test(tag) && !/\ssrc\s*=/i.test(tag)
      ? 'href'
      : 'src';
    const ref = attr(tag, attrName);
    if (!ref || /^(data:|https?:|\/\/|#)/i.test(ref)) continue;
    const path = resolvePath(basePath, ref);
    const base64 = await readBase64(zip, path);
    if (!base64) continue;
    const dataUrl = `data:${imageMimeFor(path)};base64,${base64}`;
    tag = tag.replace(
      new RegExp(`${attrName}\\s*=\\s*("[^"]*"|'[^']*')`, 'i'),
      `${attrName}="${dataUrl}"`
    );
    tags[i] = tag;
  }

  marked = marked.replace(/@@EPUB_IMG_(\d+)@@/g, (match, index) => tags[Number(index)] || '');
  return marked;
}

async function inlineStylesheets(zip, html, basePath) {
  const links = [];
  let marked = String(html).replace(/<link\b[^>]*>/gi, (tag) => {
    if (!/stylesheet/i.test(attr(tag, 'rel'))) return '';
    links.push(tag);
    return `@@EPUB_CSS_${links.length - 1}@@`;
  });

  for (let i = 0; i < links.length; i++) {
    const href = attr(links[i], 'href');
    const path = resolvePath(basePath, href);
    const css = await readText(zip, path);
    links[i] = css ? `<style>${await inlineCss(zip, css, path)}</style>` : '';
  }

  marked = marked.replace(/@@EPUB_CSS_(\d+)@@/g, (match, index) => links[Number(index)] || '');
  return marked;
}

function sanitize(html) {
  return String(html)
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<script\b[^>]*\/>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, '');
}

export async function parseEpub(arrayBuffer) {
  const zip = await JSZip.loadAsync(arrayBuffer);

  const container = await readText(zip, 'META-INF/container.xml');
  const rootfileTag = (container.match(/<rootfile\b[^>]*>/i) || [])[0] || '';
  const opfPath = attr(rootfileTag, 'full-path') || Object.keys(zip.files).find((n) => /\.opf$/i.test(n)) || '';
  if (!opfPath) throw new Error('El EPUB no contiene un archivo OPF válido.');

  const opf = await readText(zip, opfPath);
  if (!opf) throw new Error('No se pudo leer el contenido del EPUB.');
  const opfDir = dirname(opfPath);

  const manifest = {};
  const itemRegex = /<item\b[^>]*>/gi;
  let itemMatch;
  while ((itemMatch = itemRegex.exec(opf)) !== null) {
    const tag = itemMatch[0];
    const id = attr(tag, 'id');
    if (!id) continue;
    manifest[id] = {
      href: attr(tag, 'href'),
      mediaType: attr(tag, 'media-type'),
      path: resolvePath(opfDir, attr(tag, 'href')),
    };
  }

  const spine = [];
  const itemrefRegex = /<itemref\b[^>]*>/gi;
  let refMatch;
  while ((refMatch = itemrefRegex.exec(opf)) !== null) {
    const idref = attr(refMatch[0], 'idref');
    if (manifest[idref]) spine.push(manifest[idref]);
  }

  // Si no hay spine, usamos todos los XHTML/HTML del manifiesto.
  const ordered = spine.length
    ? spine
    : Object.values(manifest).filter((item) => /xhtml|html/i.test(item.mediaType || '') || /\.x?html?$/i.test(item.path));

  if (!ordered.length) throw new Error('El EPUB no contiene capítulos legibles.');

  const sections = [];
  for (const item of ordered) {
    if (!item.path) continue;
    if (/image\//i.test(item.mediaType || '')) {
      const base64 = await readBase64(zip, item.path);
      if (base64) {
        sections.push(
          `<div class="epub-section"><img src="data:${imageMimeFor(item.path)};base64,${base64}" alt="" /></div>`
        );
      }
      continue;
    }

    const raw = await readText(zip, item.path);
    if (!raw) continue;

    const baseDir = dirname(item.path);
    const bodyMatch = raw.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
    const headMatch = raw.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
    let content = bodyMatch ? bodyMatch[1] : raw;

    // Las hojas de estilo suelen estar enlazadas desde <head>; como solo
    // conservamos el cuerpo, las incrustamos antes de procesar el contenido.
    const headLinks = headMatch ? headMatch[1].match(/<link\b[^>]*>/gi) || [] : [];
    const headStyles = await inlineStylesheets(zip, headLinks.join('\n'), baseDir);

    content = content
      .replace(/<\?xml[\s\S]*?\?>/gi, '')
      .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
      .replace(/<head\b[\s\S]*?<\/head>/gi, '');

    content = await inlineStylesheets(zip, content, baseDir);
    content = `${headStyles}\n${content}`;
    content = await inlineImages(zip, content, baseDir);
    content = sanitize(content);
    sections.push(`<div class="epub-section">${content}</div>`);
  }

  const title =
    decodeEntities((opf.match(/<dc:title\b[^>]*>([\s\S]*?)<\/dc:title>/i) || [])[1] || '').trim() ||
    decodeEntities((opf.match(/<dc:creator\b[^>]*>([\s\S]*?)<\/dc:creator>/i) || [])[1] || '').trim();

  const body = sections.join('\n');
  return {
    title,
    html: wrapHtmlDocument(body, title),
    text: stripHtml(body) || '(Sin texto)',
    pages: ordered.length,
  };
}
