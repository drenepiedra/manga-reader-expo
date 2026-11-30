import * as DocumentPicker from 'expo-document-picker';
import { Platform } from 'react-native';
import { bytesFromUri } from './fileStore';

export async function pickLocalFiles({ multiple = true } = {}) {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    multiple,
    // En Android evitamos la copia previa a caché: DocumentPicker la hace en
    // el hilo principal y congela la app con archivos grandes (CBR de 100-200 MB).
    // Copiamos después directamente desde la URI original, en segundo plano.
    copyToCacheDirectory: Platform.OS !== 'android',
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
