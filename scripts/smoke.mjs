import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';

const BRAVE = 'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe';
const PORT = 9888;
const APP = 'http://localhost:8081';
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function makeEpub() {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip');
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`
  );
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0"?><package><metadata><dc:title>Prueba</dc:title></metadata><manifest><item id="cover" href="cover.png" media-type="image/png" properties="cover-image"/><item id="c1" href="ch1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>`
  );
  const paragraphs = Array.from(
    { length: 40 },
    (_, index) =>
      `<p>Párrafo ${index + 1}. Texto original para comprobar el desplazamiento y la restauración del progreso.</p>`
  ).join('');
  zip.file(
    'OEBPS/ch1.xhtml',
    `<?xml version="1.0"?><html><body><h1>Hola CSP</h1><p>Texto de prueba local.</p><img src="cover.png"/><img src="https://example.com/remota.png"/><a href="https://example.com">Enlace</a>${paragraphs}</body></html>`
  );
  zip.file('OEBPS/cover.png', PNG, { binary: true });
  return zip.generateAsync({ type: 'nodebuffer' });
}

async function makeCbz() {
  const zip = new JSZip();
  zip.file('1.png', PNG, { binary: true });
  zip.file('2.png', PNG, { binary: true });
  return zip.generateAsync({ type: 'nodebuffer' });
}

class Cdp {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 0;
    this.pending = new Map();
    this.logs = [];
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const entry = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? entry.reject(new Error(msg.error.message)) : entry.resolve(msg.result);
        return;
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        this.logs.push(
          `EXCEPTION: ${msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text}`
        );
      }
    });
  }
  ready() {
    return new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails) {
      throw new Error(
        r.exceptionDetails.exception?.description || r.exceptionDetails.text || 'Error'
      );
    }
    return r.result.value;
  }
}

async function waitFor(cdp, expression, label, timeout = 40000) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeout) {
    try {
      last = await cdp.eval(expression);
      if (last) return last;
    } catch (error) {
      last = error.message;
    }
    await sleep(350);
  }
  throw new Error(`Tiempo agotado: ${label} (${JSON.stringify(last)})`);
}

async function drop(cdp, name, mime, buffer) {
  const base64 = buffer.toString('base64');
  await cdp.eval(`(async () => {
    const b = atob(${JSON.stringify(base64)});
    const bytes = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) bytes[i] = b.charCodeAt(i);
    const file = new File([bytes], ${JSON.stringify(name)}, { type: ${JSON.stringify(mime)} });
    const dt = new DataTransfer();
    dt.items.add(file);
    const target = document.elementFromPoint(innerWidth/2, innerHeight/2) || document.body;
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    return true;
  })()`);
}

const clickText = (text, startsWith = false) => {
  const match = startsWith
    ? `el.textContent.trim().startsWith(${JSON.stringify(text)})`
    : `el.textContent.trim() === ${JSON.stringify(text)}`;
  return `(() => {
  const leaf = [...document.querySelectorAll('div,span')].find(
    (el) => el.children.length === 0 && ${match}
  );
  if (!leaf) return false;
  let node = leaf;
  while (node && !node.hasAttribute('tabindex')) node = node.parentElement;
  (node || leaf).click();
  return true;
})()`;
};

const clickLabel = (label) => `(() => {
  const el = document.querySelector('[aria-label=${JSON.stringify(label)}]');
  if (!el) return false;
  el.click();
  return true;
})()`;

const stateExpression = `JSON.parse(localStorage.getItem('mangaReader:state:v2') || 'null')`;

const results = [];
const userDataDir = path.join(os.tmpdir(), `brave-smoke-${Date.now()}`);
const brave = spawn(
  BRAVE,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1400,900',
    `--user-data-dir=${userDataDir}`,
    `--remote-debugging-port=${PORT}`,
    APP,
  ],
  { stdio: 'ignore' }
);

let cdp;
try {
  let target = null;
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((item) => item.type === 'page');
      if (target) break;
    } catch (error) {}
    await sleep(500);
  }
  if (!target) throw new Error('Brave no expuso DevTools');

  cdp = new Cdp(target.webSocketDebuggerUrl);
  await cdp.ready();
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await waitFor(cdp, `document.body.innerText.includes('Biblioteca')`, 'app', 40000);
  results.push('OK   app carga');

  await drop(cdp, 'Prueba.epub', 'application/epub+zip', await makeEpub());
  await waitFor(
    cdp,
    `(() => { const s = ${stateExpression}; return Boolean(s && s.docs.some((d) => d.fileName === 'Prueba.epub')); })()`,
    'importar EPUB'
  );
  results.push('OK   importar EPUB');

  await waitFor(cdp, `document.body.innerText.includes('Prueba')`, 'card EPUB');
  assert.ok(await cdp.eval(clickText('Prueba')), 'abrir EPUB');
  await waitFor(
    cdp,
    `(() => { const f = document.querySelector('iframe'); return Boolean(f && f.contentDocument && f.contentDocument.body && f.contentDocument.body.innerText.includes('Hola CSP')); })()`,
    'iframe EPUB'
  );
  const csp = await cdp.eval(`(() => {
    const doc = document.querySelector('iframe').contentDocument;
    const meta = doc.querySelector('meta[http-equiv="Content-Security-Policy"]');
    const local = [...doc.images].find((img) => img.src.startsWith('data:'));
    const remote = [...doc.images].find((img) => img.src.startsWith('https:'));
    const link = doc.querySelector('a');
    return {
      hasCsp: Boolean(meta),
      localLoaded: Boolean(local && local.naturalWidth > 0),
      remoteLoaded: Boolean(remote && remote.naturalWidth > 0),
      linkHref: link ? link.getAttribute('href') : 'no-link',
    };
  })()`);
  results.push(`INFO CSP=${csp.hasCsp} imagenLocal=${csp.localLoaded} imagenRemota=${csp.remoteLoaded} href=${csp.linkHref}`);
  assert.equal(csp.hasCsp, true);
  assert.equal(csp.localLoaded, true);
  assert.equal(csp.remoteLoaded, false);
  assert.equal(csp.linkHref, null);

  await cdp.send('Page.reload', { ignoreCache: false });
  await waitFor(cdp, `document.body.innerText.includes('Biblioteca')`, 'recarga');
  assert.ok(await cdp.eval(clickText('Ajustes')), 'Ajustes');
  await waitFor(cdp, `document.body.innerText.includes('Privacidad')`, 'ajustes');
  assert.ok(await cdp.eval(clickText('Privacidad')), 'abrir privacidad');
  await waitFor(
    cdp,
    `document.body.innerText.includes('Política de privacidad') && document.body.innerText.includes('No recopilamos')`,
    'pantalla legal'
  );
  results.push('OK   política de privacidad dentro de la app');

  await cdp.send('Page.reload', { ignoreCache: false });
  await waitFor(cdp, `document.body.innerText.includes('Biblioteca')`, 'recarga');
  await drop(cdp, 'Comic.cbz', 'application/vnd.comicbook+zip', await makeCbz());
  await waitFor(
    cdp,
    `(() => { const s = ${stateExpression}; return Boolean(s && s.docs.some((d) => d.fileName === 'Comic.cbz')); })()`,
    'importar CBZ'
  );
  assert.ok(await cdp.eval(clickText('Comic')), 'abrir CBZ');
  await waitFor(cdp, `document.body.innerText.includes('1 / 2')`, 'lector CBZ');
  await sleep(2000);

  const cache = await cdp.eval(`(async () => {
    const state = ${stateExpression};
    const doc = state.docs.find((d) => d.title === 'Comic');
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('manga-reader-files', 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const keys = await new Promise((resolve, reject) => {
      const tx = db.transaction('files', 'readonly');
      const req = tx.objectStore('files').getAllKeys();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return {
      pages: doc && doc.pages ? doc.pages.length : 0,
      pageKeys: keys.filter((key) => String(key).startsWith('cache:page:' + doc.id + ':')).length,
      coverKeys: keys.filter((key) => String(key) === 'cache:cover:' + doc.id).length,
    };
  })()`);
  results.push(`INFO páginas=${cache.pages} clavesPagina=${cache.pageKeys} clavesPortada=${cache.coverKeys}`);
  assert.equal(cache.pages, 2);
  assert.equal(cache.pageKeys, 2);
  assert.equal(cache.coverKeys, 1);
  results.push('OK   caché de páginas y portadas en zona cache');

  await cdp.send('Page.reload', { ignoreCache: false });
  await waitFor(cdp, `document.body.innerText.includes('Biblioteca')`, 'recarga');
  assert.ok(await cdp.eval(clickLabel('Opciones de biblioteca')));
  await waitFor(cdp, `document.body.innerText.includes('Seleccionar archivos')`, 'menú biblioteca');
  assert.ok(await cdp.eval(clickText('Ordenar')));
  await waitFor(cdp, `document.body.innerText.includes('Tamaño')`, 'hoja ordenar');
  assert.ok(await cdp.eval(clickText('Tamaño')));
  await sleep(400);
  results.push('OK   hojas modales y orden');

  assert.ok(await cdp.eval(clickLabel('Opciones de Comic')));
  await waitFor(cdp, `document.body.innerText.includes('Información')`, 'acciones archivo');
  assert.ok(await cdp.eval(clickText('Información')));
  await waitFor(
    cdp,
    `document.body.innerText.includes('Archivo') && document.body.innerText.includes('Formato')`,
    'ficha de información'
  );
  results.push('OK   ficha de información del archivo');

  await cdp.send('Page.reload', { ignoreCache: false });
  await waitFor(cdp, `document.body.innerText.includes('Biblioteca')`, 'recarga');
  assert.ok(await cdp.eval(clickText('Ajustes')));
  await waitFor(cdp, `document.body.innerText.includes('Tema de lectura')`, 'ajustes');
  assert.ok(await cdp.eval(clickText('Sepia')));
  assert.ok(await cdp.eval(clickText('A++')));
  assert.ok(await cdp.eval(clickText('Biblioteca')));
  await waitFor(cdp, `document.body.innerText.includes('Mi biblioteca')`, 'biblioteca');
  assert.ok(await cdp.eval(clickText('Prueba')));
  await waitFor(
    cdp,
    `(() => { const f = document.querySelector('iframe'); return Boolean(f && f.contentDocument && f.contentDocument.body); })()`,
    'iframe tema'
  );
  const styles = await cdp.eval(`(() => {
    const doc = document.querySelector('iframe').contentDocument;
    const cs = doc.defaultView.getComputedStyle(doc.body);
    return { background: cs.backgroundColor, fontSize: cs.fontSize };
  })()`);
  assert.equal(styles.background, 'rgb(244, 236, 216)');
  assert.ok(parseFloat(styles.fontSize) > 21);
  await cdp.eval(`(() => { const f = document.querySelector('iframe'); f.contentWindow.scrollTo(0, 900); return true; })()`);
  await sleep(2500);
  const progress = await cdp.eval(`(() => {
    const state = ${stateExpression};
    const doc = state && state.docs.find((d) => d.title === 'Prueba');
    return doc ? state.progress[doc.id]?.scroll : null;
  })()`);
  assert.ok(progress > 0.1, `scroll=${progress}`);
  await cdp.send('Page.reload', { ignoreCache: false });
  await waitFor(cdp, `document.body.innerText.includes('Biblioteca')`, 'recarga');
  assert.ok(await cdp.eval(clickText('Prueba')));
  await waitFor(
    cdp,
    `(() => { const f = document.querySelector('iframe'); return Boolean(f && f.contentWindow && f.contentWindow.scrollY > 100); })()`,
    'scroll restaurado',
    15000
  );
  results.push('OK   temas, tamaño de texto y progreso de scroll');
} catch (error) {
  results.push(`FAIL ${error.message}`);
  process.exitCode = 1;
} finally {
  if (cdp) cdp.ws.close();
  if (brave) brave.kill();
  await sleep(500);
  try {
    rmSync(userDataDir, { recursive: true, force: true });
  } catch (error) {}
}

console.log('\n--- SMOKE ---');
for (const line of results) console.log(line);
if (process.exitCode) {
  if (cdp) console.log('\nLOGS:', cdp.logs.slice(-20).join('\n'));
  process.exit(1);
}
console.log('\nSmoke test correcto.');
