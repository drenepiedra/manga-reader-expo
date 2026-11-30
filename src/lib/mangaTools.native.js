import { requireNativeModule } from 'expo-modules-core';

let tools = null;
try {
  tools = requireNativeModule('MangaTools');
} catch (error) {
  tools = null;
}

export function localPath(path) {
  return String(path || '').replace(/^file:\/\//i, '');
}

export function fileUri(path) {
  const value = String(path || '');
  if (!value) return '';
  return value.startsWith('file://') ? value : `file://${value}`;
}

export default tools;
