import React from 'react';
import { View, Text, ScrollView, Pressable, Switch, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { confirmAction } from '../confirm';
import { FORMATS, SUPPORTED_LABEL } from '../format';
import { getReadingTheme } from '../lib/readingThemes';

function Segmented({ t, options, value, onChange }) {
  return (
    <View style={[styles.seg, { backgroundColor: t.bg }]}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: on }}
            style={[styles.segItem, on && { backgroundColor: t.surface }]}
          >
            <Text
              style={{
                color: on ? t.text : t.muted,
                fontWeight: on ? '600' : '400',
                fontSize: 13,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Row({ t, icon, label, children, last }) {
  return (
    <View
      style={[
        styles.row,
        !last && { borderBottomColor: t.line, borderBottomWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <View style={[styles.iconBox, { backgroundColor: t.text }]}>
        <Ionicons name={icon} size={16} color={t.bg} />
      </View>
      <Text style={[styles.rowLabel, { color: t.text }]}>{label}</Text>
      <View style={styles.rowRight}>{children}</View>
    </View>
  );
}

export default function SettingsScreen({ t, settings, onChange, onClearHistory, onOpenLegal }) {
  const reading = getReadingTheme(settings.readingTheme);
  const version = Constants.expoConfig?.version || '1.0.0';
  const insets = useSafeAreaInsets();

  const confirmClear = async () => {
    const ok = await confirmAction(
      'Borrar historial',
      'Se quitarán las lecturas recientes y las posiciones guardadas. Tus archivos importados se conservan.'
    );
    if (ok) onClearHistory();
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scroll, { paddingTop: Constants.statusBarHeight + 8 }]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { color: t.text }]}>Ajustes</Text>

      <Text style={[styles.group, { color: t.muted }]}>APARIENCIA</Text>
      <View style={[styles.card, { backgroundColor: t.surface }]}>
        <Row t={t} icon="contrast-outline" label="Tema" last>
          <Segmented
            t={t}
            value={settings.theme}
            onChange={(value) => onChange({ theme: value })}
            options={[
              { value: 'light', label: 'Claro' },
              { value: 'dark', label: 'Oscuro' },
              { value: 'system', label: 'Auto' },
            ]}
          />
        </Row>
      </View>

      <Text style={[styles.group, { color: t.muted }]}>LECTURA DE IMÁGENES</Text>
      <View style={[styles.card, { backgroundColor: t.surface }]}>
        <Row t={t} icon="albums-outline" label="Modo">
          <Segmented
            t={t}
            value={settings.mode}
            onChange={(value) => onChange({ mode: value })}
            options={[
              { value: 'vertical', label: 'Vertical' },
              { value: 'paged', label: 'Páginas' },
            ]}
          />
        </Row>
        <Row t={t} icon="swap-horizontal-outline" label="Dirección">
          <Segmented
            t={t}
            value={settings.direction}
            onChange={(value) => onChange({ direction: value })}
            options={[
              { value: 'ltr', label: 'Izq → Der' },
              { value: 'rtl', label: 'Der → Izq' },
            ]}
          />
        </Row>
        <Row t={t} icon="book-outline" label="Página doble" last>
          <Switch
            value={settings.doublePage}
            onValueChange={(value) => onChange({ doublePage: value })}
            trackColor={{ false: t.line, true: '#34c759' }}
            accessibilityLabel="Página doble"
          />
        </Row>
      </View>
      <Text style={[styles.note, { color: t.muted }]}>
        El modo, la dirección y la página doble se aplican a CBZ, CBR e imágenes en pantallas
        anchas. El zoom está disponible en el modo por páginas.
      </Text>

      <Text style={[styles.group, { color: t.muted }]}>DOCUMENTOS</Text>
      <View style={[styles.card, { backgroundColor: t.surface }]}>
        <Row t={t} icon="color-palette-outline" label="Tema de lectura">
          <Segmented
            t={t}
            value={settings.readingTheme}
            onChange={(value) => onChange({ readingTheme: value })}
            options={[
              { value: 'light', label: 'Claro' },
              { value: 'sepia', label: 'Sepia' },
              { value: 'dark', label: 'Oscuro' },
            ]}
          />
        </Row>
        <Row t={t} icon="text-outline" label="Tamaño de texto" last>
          <Segmented
            t={t}
            value={settings.fontScale}
            onChange={(value) => onChange({ fontScale: value })}
            options={[
              { value: 0.85, label: 'A−' },
              { value: 1, label: 'A' },
              { value: 1.15, label: 'A+' },
              { value: 1.3, label: 'A++' },
            ]}
          />
        </Row>
      </View>
      <View style={[styles.preview, { backgroundColor: reading.background }]}>
        <Text style={{ color: reading.text, fontSize: 15 * settings.fontScale, lineHeight: 22 * settings.fontScale }}>
          Así se verán tus EPUB, DOCX, DOC y TXT.
        </Text>
      </View>

      <Text style={[styles.group, { color: t.muted }]}>GENERAL</Text>
      <View style={[styles.card, { backgroundColor: t.surface }]}>
        <Row t={t} icon="sunny-outline" label="Pantalla siempre encendida">
          <Switch
            value={settings.keepAwake}
            onValueChange={(value) => onChange({ keepAwake: value })}
            trackColor={{ false: t.line, true: '#34c759' }}
            accessibilityLabel="Pantalla siempre encendida"
          />
        </Row>
        <Pressable
          onPress={confirmClear}
          accessibilityRole="button"
          accessibilityLabel="Borrar historial de lectura"
        >
          <Row t={t} icon="time-outline" label="Borrar historial de lectura" last>
            <Ionicons name="chevron-forward" size={18} color={t.muted} />
          </Row>
        </Pressable>
      </View>

      <Text style={[styles.group, { color: t.muted }]}>LEGAL</Text>
      <View style={[styles.card, { backgroundColor: t.surface }]}>
        <Pressable
          onPress={() => onOpenLegal('privacy')}
          accessibilityRole="button"
          accessibilityLabel="Abrir política de privacidad"
        >
          <Row t={t} icon="shield-checkmark-outline" label="Privacidad">
            <Ionicons name="chevron-forward" size={18} color={t.muted} />
          </Row>
        </Pressable>
        <Pressable
          onPress={() => onOpenLegal('terms')}
          accessibilityRole="button"
          accessibilityLabel="Abrir términos de uso"
        >
          <Row t={t} icon="document-text-outline" label="Términos de uso">
            <Ionicons name="chevron-forward" size={18} color={t.muted} />
          </Row>
        </Pressable>
        <Pressable
          onPress={() => onOpenLegal('support')}
          accessibilityRole="button"
          accessibilityLabel="Abrir soporte"
        >
          <Row t={t} icon="help-circle-outline" label="Soporte">
            <Ionicons name="chevron-forward" size={18} color={t.muted} />
          </Row>
        </Pressable>
        <Row t={t} icon="information-circle-outline" label="Versión" last>
          <Text style={{ color: t.muted, fontSize: 14 }}>{version}</Text>
        </Row>
      </View>
      <Text style={[styles.note, { color: t.muted }]}>
        La app no recopila datos personales. Toda la información se procesa y guarda en tu
        dispositivo.
      </Text>

      <Text style={[styles.group, { color: t.muted }]}>FORMATOS COMPATIBLES</Text>
      <View style={[styles.card, styles.formatsCard, { backgroundColor: t.surface }]}>
        <Text style={[styles.formatsText, { color: t.text }]}>{SUPPORTED_LABEL}</Text>
        <View style={styles.chips}>
          {Object.values(FORMATS).map((format) => (
            <Text
              key={format.label}
              style={[styles.chip, { backgroundColor: t.bg, color: t.muted }]}
            >
              {format.label}
            </Text>
          ))}
        </View>
        <Text style={[styles.note, { color: t.muted }]}>
          CBR se extrae con un motor RAR local. La compatibilidad depende de la versión del RAR; si
          un archivo no se abre, conviértelo a CBZ. Los CBR cifrados o divididos en partes no se
          admiten.
        </Text>
      </View>

      <Text style={[styles.note, { color: t.muted }]}>
        Los archivos se guardan en el almacenamiento local del dispositivo y nunca salen de él.
      </Text>
      <View style={{ height: 130 + insets.bottom }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 20 },
  title: { fontSize: 34, fontWeight: '700', letterSpacing: -0.5, marginBottom: 16 },
  group: { fontSize: 12, letterSpacing: 0.4, marginLeft: 14, marginBottom: 6, marginTop: 10 },
  card: { borderRadius: 18, overflow: 'hidden', marginBottom: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  iconBox: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontSize: 16, flexShrink: 1 },
  rowRight: { marginLeft: 'auto' },
  seg: { flexDirection: 'row', borderRadius: 10, padding: 2 },
  segItem: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  note: { fontSize: 12.5, lineHeight: 18, marginHorizontal: 14, marginTop: 8, marginBottom: 6 },
  preview: {
    marginHorizontal: 14,
    marginTop: 4,
    marginBottom: 8,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  formatsCard: { padding: 16, gap: 10 },
  formatsText: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
});
