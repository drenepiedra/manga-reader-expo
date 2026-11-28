# Publicar la política de privacidad y las páginas legales

Las tiendas exigen una **URL pública** de política de privacidad. La app ya incluye una copia
local en Ajustes → Privacidad, pero la tienda necesita además una URL accesible sin login.

## Opción 1. Publicar la app web

Las páginas están en `public/legal/` y el build web las copia a `dist/legal/`. Si publicas el
build web en Netlify, Vercel, Cloudflare Pages o cualquier hosting estático, las URLs serán:

```
https://TU-DOMINIO/legal/privacy.html
https://TU-DOMINIO/legal/terms.html
https://TU-DOMINIO/legal/support.html
```

Pasos:

```bash
node scripts/generate-legal.mjs
npx expo export --platform web
```

Sube la carpeta `dist` al hosting. Comprueba las tres URLs en una ventana de incógnito y desde el
móvil. La URL de privacidad que va en las tiendas es la de `privacy.html`.

## Opción 2. GitHub Pages (solo páginas legales)

El repositorio incluye `.github/workflows/pages.yml`, que publica únicamente `public/legal/`.

1. En GitHub, abre **Settings → Pages** y elige **Source: GitHub Actions**.
2. Si el repositorio es privado, GitHub Pages puede requerir un plan de pago. Si no está
   disponible, usa la opción 1 o crea un repositorio público solo con las páginas legales.
3. Ejecuta el workflow **Deploy legal pages** (o haz push de un cambio en `public/legal`).
4. La URL será:

```
https://drenepiedra.github.io/manga-reader-expo/
```

La política quedará en:

```
https://drenepiedra.github.io/manga-reader-expo/privacy.html
```

## Opción 3. Netlify Drop (sin cuenta)

1. Ejecuta `node scripts/generate-legal.mjs`.
2. Arrastra la carpeta `public/legal` a https://app.netlify.com/drop.
3. Copia la URL que te da Netlify; las páginas quedan en la raíz.

## Después de publicar

- [ ] Abre `privacy.html` en incógnito y desde el móvil.
- [ ] Comprueba que no hay login, paywall ni errores 404.
- [ ] Copia la URL en **App Store Connect → App Privacy → Privacy Policy URL**.
- [ ] Copia la URL en **Play Console → Contenido de la app → Política de privacidad**.
- [ ] Copia la URL de soporte en **App Store Connect → Información de la app**.
- [ ] Actualiza `store/APP-STORE.md` y `store/GOOGLE-PLAY.md` si quieres dejar la URL escrita.
- [ ] Revisa que la fecha de entrada en vigor sea correcta.

## Si cambias el contenido legal

1. Edita `src/legalContent.json`.
2. Ejecuta `node scripts/generate-legal.mjs`.
3. Haz commit de `public/legal/`.
4. Vuelve a publicar (el workflow de Pages lo hace en cada push que toque esas rutas).
5. Actualiza la fecha de entrada en vigor en el JSON.

## Nota sobre el correo

La política muestra `drenepiedra@gmail.com`. Si no quieres que el correo sea público, cambia el
campo `contactEmail` en `src/legalContent.json` por un correo de soporte dedicado y vuelve a
generar las páginas. No dejes un correo inventado: la tienda y los usuarios deben poder contactar.
