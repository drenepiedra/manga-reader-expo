# Revisión para Google Play y App Store

Fecha de la revisión: **28 de noviembre de 2026**.

La app es un lector **100 % local**: no hay cuentas, backend, analítica, publicidad, compras ni
sincronización en la nube. Eso elimina varias secciones del checklist (demo account, borrado de
cuenta, compras, UGC). Los puntos que quedan se dividen entre lo ya implementado y lo que solo
puede hacer el titular de las cuentas de desarrollador.

## Implementado en el proyecto

- Política de privacidad, términos y soporte **dentro de la app** (Ajustes → Privacidad y términos).
- Páginas legales públicas en `public/legal/` para publicar y usar como URL en las tiendas.
- Declaración de privacidad iOS (`ios.privacyManifests`) sin datos recogidos ni tracking.
- `ITSAppUsesNonExemptEncryption: false` y cumplimiento de exportación.
- Bundle ID y package reales: `com.drenepiedra.mangareader`.
- `buildNumber` / `versionCode` iniciales.
- Permisos de almacenamiento Android bloqueados; la app usa el selector de documentos del sistema.
- Metadatos de tienda redactados en `store/`.
- Notas de revisión y muestras de archivos en `store/review-samples/`.
- Seguridad: CSP en documentos, sin recursos remotos, sin scripts, sin formularios ni enlaces externos.
- Caché derivada (portadas y páginas) en la zona de caché del sistema, no en Documents.
- Etiquetas de accesibilidad y contraste mejorados.
- PWA offline.
- `.app-review-readiness.json` con los checks manuales.

## Pendiente y obligatorio antes de enviar

- [ ] **Actualizar a Expo SDK 58** (o superior): es obligatorio para el SDK de iOS 26 y Android
      API 36. Ver `store/RELEASE-CHECKLIST.md`.
- [ ] Publicar `public/legal/privacy.html`, `terms.html` y `support.html` en una URL pública y
      poner esa URL en App Store Connect y Play Console. Ver `store/PRIVACY-POLICY-HOSTING.md`.
- [ ] Crear la cuenta de Expo/EAS, ejecutar `eas init` y compilar con EAS (Xcode 26 / Android 36).
- [ ] Completar App Store Connect: nombre único, subtítulo, descripción, keywords, categoría,
      age rating, DSA trader status, capturas.
- [ ] Completar Play Console: Data Safety, IARC, público objetivo, capturas, gráfico destacado.
- [ ] Cuenta personal de Google Play: prueba cerrada con **12 testers durante 14 días**.
- [ ] Capturas reales de la app en uso, sin marcos de dispositivos ni contenido con derechos.
- [ ] Revisar el listado para no mencionar otras plataformas ni contenido que la app no incluye.
- [ ] Sustituir los placeholders de URL en la documentación de tienda por las URLs reales.

## Archivos de esta carpeta

- `APP-STORE.md`: textos y ajustes de App Store Connect.
- `GOOGLE-PLAY.md`: textos y ajustes de Play Console.
- `PRIVACY-DATA-SAFETY.md`: inventario de datos, etiquetas Apple y Data Safety.
- `REVIEW-NOTES.md`: notas para el revisor y ruta de prueba.
- `SCREENSHOTS.md`: tamaños y contenido de capturas.
- `RELEASE-CHECKLIST.md`: checklist técnico y de cuentas.
- `PRIVACY-POLICY-HOSTING.md`: cómo publicar las páginas legales.
- `review-samples/`: archivos de ejemplo para el revisor.
