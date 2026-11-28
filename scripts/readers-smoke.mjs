import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import JSZip from 'jszip';

const BRAVE = 'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe';
const PORT = 9899;
const APP = 'http://localhost:8081';
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function makePdf() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Contents 4 0 R /Resources << /Font << /F1 7 0 R >> >> >>',
    '<< /Length 42 >>\nstream\nBT /F1 24 Tf 40 300 Td (Pagina uno) Tj ET\nendstream',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Contents 6 0 R /Resources << /Font << /F1 7 0 R >> >> >>',
    '<< /Length 42 >>\nstream\nBT /F1 24 Tf 40 300 Td (Pagina dos) Tj ET\nendstream',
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

async function makeCbz() {
  const zip = new JSZip();
  for (let i = 1; i <= 4; i++) zip.file(`00${i}.png`, PNG, { binary: true });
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

const clickText = (text) => `(() => {
  const leaf = [...document.querySelectorAll('div,span')].find(
    (el) => el.children.length === 0 && el.textContent.trim() === ${JSON.stringify(text)}
  );
  if (!leaf) return false;
  let node = leaf;
  while (node && !node.hasAttribute('tabindex')) node = node.parentElement;
  (node || leaf).click();
  return true;
})()`;

const clickLabel = (label) => `(() => {
  const el = document.querySelector('[aria-label=${JSON.stringify(label)}]');
  if (!el) return false;
  el.click();
  return true;
})()`;

const stateExpression = `JSON.parse(localStorage.getItem('mangaReader:state:v2') || 'null')`;
const results = [];
const userDataDir = path.join(os.tmpdir(), `brave-readers-${Date.now()}`);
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

  const fixtures = [
    { name: 'Doc.pdf', mime: 'application/pdf', buffer: makePdf() },
    { name: 'Comic.cbz', mime: 'application/vnd.comicbook+zip', buffer: await makeCbz() },
    {
      name: 'Rar.cbr',
      mime: 'application/x-cbr',
      buffer: readFileSync('C:\\Users\\My Pc\\AppData\\Local\\Temp\\opencode\\rarcheck\\unrar-js\\package\\test\\test.rar'),
    },
  ];
  for (const fixture of fixtures) {
    await drop(cdp, fixture.name, fixture.mime, fixture.buffer);
    await waitFor(
      cdp,
      `(() => { const s = ${stateExpression}; return Boolean(s && s.docs.some((d) => d.fileName === ${JSON.stringify(fixture.name)})); })()`,
      `importar ${fixture.name}`
    );
  }
  results.push('OK   PDF, CBZ y CBR importados');

  assert.ok(await cdp.eval(clickText('Doc')));
  await waitFor(cdp, `document.body.innerText.includes('1 / 2')`, 'PDF página 1');
  await waitFor(cdp, `document.querySelectorAll('canvas').length >= 1`, 'PDF canvas');
  assert.ok(await cdp.eval(clickLabel('Página siguiente')));
  await waitFor(cdp, `document.body.innerText.includes('2 / 2')`, 'PDF página 2');
  const widthBefore = await cdp.eval(`document.querySelector('canvas')?.style.width`);
  assert.ok(await cdp.eval(clickLabel('Aumentar zoom')));
  await waitFor(cdp, `document.body.innerText.includes('125%')`, 'PDF zoom');
  const widthAfter = await cdp.eval(`document.querySelector('canvas')?.style.width`);
  assert.notEqual(widthBefore, widthAfter);
  results.push('OK   visor PDF, navegación y zoom');

  await cdp.send('Page.reload', { ignoreCache: false });
  await waitFor(cdp, `document.body.innerText.includes('Biblioteca')`, 'recarga');
  assert.ok(await cdp.eval(clickText('Comic')));
  await waitFor(cdp, `document.body.innerText.includes('1 / 4')`, 'CBZ');
  assert.ok(await cdp.eval(clickLabel('Cambiar modo de lectura')));
  await waitFor(cdp, `document.body.innerText.includes('1 / 4')`, 'modo páginas');
  assert.ok(await cdp.eval(clickLabel('Aumentar zoom')));
  assert.ok(await cdp.eval(clickLabel('Aumentar zoom')));
  await waitFor(cdp, `document.body.innerText.includes('200%')`, 'zoom CBZ');
  const zoomed = await cdp.eval(`(() => {
    const img = document.querySelector('img[src^="blob:"]');
    return img ? { width: img.getBoundingClientRect().width, viewport: innerWidth } : null;
  })()`);
  assert.ok(zoomed && zoomed.width > zoomed.viewport * 1.5, JSON.stringify(zoomed));
  assert.ok(await cdp.eval(clickLabel('Restablecer zoom')));
  await waitFor(cdp, `document.body.innerText.includes('100%')`, 'reset zoom');
  assert.ok(await cdp.eval(clickLabel('Página doble')));
  assert.ok(await cdp.eval(clickLabel('Página siguiente')));
  await waitFor(cdp, `document.body.innerText.includes('3 / 4')`, 'doble página');
  results.push('OK   lector CBZ, zoom y página doble');

  await cdp.send('Page.reload', { ignoreCache: false });
  await waitFor(cdp, `document.body.innerText.includes('Biblioteca')`, 'recarga');
  assert.ok(await cdp.eval(clickText('Rar')));
  await waitFor(cdp, `document.body.innerText.includes('1 / 1')`, 'CBR');
  assert.ok(await cdp.eval(`document.querySelectorAll('img[src^="blob:"]').length >= 1`));
  results.push('OK   CBR con motor RAR y página visible');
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

console.log('\n--- READERS ---');
for (const line of results) console.log(line);
if (process.exitCode) {
  if (cdp) console.log('\nLOGS:', cdp.logs.slice(-20).join('\n'));
  process.exit(1);
}
console.log('\nLectores correctos tras la actualización.');
