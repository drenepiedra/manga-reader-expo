import { THEMES, getTheme } from '../src/theme';
import { FONT_SCALES, READING_THEMES, getReadingTheme } from '../src/lib/readingThemes';

describe('temas', () => {
  it('getTheme devuelve el tema pedido y cae en claro', () => {
    expect(getTheme('dark')).toBe(THEMES.dark);
    expect(getTheme('light')).toBe(THEMES.light);
    expect(getTheme('inexistente')).toBe(THEMES.light);
    expect(getTheme(undefined)).toBe(THEMES.light);
  });

  it('cada tema define todos los colores usados por la interfaz', () => {
    const keys = ['bg', 'surface', 'text', 'muted', 'line', 'accent', 'accentText'];
    for (const theme of Object.values(THEMES)) {
      for (const key of keys) {
        expect(typeof theme[key]).toBe('string');
        expect(theme[key]).not.toBe('');
      }
    }
  });

  it('los temas de lectura tienen fondo, texto, enlace y mute', () => {
    for (const theme of Object.values(READING_THEMES)) {
      expect(theme).toEqual(
        expect.objectContaining({
          background: expect.any(String),
          text: expect.any(String),
          link: expect.any(String),
          muted: expect.any(String),
        })
      );
    }
  });

  it('getReadingTheme cae en claro y conserva las claves', () => {
    expect(getReadingTheme('sepia')).toBe(READING_THEMES.sepia);
    expect(getReadingTheme('dark')).toBe(READING_THEMES.dark);
    expect(getReadingTheme('otro')).toBe(READING_THEMES.light);
    expect(getReadingTheme(null)).toBe(READING_THEMES.light);
  });

  it('las escalas de fuente están ordenadas y son razonables', () => {
    expect(FONT_SCALES.length).toBeGreaterThanOrEqual(3);
    expect([...FONT_SCALES].sort((a, b) => a - b)).toEqual(FONT_SCALES);
    expect(FONT_SCALES).toContain(1);
    expect(Math.min(...FONT_SCALES)).toBeGreaterThan(0.5);
    expect(Math.max(...FONT_SCALES)).toBeLessThan(2);
  });
});
