import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import JSZip from 'jszip';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'store', 'review-samples');
fs.mkdirSync(outDir, { recursive: true });

function crc32(buffer) {
  let crc = ~0;
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i];
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (~crc) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const name = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, crc]);
}

const DIGITS = {
  1: ['010', '110', '010', '010', '010', '010', '111'],
  2: ['111', '001', '001', '111', '100', '100', '111'],
  3: ['111', '001', '001', '111', '001', '001', '111'],
};

function makePage(number, accent) {
  const width = 600;
  const height = 800;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  const bg = [244, 241, 234, 255];
  const ink = [28, 28, 30, 255];

  const fill = (x0, y0, x1, y1, color) => {
    for (let y = Math.max(0, y0); y < Math.min(height, y1); y++) {
      const row = y * (width * 4 + 1);
      for (let x = Math.max(0, x0); x < Math.min(width, x1); x++) {
        const index = row + 1 + x * 4;
        raw[index] = color[0];
        raw[index + 1] = color[1];
        raw[index + 2] = color[2];
        raw[index + 3] = 255;
      }
    }
  };

  const outline = (x0, y0, x1, y1, thickness = 4) => {
    fill(x0, y0, x1, y0 + thickness, ink);
    fill(x0, y1 - thickness, x1, y1, ink);
    fill(x0, y0, x0 + thickness, y1, ink);
    fill(x1 - thickness, y0, x1, y1, ink);
  };

  // Fondo.
  fill(0, 0, width, height, bg);

  // Paneles de ejemplo, distintos en cada página.
  if (number === 1) {
    outline(40, 40, 560, 330);
    outline(40, 360, 270, 600);
    outline(300, 360, 560, 600);
  } else if (number === 2) {
    outline(40, 40, 280, 400);
    outline(310, 40, 560, 400);
    outline(40, 430, 560, 640);
  } else {
    outline(40, 40, 560, 240);
    outline(40, 270, 560, 470);
    outline(40, 500, 560, 640);
  }

  // Franja de color para distinguir páginas.
  fill(40, 660, 200, 720, accent);

  // Número de página grande.
  const pattern = DIGITS[number] || DIGITS[1];
  const scale = 8;
  const digitWidth = 3 * scale;
  const startX = width / 2 - digitWidth / 2;
  const startY = 700;
  pattern.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      if (cell === '1') {
        fill(startX + x * scale, startY + y * scale, startX + (x + 1) * scale, startY + (y + 1) * scale, ink);
      }
    });
  });

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const pages = [
  makePage(1, [217, 58, 46, 255]),
  makePage(2, [46, 139, 87, 255]),
  makePage(3, [44, 90, 160, 255]),
];

function makePdf() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 7 0 R >> >> >>',
    '<< /Length 120 >>\nstream\nBT /F1 24 Tf 60 760 Td (Manga Reader - archivo de ejemplo) Tj ET\nBT /F1 14 Tf 60 720 Td (Documento original para probar la app.) Tj ET\nBT /F1 14 Tf 60 695 Td (Pagina 1 de 2. No contiene material de terceros.) Tj ET\nendstream',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 6 0 R /Resources << /Font << /F1 7 0 R >> >> >>',
    '<< /Length 110 >>\nstream\nBT /F1 24 Tf 60 760 Td (Pagina 2 de 2) Tj ET\nBT /F1 14 Tf 60 720 Td (Este PDF es tuyo para probar el visor.) Tj ET\nBT /F1 14 Tf 60 695 Td (Puedes navegar, hacer zoom y guardar progreso.) Tj ET\nendstream',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(body.length);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body, 'latin1');
}

async function makeEpub() {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip');
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`
  );
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0"?><package><metadata><dc:title>Archivo de ejemplo</dc:title></metadata><manifest><item id="cover" href="cover.png" media-type="image/png" properties="cover-image"/><item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>`
  );
  zip.file(
    'OEBPS/ch1.xhtml',
    `<?xml version="1.0"?><html><body><h1>Manga Reader</h1><p>Este es un EPUB de ejemplo creado para probar la aplicación.</p><p>No contiene material de terceros. Puedes usar los ajustes de tema y tamaño de texto, desplazarte y volver a abrirlo para comprobar que se guarda el progreso.</p><p>También puedes importar tus propios archivos.</p></body></html>`
  );
  zip.file('OEBPS/cover.png', pages[0], { binary: true });
  return zip.generateAsync({ type: 'nodebuffer' });
}

async function makeCbz() {
  const zip = new JSZip();
  pages.forEach((page, index) => zip.file(`page-${index + 1}.png`, page, { binary: true }));
  return zip.generateAsync({ type: 'nodebuffer' });
}

fs.writeFileSync(
  path.join(outDir, 'sample.txt'),
  [
    'Manga Reader - archivo de ejemplo',
    '',
    'Este TXT es original y sirve para probar la app.',
    'No contiene material de terceros.',
    '',
    'Puedes cambiar el tema de lectura, el tamaño de texto, desplazarte y cerrar; el progreso se guarda y se restaura al volver a abrir el archivo.',
    '',
    'Formatos compatibles: PDF, EPUB, DOCX, DOC, TXT, CBZ, CBR e imágenes.',
  ].join('\n'),
  'utf8'
);
fs.writeFileSync(path.join(outDir, 'sample.pdf'), makePdf());
fs.writeFileSync(path.join(outDir, 'sample.epub'), await makeEpub());
fs.writeFileSync(path.join(outDir, 'sample.cbz'), await makeCbz());

fs.writeFileSync(
  path.join(outDir, 'README.md'),
  `# Archivos de ejemplo para la revisión

Estos archivos son originales y no contienen material de terceros. **No se incluyen en la build de
la app**; sirven para adjuntarlos o enlazarlos en las notas de revisión y para preparar capturas.

- \`sample.txt\`: texto plano.
- \`sample.pdf\`: dos páginas con texto.
- \`sample.epub\`: portada y capítulo de texto.
- \`sample.cbz\`: tres páginas con paneles geométricos.

Para probarlos: abre la app, pulsa **Importar** y selecciona uno o varios.
`,
  'utf8'
);

console.log('Archivos de ejemplo creados en store/review-samples');
