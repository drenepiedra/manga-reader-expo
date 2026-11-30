/**
 * Configuración de pruebas de Manga Reader.
 *
 * - `jest-expo` aporta el preset oficial de Expo/React Native (Babel, mocks de
 *   assets, resolución de plataformas .native.js, etc.).
 * - Los tests viven en `__tests__/` y usan el sufijo `.test.js`.
 * - La plataforma por defecto es iOS/native; los módulos con variante web se
 *   prueban aparte con `npm run test:web`.
 */
module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/__tests__/**/*.test.js'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/__tests__/web/'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  clearMocks: true,
  restoreMocks: true,
  collectCoverageFrom: [
    'App.js',
    'src/**/*.js',
    '!src/**/*.native.js',
    '!src/**/*.web.js',
    '!src/lib/rar/**',
    '!src/lib/unrarEngine.native.js',
  ],
  coveragePathIgnorePatterns: ['/node_modules/', '/__tests__/'],
  moduleFileExtensions: ['js', 'jsx', 'json', 'node'],
};
