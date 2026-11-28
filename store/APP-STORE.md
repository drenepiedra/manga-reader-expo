# App Store Connect

## Identidad

- **Nombre para mostrar:** Manga Reader
- **Nombre en App Store:** debe ser único. Si "Manga Reader" ya está ocupado, usa un nombre
  distintivo como "Manga Reader Local" o "Manga Local Reader". El nombre debe tener 30 caracteres
  o menos.
- **Bundle ID:** `com.drenepiedra.mangareader`
- **SKU:** `manga-reader-001`
- **Idioma principal:** Español (España)
- **Categoría principal:** Libros
- **Categoría secundaria:** Referencia
- **Copyright:** `2026 Dann (drenepiedra)`
- **Versión:** 1.0.0, build 1.

## Textos propuestos

**Subtítulo (máx. 30):**
`Lee tus mangas y documentos`

**Texto promocional (máx. 170):**
`Abre tus PDF, EPUB, DOCX, CBZ y CBR sin subirlos a Internet. Biblioteca con portadas, progreso, series, colecciones y lectura offline.`

**Descripción (máx. 4000):**

```
Manga Reader es un lector local de mangas y documentos. Tú eliges los archivos; la app los abre en tu dispositivo y no los sube a ningún servidor.

FORMATOS
• PDF: se abre con el visor de PDF de tu dispositivo.
• EPUB, DOCX y DOC: lectura de texto con temas claro, sepia y oscuro, y tamaño de letra ajustable.
• TXT: detección automática de codificación.
• CBZ y CBR: lectura de cómics por páginas, con zoom, paneo, modo vertical y página doble.
• Imágenes JPG, PNG, WEBP, GIF, AVIF y BMP: varias imágenes se agrupan en un solo manga.

BIBLIOTECA
• Portadas reales de cada archivo.
• Búsqueda, orden por fecha, título, tamaño o formato.
• Favoritos, colecciones y agrupación automática por serie.
• Metadatos ComicInfo.xml: serie, volumen, autor, año y sinopsis.
• Selección múltiple para eliminar varios archivos.

LECTURA
• Progreso guardado y botón Continuar.
• Temas de lectura y tamaño de texto.
• Zoom y página doble en cómics.
• Modo vertical continuo para webtoons.
• Atajos de teclado en la versión de escritorio.

PRIVACIDAD
• Sin cuentas, sin anuncios, sin analítica y sin rastreo.
• Los archivos se procesan y se guardan solo en tu dispositivo.
• Puedes eliminar archivos, portadas, caché e historial desde la app.

La aplicación no incluye mangas, libros ni ningún contenido. Debes usar archivos sobre los que tengas derechos. Los CBR con contraseña o divididos en partes no se pueden abrir; si un CBR falla, conviértelo a CBZ.
```

**Keywords (máx. 100):**
`lector,pdf,epub,cbz,cbr,manga,comic,docx,txt,biblioteca,offline`

## URLs

- **URL de soporte:** https://drenepiedra.github.io/manga-reader-legal/support.html
- **URL de privacidad:** https://drenepiedra.github.io/manga-reader-legal/privacy.html
- **URL de términos:** https://drenepiedra.github.io/manga-reader-legal/terms.html
- **URL de marketing:** opcional; puede ser la página principal del proyecto.

## Clasificación por edad

- La app no incluye contenido propio, no tiene web abierta, ni cuentas, ni contenido generado por
  usuarios que se comparta.
- Responde al cuestionario de 2026 con honestidad. Para un lector que abre archivos locales, la
  recomendación conservadora es **12+** si las capturas o la descripción muestran manga; **4+**
  solo si el revisor considera que no hay contenido propio y las capturas no muestran material
  sensible.
- **No** marques "Unrestricted Web Access" (la app no navega).
- **No** marques contenido generado por usuarios compartido (los archivos no se comparten).
- Responde la pregunta de **social media capability** con **No**.
- Si distribuyes en la UE, declara el **DSA trader status** en App Store Connect.

## Revisión

- Notas: `store/REVIEW-NOTES.md`.
- No hay demo account ni backend. En las notas se explica que la app es local y cómo importar un
  archivo.
- Adjunta o enlaza los archivos de `store/review-samples/` para que el revisor pueda probar sin
  buscar contenido.
- Graba un vídeo corto del primer minuto: abrir la app, importar un PDF/EPUB/CBZ y leer una página.

## Capturas

- iPhone 6.9" (incluye Dynamic Island), 6.5" y 5.5".
- La app es solo iPhone (`supportsTablet: false`), así que no se requieren capturas de iPad.
- Mínimo 3 capturas; recomendadas 6: biblioteca con portadas, lector CBZ, PDF, EPUB con tema
  sepia, series/colecciones y ajustes legales.
- Sin marcos de dispositivos, sin logos de Apple, sin precios y sin contenido con derechos.
- Ver `store/SCREENSHOTS.md`.

## Build y envío

```bash
npx eas-cli login
npx eas-cli init
npx eas-cli build --platform ios --profile production
npx eas-cli submit --platform ios --profile production
```

Usa la build de producción con el SDK de iOS 26 (Xcode 26) y responde el cumplimiento de
exportación con la declaración ya incluida (`ITSAppUsesNonExemptEncryption: false`).
