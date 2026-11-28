export const READING_THEMES = {
  light: {
    background: '#ffffff',
    text: '#1c1c1e',
    link: '#0a58ca',
    muted: '#5c5c61',
  },
  sepia: {
    background: '#f4ecd8',
    text: '#3b2f2a',
    link: '#8a5a2b',
    muted: '#7a6a58',
  },
  dark: {
    background: '#121214',
    text: '#e6e6ea',
    link: '#8ab4f8',
    muted: '#a0a0a8',
  },
};

export const FONT_SCALES = [0.85, 1, 1.15, 1.3];

export function getReadingTheme(key) {
  return READING_THEMES[key] || READING_THEMES.light;
}
