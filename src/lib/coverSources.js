import JSZip from 'jszip';
import { detectImageMime } from './archive';
import { decodeEntities } from './html';
import { dirname, naturalCompare, resolvePath } from './paths';
import { imageMimeFor, isImageName } from '../format';

function getEntry(zip, path) {
  if (!path) return null;
  const clean = String(path).replace(/^\/+/, '');
  const direct = zip.file(clean);
  if (direct) return direct;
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

async function imageFromEntry(zip, path) {
  const entry = getEntry(zip, path);
  if (!entry) return null;
  const bytes = await entry.async('uint8array');
  const mime = imageMimeFor(path) || detectImageMime(bytes);
  if (!mime) return null;
  return { name: path, bytes, mime };
}

function imageEntries(zip) {
  return Object.values(zip.files)
    .filter((entry) => !entry.dir && !/(^|\/)__MACOSX\//i.test(entry.name) && !/(^|\/)\._/.test(entry.name))
    .sort((a, b) => naturalCompare(a.name, b.name));
}

export async function coverFromZip(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const entries = imageEntries(zip);

  // Preferimos archivos llamados "cover"/"portada" y luego el primero.
  const preferred =
    entries.find((entry) => /(^|[/_.-])(cover|portada|front)([/_.-]|$)/i.test(entry.name)) ||
    entries.find((entry) => isImageName(entry.name));

  if (preferred) {
    const image = await imageFromEntry(zip, preferred.name);
    if (image) return image;
  }

  for (const entry of entries.slice(0, 10)) {
    if (!isImageName(entry.name)) continue;
    const image = await imageFromEntry(zip, entry.name);
    if (image) return image;
  }
  return null;
}

export async function coverFromEpub(buffer) {
  const zip = await JSZip.loadAsync(buffer);

  const container = await readText(zip, 'META-INF/container.xml');
  const rootfileTag = (container.match(/<rootfile\b[^>]*>/i) || [])[0] || '';
  const opfPath =
    attr(rootfileTag, 'full-path') ||
    Object.keys(zip.files).find((name) => /\.opf$/i.test(name)) ||
    '';
  if (!opfPath) return coverFromZip(buffer);

  const opf = await readText(zip, opfPath);
  const opfDir = dirname(opfPath);

  const items = [];
  const itemRegex = /<item\b[^>]*>/gi;
  let itemMatch;
  while ((itemMatch = itemRegex.exec(opf)) !== null) {
    const tag = itemMatch[0];
    const id = attr(tag, 'id');
    if (!id) continue;
    items.push({
      id,
      href: attr(tag, 'href'),
      mediaType: attr(tag, 'media-type'),
      properties: attr(tag, 'properties'),
      path: resolvePath(opfDir, attr(tag, 'href')),
    });
  }

  const metaTag = (opf.match(/<meta\b[^>]*name\s*=\s*["']cover["'][^>]*>/i) || [])[0] || '';
  const metaCoverId = attr(metaTag, 'content');

  const candidate =
    items.find((item) => /cover-image/i.test(item.properties) && item.path) ||
    (metaCoverId && items.find((item) => item.id === metaCoverId)) ||
    items.find((item) => /image/i.test(item.mediaType) && /cover|portada/i.test(item.href)) ||
    items.find((item) => /^image\//i.test(item.mediaType));

  if (candidate && candidate.path) {
    const image = await imageFromEntry(zip, candidate.path);
    if (image) return image;
  }

  return coverFromZip(buffer);
}

function parseRels(xml) {
  const rels = {};
  const regex = /<Relationship\b[^>]*>/gi;
  let match;
  while ((match = regex.exec(xml)) !== null) {
    const tag = match[0];
    const id = attr(tag, 'Id');
    if (!id || /external/i.test(attr(tag, 'TargetMode'))) continue;
    const target = attr(tag, 'Target');
    if (!target) continue;
    rels[id] = target.startsWith('/') ? target.replace(/^\/+/, '') : resolvePath('word', target);
  }
  return rels;
}

export async function coverFromDocx(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const rels = parseRels(await readText(zip, 'word/_rels/document.xml.rels'));
  const documentXml = await readText(zip, 'word/document.xml');

  const blip = documentXml.match(/<a:blip\b[^>]*r:(?:embed|link)\s*=\s*"([^"]+)"/i);
  if (blip && rels[blip[1]]) {
    const image = await imageFromEntry(zip, rels[blip[1]]);
    if (image) return image;
  }

  const media = imageEntries(zip).filter((entry) => /^word\/media\//i.test(entry.name));
  for (const entry of media) {
    const image = await imageFromEntry(zip, entry.name);
    if (image) return image;
  }
  return null;
}
