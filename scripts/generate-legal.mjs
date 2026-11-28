import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const content = JSON.parse(
  fs.readFileSync(path.join(root, 'src', 'legalContent.json'), 'utf8')
);
const outDir = path.join(root, 'public', 'legal');
fs.mkdirSync(outDir, { recursive: true });

const escape = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const CSS = `
  :root { color-scheme: light dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    background: #f2f2f7;
    color: #1c1c1e;
    line-height: 1.6;
  }
  main { max-width: 780px; margin: 0 auto; padding: 32px 20px 72px; }
  header { max-width: 780px; margin: 0 auto; padding: 28px 20px 8px; }
  .brand { display: inline-flex; align-items: center; gap: 10px; color: inherit; text-decoration: none; font-weight: 800; letter-spacing: -0.02em; font-size: 20px; }
  .mark { width: 34px; height: 34px; border-radius: 9px; background: #111114; color: #fff; display: grid; place-items: center; font-size: 18px; }
  nav { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 18px; font-size: 14px; }
  nav a { color: #4b4b52; text-decoration: none; }
  nav a:hover { color: #000; text-decoration: underline; }
  .card { background: #fff; border: 1px solid #e5e5ea; border-radius: 18px; padding: 22px 22px; margin: 18px 0; }
  h1 { font-size: 30px; line-height: 1.15; letter-spacing: -0.03em; margin: 8px 0 6px; }
  h2 { font-size: 17px; margin: 24px 0 6px; }
  p { margin: 0 0 12px; }
  .meta { color: #6b6b70; font-size: 13px; margin: 0 0 10px; }
  .intro { font-size: 16px; }
  .notice { background: #fff8e6; border: 1px solid #f0dfa8; color: #5c4a00; border-radius: 14px; padding: 14px 16px; font-size: 14px; margin: 18px 0; }
  a { color: #0a58ca; }
  footer { max-width: 780px; margin: 0 auto; padding: 0 20px 40px; color: #6b6b70; font-size: 13px; }
  .grid { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
  .tile { display: block; text-decoration: none; color: inherit; }
  .tile h2 { margin-top: 0; }
  .tile p { color: #55555c; }
  @media (prefers-color-scheme: dark) {
    body { background: #000; color: #f2f2f7; }
    nav a { color: #a1a1a6; }
    nav a:hover { color: #fff; }
    .card { background: #1c1c1e; border-color: #2c2c2e; }
    .meta, footer, .tile p { color: #a0a0a8; }
    .notice { background: #2a2310; border-color: #574817; color: #ffe08a; }
    a { color: #8ab4f8; }
  }
`;

function layout(title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="robots" content="index,follow" />
<title>${escape(title)} · ${escape(content.appName)}</title>
<style>${CSS}</style>
</head>
<body>
<header>
  <a class="brand" href="./index.html"><span class="mark">M</span>${escape(content.appName)}</a>
  <nav>
    <a href="./privacy.html">Privacidad</a>
    <a href="./terms.html">Términos</a>
    <a href="./support.html">Soporte</a>
  </nav>
</header>
<main>
${bodyHtml}
</main>
<footer>
  <p>${escape(content.appName)} · ${escape(content.developer)} · ${escape(content.contactEmail)}</p>
  <p>Última actualización: ${escape(content.effectiveDate)}.</p>
</footer>
</body>
</html>
`;
}

function documentPage(document) {
  const sections = document.sections
    .map(
      (section) =>
        `  <h2>${escape(section.heading)}</h2>\n  <p>${escape(section.body)}</p>`
    )
    .join('\n');
  const body = `<article class="card">
  <h1>${escape(document.title)}</h1>
  <p class="meta">Entrada en vigor: ${escape(content.effectiveDate)} · ${escape(content.appName)}</p>
  <p class="intro">${escape(document.intro)}</p>
  <div class="notice">Esta misma información está disponible sin conexión dentro de la app, en Ajustes → Privacidad y términos.</div>
${sections}
  <h2>Contacto</h2>
  <p>Si tienes cualquier duda, escribe a <a href="mailto:${escape(content.contactEmail)}">${escape(content.contactEmail)}</a>.</p>
</article>`;
  return layout(`${document.title} · ${content.appName}`, body);
}

fs.writeFileSync(path.join(outDir, 'privacy.html'), documentPage(content.privacy));
fs.writeFileSync(path.join(outDir, 'terms.html'), documentPage(content.terms));
fs.writeFileSync(path.join(outDir, 'support.html'), documentPage(content.support));

const indexBody = `<article class="card">
  <h1>Información legal y soporte</h1>
  <p class="meta">${escape(content.appName)} · ${escape(content.developer)}</p>
  <p class="intro">Documentos públicos de la aplicación. También puedes consultarlos dentro de la app, en Ajustes → Privacidad y términos.</p>
  <div class="grid">
    <a class="tile" href="./privacy.html"><h2>Privacidad</h2><p>Qué datos se tratan y qué se guarda en el dispositivo.</p></a>
    <a class="tile" href="./terms.html"><h2>Términos de uso</h2><p>Condiciones de uso y responsabilidad sobre los archivos.</p></a>
    <a class="tile" href="./support.html"><h2>Soporte</h2><p>Importación, formatos, eliminación de datos y contacto.</p></a>
  </div>
</article>`;
fs.writeFileSync(path.join(outDir, 'index.html'), layout(`Legal y soporte · ${content.appName}`, indexBody));

console.log('Generadas páginas legales en public/legal');
