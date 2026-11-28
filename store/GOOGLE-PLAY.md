# Google Play Console

## Identidad

- **Nombre:** Manga Reader (máx. 30 caracteres).
- **Package:** `com.drenepiedra.mangareader`
- **Categoría:** Libros y referencia.
- **Etiquetas:** lector, PDF, EPUB, cómics, manga.
- **Email de contacto:** drenepiedra@gmail.com
- **Política de privacidad:** https://drenepiedra.github.io/manga-reader-legal/privacy.html
- **Soporte:** https://drenepiedra.github.io/manga-reader-legal/support.html
- **Términos:** https://drenepiedra.github.io/manga-reader-legal/terms.html
- **Sitio web:** opcional; puede ser la página del repositorio.
- **Países:** todos, salvo que quieras restringir por derechos de contenido.

## Textos propuestos

**Descripción corta (máx. 80):**
`Lector local de PDF, EPUB, CBZ y CBR. Sin cuentas, anuncios ni subidas.`

**Descripción completa (máx. 4000):**

```
Manga Reader es un lector local de mangas y documentos. Tú eliges los archivos; la app los procesa y guarda en tu dispositivo, sin subirlos a ningún servidor.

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

PRIVACIDAD
• Sin cuentas, sin anuncios, sin analítica y sin rastreo.
• Los archivos se procesan y se guardan solo en tu dispositivo.
• Puedes eliminar archivos, portadas, caché e historial desde la app.

La aplicación no incluye mangas, libros ni ningún contenido. Debes usar archivos sobre los que tengas derechos. Los CBR con contraseña o divididos en partes no se pueden abrir; si un CBR falla, conviértelo a CBZ. En móvil, los CBR deben usar RAR4.
```

## Data Safety (Seguridad de los datos)

Responde **No** a "Does your app collect or share any of the required user data types?".

Justificación:

- La app no tiene cuentas, backend, analítica, publicidad, atribución ni tracking.
- Los archivos que abre el usuario se procesan y almacenan **solo en el dispositivo**. No se
  transmiten fuera de él.
- La caché de portadas y páginas y el progreso se guardan localmente.
- No se accede a contactos, ubicación, cámara, micrófono, fotos ni almacenamiento externo amplio.
- El selector de documentos del sistema (SAF) entrega solo el archivo que el usuario elige.
- No hay compras ni suscripciones.

Si en el futuro añades analítica, anuncios, sincronización en la nube o cualquier SDK que envíe
datos, actualiza el formulario y la política antes de publicar.

## Contenido y clasificación

- **Anuncios:** No.
- **Compras integradas:** No.
- **Acceso a la app:** no hay login; todas las funciones están disponibles sin cuenta.
- **Público objetivo:** 13+ (no dirigida a niños). No selecciones "Diseñada para familias".
- **IARC:** completa el cuestionario. No hay contenido propio, ni violencia, ni apuestas, ni
  drogas, ni contenido sexual en la app. Las capturas no deben mostrar manga con contenido
  sensible.
- **Derechos de contenido:** declara que no incluyes contenido de terceros. La app es un lector;
  el usuario aporta los archivos.
- **Noticias / gobierno / salud / finanzas:** No.
- **UGC:** no hay contenido generado por usuarios compartido entre personas; los archivos son
  locales. No se requiere un sistema de reportes.

## Permisos

La app usa el selector de documentos del sistema y no solicita permisos sensibles. En las builds
se bloquean explícitamente:

```
READ_EXTERNAL_STORAGE
WRITE_EXTERNAL_STORAGE
READ_MEDIA_IMAGES
READ_MEDIA_VIDEO
READ_MEDIA_AUDIO
READ_MEDIA_VISUAL_USER_SELECTED
MANAGE_EXTERNAL_STORAGE
```

No declares "All files access" ni "Photo and video" en Play Console.

## Build y envío

```bash
npx eas-cli login
npx eas-cli init
npx eas-cli build --platform android --profile production
npx eas-cli submit --platform android --profile production
```

- **Target API:** 36 (Expo SDK 58; requerido desde el 31 de agosto de 2026).
- **16 KB page size:** soportado por React Native 0.88 / Expo SDK 58.
- **Play App Signing:** deja que EAS gestione la firma; sube el AAB, no un APK.
- **Cuenta personal nueva:** completa la prueba cerrada con **12 testers durante 14 días
  consecutivos** antes de solicitar producción.
- **Verificación de desarrollador:** registra el package `com.drenepiedra.mangareader`.
- **Closed testing:** usa la build `preview` o `production`; la app es local y no necesita backend.

## Capturas y gráficos

- Icono 512×512 PNG (ya generado en `public/icons/icon-512.png`).
- Gráfico destacado 1024×500 PNG/JPG.
- 2–8 capturas de teléfono (16:9 o 9:16), mínimo 320 px, máximo 3840 px.
- Capturas de tablet de 10" si distribuyes a tablets.
- Sin marcos de dispositivos, sin precios, sin contenido con derechos y sin referencias a otras
  plataformas.
- Ver `store/SCREENSHOTS.md`.
