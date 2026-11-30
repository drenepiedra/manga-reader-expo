import JSZip from 'jszip';
import { encodeUtf8 } from '../../src/lib/bytes';

// Firmas y archivos pequeños reales/suficientes para las utilidades de detección.
export const PNG_BYTES = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89,
]);

export const JPEG_BYTES = Uint8Array.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);

export const GIF_BYTES = Uint8Array.from([...encodeUtf8('GIF89a'), 0x01, 0x00]);

export const WEBP_BYTES = Uint8Array.from([
  ...encodeUtf8('RIFF'), 0x1a, 0x00, 0x00, 0x00, ...encodeUtf8('WEBPVP8 '),
]);

export const BMP_BYTES = Uint8Array.from([0x42, 0x4d, 0x00, 0x00, 0x00, 0x00]);

export const AVIF_BYTES = Uint8Array.from([
  0x00, 0x00, 0x00, 0x1c, ...encodeUtf8('ftypavif'), 0x00, 0x00, 0x00, 0x00,
]);

export const SVG_BYTES = encodeUtf8('<svg xmlns="http://www.w3.org/2000/svg"></svg>');

export const XML_SVG_BYTES = encodeUtf8(
  '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>'
);

export async function buildZip(entries) {
  const zip = new JSZip();
  for (const [name, value] of Object.entries(entries)) {
    zip.file(name, value, { binary: typeof value !== 'string' });
  }
  return zip.generateAsync({ type: 'uint8array' });
}

export const COMIC_INFO_XML = `<?xml version="1.0" encoding="utf-8"?>
<ComicInfo>
  <Series>One Piece</Series>
  <Title>Romance Dawn</Title>
  <Number>1.0</Number>
  <Volume>1</Volume>
  <Year>1997</Year>
  <Writer>Eiichiro Oda</Writer>
  <Genre>Action, Adventure</Genre>
  <Summary>Luffy &amp; friends set sail.</Summary>
  <PageCount>3</PageCount>
</ComicInfo>`;

export async function buildCbz({
  pages = 3,
  comicInfo = null,
  extra = {},
  pageNames = null,
} = {}) {
  const entries = {};
  const names =
    pageNames ||
    Array.from({ length: pages }, (_, i) => `page-${i + 1}.${i % 2 === 0 ? 'png' : 'jpg'}`);
  names.forEach((name, index) => {
    entries[name] = index % 2 === 0 ? PNG_BYTES : JPEG_BYTES;
  });
  if (comicInfo) entries['ComicInfo.xml'] = comicInfo;
  Object.assign(entries, extra);
  return buildZip(entries);
}

export async function buildEpub({
  title = 'Mi EPUB',
  creator = '',
  includeCover = true,
  includeChapter = true,
  chapterHtml = '<h1>Capítulo 1</h1><p>Hola <strong>mundo</strong>.</p>',
  extra = {},
} = {}) {
  const container = `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`;

  const metadata = [
    title ? `<dc:title>${title}</dc:title>` : '',
    creator ? `<dc:creator>${creator}</dc:creator>` : '',
  ].join('');

  const coverItem = includeCover
    ? '<item id="cover" href="images/cover.png" media-type="image/png" properties="cover-image"/>'
    : '';
  const chapterItem = includeChapter
    ? '<item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/>'
    : '';
  const spine = includeChapter ? '<spine><itemref idref="ch1"/></spine>' : '<spine></spine>';

  const opf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">${metadata}</metadata>
  <manifest>
    ${coverItem}
    ${chapterItem}
    <item id="style" href="style.css" media-type="text/css"/>
  </manifest>
  ${spine}
</package>`;

  const chapter = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>Cap</title><link rel="stylesheet" href="style.css"/></head>
<body>
  ${chapterHtml}
  <img src="images/cover.png" alt="cover" />
  <script>window.__evil = true;</script>
  <p onclick="alert(1)">Texto</p>
</body>
</html>`;

  const css = `body { background: url("images/cover.png"); color: #000; }`;

  const entries = {
    mimetype: 'application/epub+zip',
    'META-INF/container.xml': container,
    'OEBPS/content.opf': opf,
    'OEBPS/style.css': css,
    ...extra,
  };
  if (includeCover) entries['OEBPS/images/cover.png'] = PNG_BYTES;
  if (includeChapter) entries['OEBPS/ch1.xhtml'] = chapter;
  return buildZip(entries);
}

export async function buildDocx({
  title = 'Mi DOCX',
  paragraphs = ['<w:p><w:r><w:t>Hola mundo</w:t></w:r></w:p>'],
  withImage = false,
  documentXml = null,
} = {}) {
  const core = title
    ? `<?xml version="1.0"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${title}</dc:title></cp:coreProperties>`
    : '';

  const imageRel = withImage
    ? '<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/>'
    : '';
  const rels = `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${imageRel}</Relationships>`;

  const imageParagraph = withImage
    ? '<w:p><w:r><w:drawing><a:blip r:embed="rId9"/></w:drawing></w:r></w:p>'
    : '';

  const document =
    documentXml ||
    `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs.join(
      ''
    )}${imageParagraph}</w:body></w:document>`;

  const entries = {
    'word/document.xml': document,
    'word/_rels/document.xml.rels': rels,
    'docProps/core.xml': core,
  };
  if (withImage) entries['word/media/image1.png'] = PNG_BYTES;
  return buildZip(entries);
}

export const THEME = {
  bg: '#ffffff',
  surface: '#f2f2f7',
  text: '#000000',
  muted: '#5f5f66',
  line: '#e5e5ea',
  accent: '#000000',
  accentText: '#ffffff',
};

export function makeDoc(overrides = {}) {
  return {
    id: 'doc_1',
    format: 'cbz',
    title: 'One Piece v01',
    fileName: 'One Piece v01.cbz',
    files: [{ key: 'doc_1:0', name: 'One Piece v01.cbz', mime: '', size: 100 }],
    size: 100,
    addedAt: 1000,
    ...overrides,
  };
}
