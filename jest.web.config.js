/**
 * Pruebas de la variante web (jsdom). Se ejecutan aparte porque necesitan
 * `window`, `document`, `URL.createObjectURL`, etc.
 */
module.exports = {
  preset: 'jest-expo/web',
  testMatch: ['<rootDir>/__tests__/web/**/*.test.js'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  clearMocks: true,
  restoreMocks: true,
  moduleFileExtensions: ['web.js', 'js', 'jsx', 'json', 'node'],
};
