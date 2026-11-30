const fs = require('node:fs');
const path = require('node:path');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const ROOT = path.resolve(__dirname, '..');

const PLATFORM_SUFFIXES = ['', '.native', '.web', '.ios', '.android'];
const EXTENSIONS = ['.js', '.jsx', '.mjs', '.json', '.ts', '.tsx', '.node'];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', '.expo', 'dist', 'builds', 'android', 'ios'].includes(entry.name)) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(js|mjs|cjs|jsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function resolveFile(base) {
  if (fs.existsSync(base) && fs.statSync(base).isFile()) return base;
  const candidates = [];
  for (const suffix of PLATFORM_SUFFIXES) {
    for (const ext of EXTENSIONS) candidates.push(`${base}${suffix}${ext}`);
  }
  for (const ext of EXTENSIONS) {
    for (const suffix of PLATFORM_SUFFIXES) {
      candidates.push(path.join(base, `index${suffix}${ext}`));
    }
  }
  return candidates.find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
}

function packageName(specifier) {
  const parts = specifier.split('/');
  return specifier.startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
}

function isRelative(specifier) {
  return specifier.startsWith('.') || specifier.startsWith('/');
}

function parseFile(file) {
  const code = fs.readFileSync(file, 'utf8');
  return parser.parse(code, {
    sourceType: 'module',
    allowReturnOutsideFunction: true,
    plugins: ['jsx', 'importMeta', 'topLevelAwait', 'classProperties'],
  });
}

const sourceFiles = walk(ROOT).filter(
  (file) =>
    !file.includes(`${path.sep}__tests__${path.sep}`) ||
    file.endsWith('.test.js')
).concat([
  path.join(ROOT, 'babel.config.js'),
  path.join(ROOT, 'jest.config.js'),
  path.join(ROOT, 'jest.setup.js'),
]);

describe('integridad del proyecto', () => {
  const parsed = new Map();

  beforeAll(() => {
    for (const file of sourceFiles) {
      if (!fs.existsSync(file)) continue;
      parsed.set(file, parseFile(file));
    }
  });

  it('todos los archivos JavaScript se pueden compilar', () => {
    expect(parsed.size).toBeGreaterThan(30);
    expect(sourceFiles.some((file) => file.endsWith('App.js'))).toBe(true);
    expect(sourceFiles.some((file) => file.endsWith('.native.js'))).toBe(true);
    expect(sourceFiles.some((file) => file.endsWith('.web.js'))).toBe(true);
  });

  it('todas las importaciones relativas apuntan a archivos existentes', () => {
    const missing = [];

    for (const [file, ast] of parsed) {
      const dir = path.dirname(file);
      const check = (specifier) => {
        if (!specifier || !isRelative(specifier)) return;
        if (specifier.endsWith('.png') || specifier.endsWith('.jpg')) return;
        const target = resolveFile(path.resolve(dir, specifier));
        if (!target) missing.push(`${path.relative(ROOT, file)} -> ${specifier}`);
      };

      traverse(ast, {
        ImportDeclaration(nodePath) {
          check(nodePath.node.source.value);
        },
        ExportNamedDeclaration(nodePath) {
          if (nodePath.node.source) check(nodePath.node.source.value);
        },
        ExportAllDeclaration(nodePath) {
          check(nodePath.node.source.value);
        },
        CallExpression(nodePath) {
          const { callee, arguments: args } = nodePath.node;
          if (
            callee.type === 'Identifier' &&
            callee.name === 'require' &&
            args[0] &&
            args[0].type === 'StringLiteral'
          ) {
            check(args[0].value);
          }
        },
      });
    }

    expect(missing).toEqual([]);
  });

  it('los módulos propios se resuelven con las extensiones de cada plataforma', () => {
    for (const file of [
      'src/fileStore',
      'src/localFiles',
      'src/confirm',
      'src/pwa',
      'src/lib/cbr',
      'src/lib/thumb',
      'src/lib/pageUri',
      'src/lib/mangaTools',
      'src/readers/PdfView',
      'src/readers/HtmlView',
      'src/readers/ZoomablePage',
      'src/components/DropZone',
      'src/components/RarEngineBridge',
    ]) {
      const resolved = resolveFile(path.join(ROOT, file));
      expect(resolved).toBeTruthy();
      if (file !== 'src/lib/mangaTools') {
        expect(/\.(native|web|ios|android)\.js$/.test(resolved) || resolved.endsWith('.js')).toBe(
          true
        );
      }
    }
  });

  it('las dependencias importadas desde App/src están declaradas en package.json', () => {
    const pkg = require('../package.json');
    const declared = new Set([
      ...Object.keys(pkg.dependencies || {}),
      ...Object.keys(pkg.devDependencies || {}),
      // Lo aporta `expo`; los módulos nativos lo importan sin declararlo.
      'expo-modules-core',
    ]);
    const builtins = new Set(require('node:module').builtinModules);
    const missing = new Set();

    for (const [file, ast] of parsed) {
      const relative = path.relative(ROOT, file).replace(/\\/g, '/');
      if (!(relative === 'App.js' || relative.startsWith('src/'))) continue;

      traverse(ast, {
        ImportDeclaration(nodePath) {
          const specifier = nodePath.node.source.value;
          if (isRelative(specifier) || builtins.has(specifier)) return;
          if (specifier.startsWith('node:')) return;
          const name = packageName(specifier);
          if (!declared.has(name)) missing.add(`${relative}: ${name}`);
        },
        CallExpression(nodePath) {
          const { callee, arguments: args } = nodePath.node;
          if (
            callee.type !== 'Identifier' ||
            callee.name !== 'require' ||
            !args[0] ||
            args[0].type !== 'StringLiteral'
          ) {
            return;
          }
          const specifier = args[0].value;
          if (isRelative(specifier) || builtins.has(specifier)) return;
          const name = packageName(specifier);
          if (!declared.has(name)) missing.add(`${relative}: ${name}`);
        },
      });
    }

    expect([...missing]).toEqual([]);
  });

  it('cada archivo .native.js tiene su pareja .web.js (y viceversa)', () => {
    // Estos módulos solo existen en móvil: el motor RAR embebido y su puente
    // WebView no se usan en la versión web (que usa cbr.web.js).
    const nativeOnly = new Set([
      'src/lib/rarBridge.native.js',
      'src/lib/rarEngineHtml.native.js',
      'src/lib/unrarEngine.native.js',
    ]);
    const pairs = [];
    for (const file of sourceFiles) {
      const relative = path.relative(ROOT, file).replace(/\\/g, '/');
      if (nativeOnly.has(relative)) continue;
      if (file.endsWith('.native.js')) {
        const web = file.replace(/\.native\.js$/, '.web.js');
        pairs.push([relative, fs.existsSync(web)]);
      } else if (file.endsWith('.web.js')) {
        const native = file.replace(/\.web\.js$/, '.native.js');
        pairs.push([relative, fs.existsSync(native)]);
      }
    }
    expect(pairs.filter(([, exists]) => !exists)).toEqual([]);
  });
});
