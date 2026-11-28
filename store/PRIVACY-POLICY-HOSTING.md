# Páginas legales públicas

Las páginas ya están publicadas en un repositorio público separado, para que la app pueda seguir
siendo privada y la política sea accesible sin login:

- **Privacidad:** https://drenepiedra.github.io/manga-reader-legal/privacy.html
- **Términos:** https://drenepiedra.github.io/manga-reader-legal/terms.html
- **Soporte:** https://drenepiedra.github.io/manga-reader-legal/support.html
- **Índice:** https://drenepiedra.github.io/manga-reader-legal/

Repositorio: https://github.com/drenepiedra/manga-reader-legal

La app también muestra esta información **sin conexión** en Ajustes → Privacidad y términos, y
tiene un botón "Ver en el navegador" que abre la versión pública.

## Comprobar

- Abre las tres URLs en una ventana de incógnito y desde el móvil.
- Comprueba que no hay login, paywall ni errores 404.
- Comprueba que el certificado es HTTPS válido.
- La fuente de las páginas está en el repositorio público; no contiene código de la app.

## Actualizar el contenido legal

1. Edita `src/legalContent.json` en el proyecto de la app.
2. Ejecuta:

```bash
node scripts/generate-legal.mjs
```

3. Clona o actualiza el repositorio legal y copia los cuatro HTML:

```bash
git clone https://github.com/drenepiedra/manga-reader-legal.git
cp public/legal/index.html public/legal/privacy.html public/legal/terms.html public/legal/support.html manga-reader-legal/
cd manga-reader-legal
git add .
git commit -m "docs: actualizar páginas legales"
git push
```

4. GitHub Pages reconstruye el sitio automáticamente desde la rama `main`.
5. Comprueba las URLs y actualiza la fecha de entrada en vigor si cambió.

> El workflow `.github/workflows/pages.yml` se eliminó del repositorio de la app porque GitHub
> Pages para repositorios privados requiere un plan de pago. El sitio legal vive en el repositorio
> público independiente.

## Configurar en las tiendas

- **App Store Connect:** Información de la app → URL de privacidad:
  `https://drenepiedra.github.io/manga-reader-legal/privacy.html`
- **App Store Connect:** URL de soporte:
  `https://drenepiedra.github.io/manga-reader-legal/support.html`
- **Play Console:** Contenido de la app → Política de privacidad:
  `https://drenepiedra.github.io/manga-reader-legal/privacy.html`

## Correo de contacto

La política muestra `drenepiedra@gmail.com`. Si no quieres que ese correo sea público:

1. Cambia `contactEmail` en `src/legalContent.json` por un correo de soporte dedicado.
2. Ejecuta `node scripts/generate-legal.mjs`.
3. Vuelve a publicar las páginas en el repositorio legal.
4. Actualiza la ficha de las tiendas si el correo aparece allí.

No dejes un correo inventado: la tienda y los usuarios deben poder contactar.
