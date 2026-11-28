import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { readDocBytes } from '../importer';
import { toBase64 } from '../lib/bytes';
import { notify } from '../confirm';

export default function PdfView({ doc, t }) {
  const [busy, setBusy] = useState(false);

  const openPdf = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const bytes = await readDocBytes(doc, 0);
      const safeName = String(doc.fileName || 'documento.pdf').replace(/[^\w.\-]+/g, '_');
      const fileName = /\.pdf$/i.test(safeName) ? safeName : `${safeName}.pdf`;
      const directory = `${FileSystem.cacheDirectory}manga-reader-open/`;
      await FileSystem.makeDirectoryAsync(directory, { intermediates: true }).catch(() => {});
      const uri = `${directory}${fileName}`;
      await FileSystem.writeAsStringAsync(uri, toBase64(bytes), { encoding: 'base64' });

      if (!(await Sharing.isAvailableAsync())) {
        notify(
          'No hay una app de PDF disponible',
          'Instala un visor de PDF en el dispositivo y vuelve a intentarlo.'
        );
        return;
      }

      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Abrir PDF',
        UTI: 'com.adobe.pdf',
      });
    } catch (error) {
      notify('No se pudo abrir el PDF', error.message || 'Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 28, alignItems: 'center', justifyContent: 'center', flexGrow: 1 }}
    >
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 18,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: t.surface,
          marginBottom: 16,
        }}
      >
        <Ionicons name="document-text-outline" size={34} color={t.text} />
      </View>
      <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', textAlign: 'center' }}>
        Visor de PDF del dispositivo
      </Text>
      <Text
        style={{
          color: t.muted,
          fontSize: 14,
          lineHeight: 21,
          textAlign: 'center',
          marginTop: 8,
          maxWidth: 340,
        }}
      >
        En el móvil, el PDF se abre con el visor que tengas instalado. La app lo prepara de forma
        temporal y lo comparte con la aplicación que elijas. El archivo no sale de tu dispositivo.
      </Text>

      <Pressable
        onPress={openPdf}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Abrir PDF con otra aplicación"
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          backgroundColor: t.text,
          paddingHorizontal: 20,
          paddingVertical: 12,
          borderRadius: 14,
          marginTop: 20,
          opacity: pressed || busy ? 0.7 : 1,
        })}
      >
        {busy ? (
          <ActivityIndicator size="small" color={t.bg} />
        ) : (
          <Ionicons name="open-outline" size={18} color={t.bg} />
        )}
        <Text style={{ color: t.bg, fontSize: 15, fontWeight: '700' }}>
          {busy ? 'Preparando…' : 'Abrir PDF'}
        </Text>
      </Pressable>

      <Text
        style={{
          color: t.muted,
          fontSize: 12,
          lineHeight: 18,
          textAlign: 'center',
          marginTop: 16,
          maxWidth: 340,
        }}
      >
        Si no tienes un visor instalado, puedes compartir el archivo con otra aplicación.
      </Text>
    </ScrollView>
  );
}
