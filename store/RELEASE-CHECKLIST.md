# Checklist de publicación

Fecha: 28 de noviembre de 2026. Marca cada punto en la build de producción.

## Código y configuración

- [x] Bundle ID / package reales: `com.drenepiedra.mangareader`.
- [x] `version` 1.0.0, iOS `buildNumber` 1, Android `versionCode` 1.
- [x] `ITSAppUsesNonExemptEncryption: false` y `usesNonExemptEncryption: false`.
- [x] Permisos de almacenamiento Android bloqueados.
- [x] Política de privacidad, términos y soporte dentro de la app.
- [x] Páginas legales públicas generadas en `public/legal/`.
- [x] `ios.privacyManifests` sin datos recogidos ni tracking.
- [x] CSP y bloqueo de recursos remotos en EPUB/DOCX.
- [x] Caché derivada en la zona de caché del sistema.
- [x] Etiquetas de accesibilidad principales y contraste de texto.
- [x] `.app-review-readiness.json` creado.
- [x] **Expo SDK 58** (iOS 26 SDK y Android API 36 al compilar con EAS).
- [x] Node.js >= 22.13 (recomendado 24 LTS) declarado en `package.json` y `.nvmrc`.
- [ ] Verificar `npx expo-doctor` sin errores.
- [ ] Verificar la build en un dispositivo real Android e iOS (el más antiguo y el más nuevo).
- [ ] Verificar que no haya texto placeholder ni enlaces muertos.
- [ ] Revisar que la app no mencione otras plataformas en textos visibles.

## Legal y privacidad

- [x] Publicar `public/legal/privacy.html`, `terms.html` y `support.html` en una URL HTTPS
      pública y sin login.
- [x] Abrir la URL en incógnito y desde el móvil.
- [ ] Poner la URL de privacidad en App Store Connect y Play Console.
- [ ] Poner la URL de soporte en App Store Connect.
- [x] Confirmar que la política coincide con el comportamiento real (sin datos recogidos).
- [x] Actualizar la fecha de la política si cambia.
- [ ] Revisar el email de contacto público (drenepiedra@gmail.com) o cambiarlo por uno de soporte.

## App Store Connect

- [ ] Nombre único de la app (≤30 caracteres).
- [ ] Subtítulo, texto promocional, descripción y keywords.
- [ ] Categoría: Libros.
- [ ] Icono 1024×1024 sin transparencia.
- [ ] Capturas 6.9", 6.5" y 5.5".
- [ ] Age rating de 2026 respondido.
- [ ] Social media capability: No.
- [ ] App Privacy: Data Not Collected; Tracking: No.
- [ ] Precio: gratis (o el que elijas).
- [ ] DSA trader status (UE).
- [ ] Notas de revisión con la ruta de prueba y los archivos de ejemplo.
- [ ] Build de producción subida con Xcode 26 / SDK iOS 26.
- [ ] Export compliance respondido (ya viene en Info.plist).
- [ ] Contacto de revisión con teléfono internacional.

## Google Play Console

- [ ] Package registrado y verificación de desarrollador.
- [ ] Título, descripción corta y completa.
- [ ] Icono 512, gráfico destacado y capturas.
- [ ] Data Safety: No se recogen ni comparten datos.
- [ ] IARC completado.
- [ ] Público objetivo 13+; no familias.
- [ ] Anuncios: No. Compras: No.
- [ ] Acceso a la app: sin login; todas las funciones disponibles.
- [x] Target API 36 y soporte de páginas de 16 KB (Expo SDK 58 / RN 0.88).
- [ ] Play App Signing y AAB.
- [ ] Cuenta personal nueva: prueba cerrada de 12 testers durante 14 días.
- [ ] Países de distribución revisados.
- [ ] Build de producción subida y revisada.

## Build con EAS

```bash
npx eas-cli login
npx eas-cli init
npx eas-cli build --platform all --profile production
npx eas-cli submit --platform ios --profile production
npx eas-cli submit --platform android --profile production
```

- [ ] `eas init` añade el `projectId` a `app.json`.
- [ ] Credenciales de iOS y Android configuradas en EAS.
- [ ] Probar la build de producción antes de enviarla.
- [ ] Guardar el número de build y el changelog.

## Después de publicar

- [ ] Responder a los revisores en menos de 24 h.
- [ ] Vigilar crashes y reseñas.
- [ ] Actualizar la política si se añade cualquier SDK o función de red.
- [ ] Subir `versionCode`/`buildNumber` en cada envío.
