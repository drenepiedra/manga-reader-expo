# Notas para el revisor

## Qué es la app

Manga Reader es una aplicación **local** para leer archivos que el usuario ya tiene en su
dispositivo: PDF, EPUB, DOCX, DOC, TXT, CBZ, CBR e imágenes. No incluye contenido, no tiene
cuentas, no tiene backend y no descarga nada de Internet.

La biblioteca vacía al primer arranque es intencionada: la app no incluye mangas ni libros. El
revisor puede importar cualquier archivo propio o los ejemplos adjuntos.

## Ruta de prueba

1. Abre la app. Verás la biblioteca vacía y el botón **Importar**.
2. Pulsa **Importar** y elige uno o varios archivos (o arrastra archivos si usas la versión de
   escritorio).
3. La portada aparece en la tarjeta. Toca la tarjeta para abrir el lector.
4. Prueba:
   - **PDF**: se abre con el visor de PDF del dispositivo mediante el botón **Abrir PDF** (en
     móvil) o con el visor integrado (en escritorio).
   - **EPUB/DOCX/DOC/TXT**: lectura con temas claro, sepia y oscuro y tamaño de texto en Ajustes.
   - **CBZ/CBR**: páginas con zoom, paneo, modo vertical y página doble; usa las flechas del pie.
   - **Series**: importa dos CBZ con el mismo `ComicInfo.xml`; aparecerán agrupados y podrás abrir
     la pantalla de la serie.
   - **Colecciones y favoritos**: menú ⋯ de una tarjeta.
   - **Eliminar**: menú ⋯ o selección múltiple desde el menú de la biblioteca.
5. Abre **Ajustes → Privacidad** para ver la política dentro de la app.

## Archivos de prueba

En `store/review-samples/` hay archivos originales y sin derechos de terceros:

- `sample.txt`
- `sample.pdf`
- `sample.epub`
- `sample.cbz`

No están incluidos en la build; son para adjuntarlos o enlazarlos en la revisión.

## Datos y privacidad

- No hay login, cuenta, backend ni compras.
- No se envía información a Internet.
- Los archivos y el progreso se guardan localmente.
- La app no pide permisos de cámara, micrófono, ubicación, contactos ni acceso amplio al
  almacenamiento.

## Limitaciones conocidas

- En móvil, el PDF se abre en el visor del dispositivo; el visor integrado está en la versión de
  escritorio.
- En móvil, EPUB/DOCX se muestran como texto; las imágenes de esos documentos se ven en la
  versión de escritorio.
- CBR en móvil admite RAR4. RAR5, RAR con contraseña y archivos divididos en partes no se pueden
  abrir; se recomienda CBZ.
- No hay sincronización en la nube.

## Contacto

drenepiedra@gmail.com
