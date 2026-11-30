#!/usr/bin/env node
/**
 * Comprobación previa a compilar.
 *
 * Uso:
 *   npm run verify        → comprueba Node + ejecuta todos los tests
 *   npm run verify:web    → además genera una build web de prueba (Metro)
 *
 * Si algo falla, el comando termina con código distinto de 0 y `npm run
 * android`/`npm run ios` se detienen antes de lanzar Gradle/Xcode.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const MIN_NODE = [22, 13, 0];
const requestedPlatforms = [
  ['web', process.argv.includes('--web')],
  ['android', process.argv.includes('--android')],
  ['ios', process.argv.includes('--ios')],
]
  .filter(([, enabled]) => enabled)
  .map(([platform]) => platform);

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

function ok(message) {
  console.log(`✔ ${message}`);
}

function assertFile(relative, minSize = 1) {
  const file = path.join(ROOT, relative);
  if (!fs.existsSync(file)) fail(`Falta el archivo obligatorio: ${relative}`);
  if (fs.statSync(file).size < minSize) fail(`El archivo ${relative} está vacío o incompleto.`);
}

console.log('\nManga Reader · verificación previa a la compilación\n');

// 1. Node compatible con Expo SDK 58.
const current = process.versions.node.split('.').map(Number);
const tooOld =
  current[0] < MIN_NODE[0] ||
  (current[0] === MIN_NODE[0] && current[1] < MIN_NODE[1]) ||
  (current[0] === MIN_NODE[0] && current[1] === MIN_NODE[1] && current[2] < MIN_NODE[2]);
if (tooOld) {
  fail(
    `Node ${process.versions.node} es demasiado antiguo. Expo SDK 58 necesita Node >= ${MIN_NODE.join(
      '.'
    )}. Usa Node 24 LTS.`
  );
}
ok(`Node ${process.versions.node}`);

// 2. Archivos imprescindibles para arrancar y compilar.
for (const file of [
  'App.js',
  'app.json',
  'eas.json',
  'babel.config.js',
  'jest.config.js',
  'jest.setup.js',
  'node_modules/expo/AppEntry.js',
  'node_modules/babel-preset-expo/package.json',
  'node_modules/jest/bin/jest.js',
  'public/manifest.webmanifest',
  'public/sw.js',
  'public/unrar/unrar.js',
  'public/unrar/unrar.wasm',
  'public/pdf/pdf.min.js',
  'public/pdf/pdf.worker.min.js',
  'src/lib/unrarEngine.native.js',
]) {
  assertFile(file);
}
ok('archivos y motores necesarios presentes');

// 3. Configuración JSON válida.
for (const file of ['app.json', 'eas.json', 'package.json', 'public/manifest.webmanifest']) {
  try {
    JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  } catch (error) {
    fail(`${file} no es un JSON válido: ${error.message}`);
  }
}
ok('configuración JSON válida');

// 4. Ejecutar la batería completa de tests (móvil/native y web).
const jestBin = path.join(ROOT, 'node_modules', 'jest', 'bin', 'jest.js');

function runTests(config, label) {
  console.log(`\nEjecutando tests ${label}…\n`);
  const result = spawnSync(process.execPath, [jestBin, '--config', config, '--runInBand'], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    fail(`Los tests de ${label} han fallado. Corrige los errores antes de compilar.`);
  }
  ok(`tests ${label} correctos`);
}

runTests('jest.config.js', 'native');
runTests('jest.web.config.js', 'web');

// 5. Opcional: empaquetar con Metro para detectar errores de imports/Babel.
// No compila Gradle ni Xcode: solo genera el bundle de JavaScript.
for (const platform of requestedPlatforms) {
  console.log(`\nGenerando bundle de prueba (${platform})…\n`);
  const outDir = path.join(ROOT, `.expo-verify-${platform}`);
  fs.rmSync(outDir, { recursive: true, force: true });

  const expoBin = path.join(ROOT, 'node_modules', 'expo', 'bin', 'cli');
  if (!fs.existsSync(expoBin)) fail('No se encuentra el CLI de Expo (node_modules/expo/bin/cli).');

  const expo = spawnSync(
    process.execPath,
    [expoBin, 'export', '--platform', platform, '--output-dir', outDir],
    { cwd: ROOT, stdio: 'inherit' }
  );

  if (expo.status !== 0) {
    fs.rmSync(outDir, { recursive: true, force: true });
    fail(`El bundle de ${platform} ha fallado (Metro/Babel/imports).`);
  }
  fs.rmSync(outDir, { recursive: true, force: true });
  ok(`bundle ${platform} generado correctamente`);
}

console.log('\n✅ Verificación completada. Puedes compilar con tranquilidad.\n');
