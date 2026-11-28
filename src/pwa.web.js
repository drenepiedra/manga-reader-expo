export function setupPwa() {
  if (typeof document === 'undefined') return;

  const base = document.baseURI;

  if (!document.querySelector('link[rel="manifest"]')) {
    const link = document.createElement('link');
    link.rel = 'manifest';
    link.href = new URL('manifest.webmanifest', base).href;
    document.head.appendChild(link);
  }

  if (!document.querySelector('link[rel="apple-touch-icon"]')) {
    const icon = document.createElement('link');
    icon.rel = 'apple-touch-icon';
    icon.href = new URL('icons/apple-touch-icon.png', base).href;
    document.head.appendChild(icon);
  }

  if (!document.querySelector('link[rel="icon"]')) {
    const favicon = document.createElement('link');
    favicon.rel = 'icon';
    favicon.type = 'image/png';
    favicon.href = new URL('icons/favicon-48.png', base).href;
    document.head.appendChild(favicon);
  }

  if (!document.querySelector('meta[name="theme-color"]')) {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = '#111114';
    document.head.appendChild(meta);
  }

  if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
    const register = () => {
      navigator.serviceWorker
        .register(new URL('sw.js', base).href)
        .catch(() => {
          // si el navegador no permite el SW, la app sigue funcionando online
        });
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }
}
