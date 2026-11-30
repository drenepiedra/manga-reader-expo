# Manga Reader (Expo)

Lector local de mangas y documentos para web y móvil. Usa **Expo SDK 58** (React Native 0.88).

## Requisitos

- **Node.js 22.13 o superior** (recomendado **Node.js 24 LTS**). Expo SDK 58 no funciona con
  Node 22.11 ni versiones anteriores.
- npm 10+.
- Para compilar para las tiendas: cuenta de Expo/EAS, cuenta de Apple Developer y cuenta de
  Google Play.

## Probar

```bash
npm install
npm run web
```

Abre `http://localhost:8081`. Para móvil:

```bash
npm start
```

y escanea el código QR con **Expo Go**, o pulsa `i` / `a` para el simulador.

## Pruebas y verificación antes de compilar

La app incluye una batería de pruebas (utilidades, lectores de PDF/EPUB/DOCX/TXT/CBZ,
almacenamiento, importación, navegación, pantallas y configuración). **No hace falta compilar
para saber si algo está roto:**

```bash
npm test              # tests de móvil/native (Jest + jest-expo)
npm run test:web      # tests de la variante web (jsdom)
npm run test:all      # ambas baterías
npm run test:coverage # cobertura
```

Antes de compilar, ejecuta la verificación completa:

```bash
npm run verify          # Node, archivos, configuración + todos los tests
npm run verify:web      # lo anterior + bundle web real con Metro
npm run verify:android  # lo anterior + bundle Android con Metro (sin Gradle)
npm run verify:ios      # lo anterior + bundle iOS con Metro (sin Xcode)
npm run verify:all      # los tres bundles
```

`npm run android` y `npm run ios` ejecutan automáticamente `verify:android` / `verify:ios`
antes de lanzar Gradle o Xcode. Si un test, un import o el bundle falla, **la compilación se
detiene antes de empezar** y verás el error real en la terminal.

La verificación incluye:

- Node >= 22.13 y archivos/recursos obligatorios (iconos, PDF.js, motor RAR, PWA).
- `app.json`, `eas.json`, `package.json` y manifiesto PWA válidos.
- Que todos los archivos JavaScript compilen y que sus imports relativos existan.
- Que las dependencias importadas estén declaradas en `package.json`.
- Que cada módulo `.native.js` tenga su pareja `.web.js`.
- Tests funcionales de los lectores, la biblioteca, los ajustes y las páginas legales.
- Un bundle real de Metro por plataforma (detecta errores de Babel/imports que los tests
  unitarios no ven).

Para compilar las builds de tienda:

```bash
npm run verify:all
npx eas-cli login
npx eas-cli init
npx eas-cli build --platform all --profile production
```

## APK de uso personal (Android)

Ya hay un APK **release standalone** generado en:

```
builds/manga-reader-1.0.0-arm64.apk
```

La compilación más reciente también está como `builds/manga-reader-1.0.0-arm64-v4.apk`
(importación de archivos grandes sin cierres silenciosos), además de las anteriores
`-v3`, `-v2` y `-fixed`, para evitar descargas antiguas en caché.

- Versión 1.0.0, package `com.drenepiedra.mangareader`.
- 35.4 MB, **arm64-v8a** (la mayoría de teléfonos actuales).
- Lleva el bundle de JavaScript dentro: **no necesita Expo Go, Metro ni servidor**.
- Firmado con la clave de depuración: sirve para uso personal, **no para Play Store**.
- Permisos: INTERNET, VIBRATE, WAKE_LOCK, estado de red, descarga sin notificación y un permiso
  interno de AndroidX. Sin almacenamiento, cámara ni ubicación.

### Instalar

1. Copia el APK al teléfono (USB, Google Drive, Telegram, etc.).
2. Ábrelo desde el gestor de archivos.
3. Permite “Instalar apps desconocidas” para esa app y pulsa Instalar.
4. Si Play Protect avisa por ser una firma de depuración, elige “Instalar de todos modos”.

Por USB con depuración activada:

```bash
adb install -r builds/manga-reader-1.0.0-arm64.apk
```

Si el teléfono no es arm64 o falla la instalación, genera un APK universal:

```bash
npx expo prebuild --platform android --no-install
cd android
.\gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a -x lint -x lintVitalRelease
```

Requisitos del build local: Android SDK 37.0, Build-Tools 37.0.0, CMake 3.22.1, NDK
27.1.12297006, JDK 21 y Node 22.13+. El APK queda en
`android/app/build/outputs/apk/release/app-release.apk`.

En Windows, si CMake falla porque alguna ruta supera los 260 caracteres (por ejemplo, con
`react-native-safe-area-context`), compila desde una ruta corta: copia el proyecto a `C:\m2\a`
o similar y ejecuta Gradle desde ahí. También puedes añadir
`arguments "-DCMAKE_OBJECT_PATH_MAX=120"` al bloque `externalNativeBuild.cmake` de
`android/app/build.gradle`.

## Publicación en tiendas

La app está preparada para App Store y Google Play:

- Bundle ID / package: `com.drenepiedra.mangareader`.
- Política de privacidad, términos y soporte dentro de la app.
- Páginas legales públicas en `public/legal/` y workflow de GitHub Pages.
- Manifiesto de privacidad iOS sin datos recogidos ni tracking.
- Permisos de almacenamiento Android bloqueados.
- Cumplimiento de exportación iOS.
- Textos, notas de revisión y checklist en [`store/`](./store/).

Antes de enviar, completa lo que depende de tus cuentas: capturas, age rating, Data Safety, prueba
cerrada de 12 testers (cuenta personal de Play) y DSA trader status. Ver
`store/RELEASE-CHECKLIST.md`.

Páginas legales públicas: https://drenepiedra.github.io/manga-reader-legal/

## Formatos compatibles

| Formato | Web | Móvil | Notas |
| --- | --- | --- | --- |
| PDF | ✅ | ✅ | Visor PDF.js en web y visor nativo dentro de la app en móvil; portada nativa. |
| EPUB | ✅ | Texto | Capítulos, estilos e imágenes en web. En móvil se muestra el texto. |
| DOCX | ✅ | Texto | Texto nativo en móvil; en web se conserva el HTML del documento. |
| DOC | ✅ | Texto | Word 97-2003: texto extraído (sin diseño). |
| TXT | ✅ | ✅ | UTF-8 / UTF-16 con detección automática. |
| CBZ | ✅ | ✅ | ZIP de imágenes, orden natural de páginas. |
| CBR | ✅ | ✅ | Web y móvil: motor RAR (RAR4/RAR5). En móvil se extrae nativamente con junrar. |
| JPG/PNG/WEBP/GIF | ✅ | ✅ | Varias imágenes seleccionadas se agrupan en un manga. |

### Notas sobre CBR

- Se detecta el contenido real: un `.cbr` que en realidad sea un ZIP se abre como CBZ, y un
  `.cbz` que sea RAR se abre como CBR.
- También se aceptan imágenes sin extensión dentro del archivo (se detectan por sus bytes).
- En web se usa un motor RAR WebAssembly que soporta RAR4 y RAR5. Si Brave bloquea WebAssembly
  (Escudos muy estrictos), se intenta el motor JavaScript puro, que cubre RAR4.
- En móvil se extrae directamente con **junrar**, que admite RAR4, RAR5 y RAR7, sin abrir otra
  aplicación. El archivo se procesa localmente y no sale del dispositivo. Se mantiene el motor
  WebView/WASM y el motor puro como respaldos.
- En Android, la importación copia el archivo directamente al almacenamiento de la app en
  segundo plano (una sola copia, sin pasar por la caché del selector y sin convertirlo entero a
  base64) y la apertura lee solo la cabecera antes de extraer, para que los CBR grandes no agoten
  la memoria. El respaldo en memoria solo se usa para archivos de 25 MB o menos; si un archivo
  grande no se puede copiar, se muestra un aviso en lugar de cerrarse silenciosamente.
- No se pueden abrir RAR cifrados con contraseña ni archivos divididos en partes (`part1`, `part2`…).

## Lectura

- **Progreso real** en todos los formatos: página en PDF y cómics, porcentaje de scroll en
  EPUB/DOCX/DOC/TXT. El botón **Continuar** vuelve a la última posición.
- **Visor PDF propio**: PDF.js en web (navegación, zoom 50–300 %, paneo y atajos de teclado) y visor nativo dentro de la app en móvil.
- **Zoom y paneo** en cómics e imágenes en modo páginas.
- **Página doble** para cómics en pantallas anchas (se activa en el lector o en Ajustes).
- **Modo vertical** continuo para webtoons.
- **Temas de lectura** claro, sepia y oscuro, y **tamaño de texto** para EPUB/DOCX/DOC/TXT.
- **Caché de páginas** de CBZ/CBR: la primera apertura extrae las imágenes y las guarda; las
  siguientes son mucho más rápidas. Ocupa espacio adicional en el dispositivo (se borra al
  eliminar el archivo).

## Biblioteca

- **Portadas reales** de cada archivo, generadas y guardadas localmente como archivos de imagen
  (no como base64), incluidas portadas nativas de PDF, CBR y DOCX en Android.
- **Hojas y menús** con animación propia y margen inferior de seguridad para no quedar debajo de
  la barra de navegación del teléfono.
- **Ordenar** por recientes, título, tamaño o formato.
- **Filtrar** por favoritos, cómic, PDF, EPUB, documentos, imágenes y colecciones.
- **Favoritos**.
- **Colecciones** propias para agrupar archivos.
- **Series**: lee `ComicInfo.xml` (serie, volumen, autor, año, sinopsis) y agrupa los volúmenes
  de una misma serie. También deduce la serie desde nombres como `One Piece v01`.
- **Selección múltiple** para eliminar varios archivos a la vez.
- **Información** de cada archivo: formato, tamaño, metadatos del cómic y sinopsis.

Las portadas se generan una sola vez y se conservan al recargar. Al eliminar un archivo también se
eliminan su portada y sus páginas cacheadas.

## Cómo cargar archivos locales

- Pulsa **Importar** en la biblioteca y elige uno o varios archivos.
- En la web también puedes **arrastrar y soltar** archivos sobre la biblioteca.
- Los archivos se guardan en el dispositivo (IndexedDB en web, sistema de archivos en móvil), así
  que siguen disponibles al recargar la app. Nada se sube a Internet.
- Para gestionar un archivo usa el botón **⋯** de su portada (leer, favorito, colección,
  información, eliminar) o mantén pulsada la portada.
- El botón **⋯** de la cabecera permite ordenar, agrupar por series, seleccionar varios o crear
  colecciones.

## PWA y uso offline (web)

La app se puede instalar y abrir sin conexión. El service worker solo se registra en la build de
producción para no cachear el servidor de desarrollo:

```bash
npx expo export --platform web
npx serve dist
```

Abre la URL que indique `serve`, instala la app desde el navegador y, tras una primera visita
completa, funcionará offline. Si publicas cambios, cambia `CACHE_NAME` en `public/sw.js` para
invalidar la caché anterior.

## Estructura

- `App.js`: estado global (biblioteca, progreso, colecciones y ajustes) y navegación por pila.
- `__tests__/`: pruebas de lógica, lectores, almacenamiento, pantallas, configuración e integridad
  del proyecto. `__tests__/web/`: pruebas de la variante web.
- `jest.config.js`, `jest.web.config.js`, `jest.setup.js`: configuración de las dos baterías.
- `scripts/verify-project.mjs`: verificación previa a compilar (tests + bundles de Metro).
- `src/importer.js`: importación, agrupación de imágenes y almacenamiento de archivos.
- `src/covers.js`: generación y caché de portadas.
- `src/pageCache.js`: caché de páginas extraídas de CBZ/CBR.
- `src/metadata.js`: lectura de `ComicInfo.xml` y serie deducida.
- `src/format.js`: detección de formatos y metadatos de cada uno.
- `src/lib/`: lectores de EPUB, DOCX, DOC, CBZ, CBR, PDF.js y utilidades de bytes/HTML.
- `src/lib/rarEngineHtml.native.js`: WebView de respaldo para extraer CBR en móvil.
- `modules/manga-tools/`: módulo nativo Android (junrar para CBR, texto DOCX y miniaturas PDF).
- `src/lib/unrarEngine.native.js`: motor UnRAR + WASM embebidos (generado, no editar a mano).
- `scripts/generate-rar-engine.mjs`: regenera el motor embebido desde `public/unrar/`.
- `src/readers/`: visores web/móvil para HTML, PDF y páginas con zoom.
- `src/screens/`: Biblioteca, Serie, Lector, Ajustes y Legal.
- `src/components/`: portada, hojas modales, barra de pestañas, botones y arrastrar y soltar.
- `public/unrar/`: motor WebAssembly de UnRAR para CBR (web).
- `public/pdf/`: PDF.js, usado para el visor y las portadas de PDF.
- `public/sw.js`, `public/manifest.webmanifest`, `public/icons/`: PWA.
- `public/legal/`: páginas públicas de privacidad, términos y soporte.
- `plugins/`: plugin de permisos del manifiesto Android.
- `scripts/`: generación de páginas legales, archivos de ejemplo y pruebas smoke.
- `store/`: textos para App Store/Play, Data Safety, capturas, notas de revisión y checklist.

## Créditos

- Descompresor RAR puro en JS: [unrar-js](https://github.com/kaeff/unrar.js) (MIT), port de bitjs.
- Motor RAR WebAssembly: [@unrar-browser/core](https://github.com/DavidKk/unrar-browser-wasm) (MIT).
- Extracción RAR nativa: [junrar](https://github.com/junrar/junrar) (MIT).
- PDF.js: [Mozilla](https://mozilla.github.io/pdf.js/) (Apache 2.0), visor y portadas de PDF.
- JSZip: [Stuk/jszip](https://github.com/Stuk/jszip) (MIT), para CBZ/EPUB/DOCX.
