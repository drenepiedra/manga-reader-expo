const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const appJson = require('../app.json');
const easJson = require('../eas.json');
const pkg = require('../package.json');
const legal = require('../src/legalContent.json');

const exists = (relative) => fs.existsSync(path.join(ROOT, relative));
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');

describe('configuración del proyecto', () => {
  describe('app.json', () => {
    const expo = appJson.expo;

    it('tiene identidad y versión válidas', () => {
      expect(expo.name).toBe('Manga Reader');
      expect(expo.slug).toBe('manga-reader');
      expect(expo.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(expo.scheme).toBe('mangareader');
      expect(expo.orientation).toBe('portrait');
    });

    it('declara las plataformas soportadas', () => {
      expect(expo.platforms).toEqual(['ios', 'android', 'web']);
    });

    it('mantiene el bundle id y el package de las tiendas', () => {
      expect(expo.ios.bundleIdentifier).toBe('com.drenepiedra.mangareader');
      expect(expo.android.package).toBe('com.drenepiedra.mangareader');
      expect(expo.ios.buildNumber).toBe('1');
      expect(expo.android.versionCode).toBe(1);
    });

    it('bloquea permisos de almacenamiento amplios en Android', () => {
      const blocked = expo.android.blockedPermissions;
      expect(blocked).toEqual(
        expect.arrayContaining([
          'android.permission.READ_EXTERNAL_STORAGE',
          'android.permission.WRITE_EXTERNAL_STORAGE',
          'android.permission.READ_MEDIA_IMAGES',
          'android.permission.MANAGE_EXTERNAL_STORAGE',
        ])
      );
    });

    it('declara privacidad sin datos recogidos ni tracking en iOS', () => {
      const manifests = expo.ios.privacyManifests;
      expect(manifests.NSPrivacyCollectedDataTypes).toEqual([]);
      expect(manifests.NSPrivacyTracking).toBe(false);
      expect(manifests.NSPrivacyTrackingDomains).toEqual([]);
      expect(expo.ios.infoPlist.ITSAppUsesNonExemptEncryption).toBe(false);
    });

    it('todos los iconos y el favicon existen', () => {
      expect(exists(expo.icon)).toBe(true);
      expect(exists(expo.web.favicon)).toBe(true);
      expect(exists(expo.android.adaptiveIcon.foregroundImage)).toBe(true);
    });

    it('los plugins existen y exportan una función', () => {
      for (const plugin of expo.plugins) {
        if (typeof plugin !== 'string' || !plugin.startsWith('.')) continue;
        const file = `${plugin}.js`;
        expect(exists(file)).toBe(true);
        const exported = require(path.join(ROOT, file));
        expect(typeof (exported.default || exported)).toBe('function');
      }
    });

    it('usa Metro como bundler web y salida de una sola página', () => {
      expect(expo.web.bundler).toBe('metro');
      expect(expo.web.output).toBe('single');
    });
  });

  describe('eas.json', () => {
    it('define perfiles preview (APK) y production', () => {
      expect(easJson.build.preview.android.buildType).toBe('apk');
      expect(easJson.build.preview.distribution).toBe('internal');
      expect(easJson.build.production).toBeDefined();
      expect(easJson.cli.version).toMatch(/^>=/);
    });
  });

  describe('package.json', () => {
    it('exige la versión de Node que necesita SDK 58', () => {
      expect(pkg.engines.node).toBe('>=22.13.0');
    });

    it('el entrypoint de Expo existe', () => {
      expect(pkg.main).toBe('node_modules/expo/AppEntry.js');
      expect(exists(pkg.main)).toBe(true);
      expect(exists('App.js')).toBe(true);
    });

    it('incluye los scripts básicos y de pruebas', () => {
      expect(pkg.scripts).toEqual(
        expect.objectContaining({
          start: 'expo start',
          android: 'expo run:android',
          ios: 'expo run:ios',
          web: 'expo start --web',
        })
      );
      expect(pkg.scripts.test).toBeDefined();
      expect(pkg.scripts.verify).toBeDefined();
    });

    it('las versiones principales son las de Expo SDK 58', () => {
      expect(pkg.dependencies.expo).toBe('^58.0.0');
      expect(pkg.dependencies.react).toBe('19.3.0');
      expect(pkg.dependencies['react-native']).toBe('0.88.1');
      expect(pkg.dependencies['expo-file-system']).toBeTruthy();
      expect(pkg.dependencies.jszip).toBeTruthy();
    });

    it('no hay dependencias declaradas dos veces', () => {
      const deps = Object.keys(pkg.dependencies || {});
      const devDeps = Object.keys(pkg.devDependencies || {});
      expect(deps.filter((name) => devDeps.includes(name))).toEqual([]);
    });
  });

  describe('Babel y Jest', () => {
    it('Babel usa babel-preset-expo', () => {
      const config = require('../babel.config.js');
      const result = typeof config === 'function' ? config({ cache: () => {} }) : config;
      expect(result.presets).toContain('babel-preset-expo');
      expect(exists('node_modules/babel-preset-expo/package.json')).toBe(true);
    });

    it('Jest usa el preset de Expo y prueba los archivos esperados', () => {
      const config = require('../jest.config.js');
      expect(config.preset).toBe('jest-expo');
      expect(config.testMatch).toContain('<rootDir>/__tests__/**/*.test.js');
      expect(config.setupFilesAfterEnv).toContain('<rootDir>/jest.setup.js');
      expect(exists('jest.setup.js')).toBe(true);
    });
  });

  describe('PWA y web', () => {
    const manifest = JSON.parse(read('public/manifest.webmanifest'));

    it('el manifiesto PWA tiene nombre, colores e iconos existentes', () => {
      expect(manifest.name).toBeTruthy();
      expect(manifest.short_name).toBeTruthy();
      expect(manifest.start_url).toBeTruthy();
      expect(manifest.display).toBe('standalone');
      expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(manifest.icons.length).toBeGreaterThan(0);
      for (const icon of manifest.icons) {
        expect(exists(path.join('public', icon.src.replace(/^\.?\//, '')))).toBe(true);
      }
    });

    it('el service worker tiene una versión de caché válida', () => {
      const sw = read('public/sw.js');
      expect(sw).toMatch(/CACHE_NAME\s*=\s*['"][^'"]+['"]/);
      expect(sw).not.toContain("'development'");
    });

    it('los recursos del motor RAR y PDF existen', () => {
      for (const file of [
        'public/unrar/unrar.js',
        'public/unrar/unrar.wasm',
        'public/pdf/pdf.min.js',
        'public/pdf/pdf.worker.min.js',
      ]) {
        expect(exists(file)).toBe(true);
        expect(fs.statSync(path.join(ROOT, file)).size).toBeGreaterThan(100);
      }
    });

    it('el motor RAR embebido para móvil está generado', () => {
      expect(exists('src/lib/unrarEngine.native.js')).toBe(true);
      expect(fs.statSync(path.join(ROOT, 'src/lib/unrarEngine.native.js')).size).toBeGreaterThan(
        1000
      );
      const source = read('src/lib/unrarEngine.native.js');
      expect(source).toContain('UNRAR_JS');
      expect(source).toContain('UNRAR_WASM_BASE64');
    });

    it('las páginas legales públicas existen y no están vacías', () => {
      for (const page of ['index.html', 'privacy.html', 'terms.html', 'support.html']) {
        const file = path.join('public/legal', page);
        expect(exists(file)).toBe(true);
        expect(read(file).length).toBeGreaterThan(200);
      }
    });
  });

  describe('contenido legal', () => {
    it('tiene las secciones y datos de contacto', () => {
      for (const key of ['privacy', 'terms', 'support']) {
        expect(legal[key].title).toBeTruthy();
        expect(Array.isArray(legal[key].sections)).toBe(true);
        expect(legal[key].sections.length).toBeGreaterThan(0);
        for (const section of legal[key].sections) {
          expect(section.heading).toBeTruthy();
          expect(section.body).toBeTruthy();
        }
      }
      expect(legal.contactEmail).toMatch(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);
      expect(legal.publicBaseUrl).toMatch(/^https:\/\//);
      expect(legal.appName).toBe('Manga Reader');
      expect(legal.effectiveDate).toBeTruthy();
    });

    it('las páginas HTML contienen el contacto y la fecha', () => {
      for (const [key, page] of [
        ['privacy', 'privacy.html'],
        ['terms', 'terms.html'],
        ['support', 'support.html'],
      ]) {
        const html = read(path.join('public/legal', page));
        expect(html).toContain(legal[key].title);
        expect(html).toContain(legal.contactEmail);
        expect(html).toContain(legal.effectiveDate);
      }
    });
  });

  describe('muestras de revisión', () => {
    it('los archivos de ejemplo existen y no están vacíos', () => {
      for (const file of [
        'store/review-samples/sample.pdf',
        'store/review-samples/sample.epub',
        'store/review-samples/sample.cbz',
        'store/review-samples/sample.txt',
      ]) {
        expect(exists(file)).toBe(true);
        expect(fs.statSync(path.join(ROOT, file)).size).toBeGreaterThan(10);
      }
    });

    it('el TXT de ejemplo se puede leer', () => {
      expect(read('store/review-samples/sample.txt')).toContain('Manga Reader');
    });
  });
});
