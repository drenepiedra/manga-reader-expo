import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Pdf from 'react-native-pdf';
import { readDocBytes } from '../importer';
import { toBase64 } from '../lib/bytes';
import { notify } from '../confirm';

export default function PdfView({ doc, t, initialPage = 0, onPageChange }) {
  const insets = useSafeAreaInsets();
  const startPage = useRef(Math.max(1, initialPage + 1)).current;
  const progressRef = useRef(onPageChange);
  progressRef.current = onPageChange;

  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [fileUri, setFileUri] = useState(null);
  const [page, setPage] = useState(startPage);
  const [numPages, setNumPages] = useState(0);

  const source = useMemo(
    () => (fileUri ? { uri: fileUri, cache: false } : null),
    [fileUri]
  );

  useEffect(() => {
    let active = true;
    setStatus('loading');
    setError('');

    (async () => {
      try {
        const bytes = await readDocBytes(doc, 0);
        const safeName = String(doc.fileName || 'documento.pdf').replace(/[^\w.\-]+/g, '_');
        const prefix = String(doc.id || 'doc').replace(/[^\w-]+/g, '_').slice(0, 48);
        const fileName = /\.pdf$/i.test(safeName) ? safeName : `${safeName}.pdf`;
        const directory = `${FileSystem.cacheDirectory}manga-reader-pdf/`;
        await FileSystem.makeDirectoryAsync(directory, { intermediates: true }).catch(() => {});
        const uri = `${directory}${prefix}-${fileName}`;
        await FileSystem.writeAsStringAsync(uri, toBase64(bytes), { encoding: 'base64' });

        if (active) {
          setFileUri(uri);
          setStatus('ready');
        }
      } catch (loadError) {
        if (active) {
          setError(loadError.message || 'No se pudo preparar el PDF.');
          setStatus('error');
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [doc.id]);

  const shareFallback = async () => {
    if (!fileUri) return;
    try {
      if (!(await Sharing.isAvailableAsync())) {
        notify(
          'No hay otro visor disponible',
          'Instala un visor de PDF en el dispositivo y vuelve a intentarlo.'
        );
        return;
      }
      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Abrir PDF',
        UTI: 'com.adobe.pdf',
      });
    } catch (shareError) {
      notify('No se pudo abrir el PDF', shareError.message || 'Inténtalo de nuevo.');
    }
  };

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <ActivityIndicator color={t.text} />
        <Text style={{ color: t.muted }}>Abriendo PDF…</Text>
      </View>
    );
  }

  if (status === 'error') {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 30,
          paddingBottom: 30 + insets.bottom,
        }}
      >
        <Ionicons name="alert-circle-outline" size={40} color={t.muted} />
        <Text
          style={{
            color: t.text,
            fontSize: 16,
            fontWeight: '700',
            marginTop: 12,
            textAlign: 'center',
          }}
        >
          No se pudo abrir el PDF
        </Text>
        <Text selectable style={{ color: t.muted, textAlign: 'center', marginTop: 6 }}>
          {error}
        </Text>
        {fileUri ? (
          <Pressable
            onPress={shareFallback}
            accessibilityRole="button"
            accessibilityLabel="Abrir PDF con otra aplicación"
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              borderWidth: 1,
              borderColor: t.line,
              paddingHorizontal: 16,
              paddingVertical: 10,
              borderRadius: 12,
              marginTop: 18,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Ionicons name="open-outline" size={18} color={t.text} />
            <Text style={{ color: t.text, fontSize: 14, fontWeight: '700' }}>
              Usar otro visor
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#2b2b2e' }}>
      <View style={{ flex: 1, marginBottom: insets.bottom }}>
        <Pdf
          source={source}
          page={startPage}
          horizontal
          enablePaging
          spacing={0}
          fitPolicy={0}
          minScale={1}
          maxScale={3}
          onLoadComplete={(numberOfPages) => {
            setNumPages(numberOfPages);
            progressRef.current?.(startPage - 1, numberOfPages);
          }}
          onPageChanged={(nextPage, numberOfPages) => {
            setPage(nextPage);
            setNumPages(numberOfPages);
            progressRef.current?.(nextPage - 1, numberOfPages);
          }}
          onError={(pdfError) => {
            setError(pdfError?.message || 'El visor no pudo mostrar el PDF.');
            setStatus('error');
          }}
          style={{ flex: 1, backgroundColor: '#2b2b2e' }}
        />
      </View>

      <View
        style={{
          position: 'absolute',
          alignSelf: 'center',
          bottom: 12 + insets.bottom,
          backgroundColor: 'rgba(20,20,22,0.78)',
          paddingHorizontal: 12,
          paddingVertical: 6,
          borderRadius: 999,
          pointerEvents: 'none',
        }}
      >
        <Text style={{ color: '#f5f5f7', fontSize: 12, fontWeight: '700' }}>
          {page} / {numPages || '—'}
        </Text>
      </View>
    </View>
  );
}
