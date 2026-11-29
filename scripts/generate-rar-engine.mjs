import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const js = fs.readFileSync(path.join(root, 'public', 'unrar', 'unrar.js'), 'utf8');
const wasm = fs.readFileSync(path.join(root, 'public', 'unrar', 'unrar.wasm')).toString('base64');

const output = `// Generado por scripts/generate-rar-engine.mjs. No editar a mano.
// Motor UnRAR WebAssembly para extraer CBR en la app nativa (WebView).
export const UNRAR_JS = ${JSON.stringify(js)};
export const UNRAR_WASM_BASE64 = ${JSON.stringify(wasm)};
`;

fs.writeFileSync(path.join(root, 'src', 'lib', 'unrarEngine.native.js'), output, 'utf8');
console.log(`Generado src/lib/unrarEngine.native.js (${Math.round(output.length / 1024)} KB)`);
