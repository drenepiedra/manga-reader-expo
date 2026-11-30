import { setupPwa } from '../../src/pwa.web';

describe('pwa.web', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
  });

  it('añade manifiesto, iconos y color de tema una sola vez', () => {
    setupPwa();
    setupPwa();

    expect(document.querySelectorAll('link[rel="manifest"]')).toHaveLength(1);
    expect(document.querySelectorAll('link[rel="apple-touch-icon"]')).toHaveLength(1);
    expect(document.querySelectorAll('link[rel="icon"]')).toHaveLength(1);
    expect(document.querySelectorAll('meta[name="theme-color"]')).toHaveLength(1);

    expect(document.querySelector('link[rel="manifest"]').href).toContain(
      'manifest.webmanifest'
    );
    expect(document.querySelector('link[rel="apple-touch-icon"]').href).toContain(
      'icons/apple-touch-icon.png'
    );
    expect(document.querySelector('link[rel="icon"]').href).toContain('icons/favicon-48.png');
    expect(document.querySelector('meta[name="theme-color"]').content).toBe('#111114');
  });

  it('no duplica etiquetas que ya existen', () => {
    const manifest = document.createElement('link');
    manifest.rel = 'manifest';
    manifest.href = 'ya-existe.webmanifest';
    document.head.appendChild(manifest);

    setupPwa();

    expect(document.querySelectorAll('link[rel="manifest"]')).toHaveLength(1);
    expect(document.querySelector('link[rel="manifest"]').href).toContain('ya-existe');
  });

  it('en desarrollo no registra el service worker', () => {
    const register = jest.fn();
    Object.defineProperty(window.navigator, 'serviceWorker', {
      value: { register },
      configurable: true,
    });

    setupPwa();
    expect(register).not.toHaveBeenCalled();
  });
});
