import * as DocumentPicker from 'expo-document-picker';
import { bytesFromUri } from './fileStore';

export async function pickLocalFiles({ multiple = true } = {}) {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    multiple,
    copyToCacheDirectory: true,
  });

  if (result.canceled) return [];

  return (result.assets || []).map((asset) => ({
    name: asset.name,
    size: asset.size || 0,
    mime: asset.mimeType || '',
    uri: asset.uri,
    read: () => bytesFromUri(asset.uri),
  }));
}
