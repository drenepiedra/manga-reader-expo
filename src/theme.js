export const THEMES = {
  light: {
    bg: '#ffffff',
    surface: '#f2f2f7',
    text: '#000000',
    muted: '#8e8e93',
    line: '#e5e5ea',
    accent: '#000000',
    accentText: '#ffffff',
  },
  dark: {
    bg: '#000000',
    surface: '#1c1c1e',
    text: '#f2f2f7',
    muted: '#8e8e93',
    line: '#2c2c2e',
    accent: '#f2f2f7',
    accentText: '#000000',
  },
};

export const getTheme = (scheme) => THEMES[scheme] || THEMES.light;
