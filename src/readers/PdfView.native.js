import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function PdfView({ t }) {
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
        Visor PDF en la web
      </Text>
      <Text style={{ color: t.muted, fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 8, maxWidth: 340 }}>
        En el móvil, abre este PDF con tu aplicación de PDF favorita. También puedes usar la versión
        web para leerlo dentro de la app.
      </Text>
    </ScrollView>
  );
}
