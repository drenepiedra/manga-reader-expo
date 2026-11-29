import React from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import legal from '../legalContent.json';
import IconButton from '../components/IconButton';
import { notify } from '../confirm';

export default function LegalScreen({ t, section = 'privacy', onBack }) {
  const insets = useSafeAreaInsets();
  const document = legal[section] || legal.privacy;
  const version = Constants.expoConfig?.version || '1.0.0';

  const sendEmail = async () => {
    try {
      await Linking.openURL(`mailto:${legal.contactEmail}`);
    } catch (error) {
      notify('No se pudo abrir el correo', `Escríbenos a ${legal.contactEmail}.`);
    }
  };

  const openPublicPage = async () => {
    const url = `${legal.publicBaseUrl}/${section}.html`;
    try {
      await Linking.openURL(url);
    } catch (error) {
      notify('No se pudo abrir el navegador', url);
    }
  };

  return (
    <View style={styles.flex}>
      <View
        style={[
          styles.header,
          { paddingTop: Constants.statusBarHeight + 8, backgroundColor: t.bg },
        ]}
      >
        <IconButton name="chevron-back" label="Volver" onPress={onBack} color={t.text} bg={t.surface} size={20} />
        <Text numberOfLines={1} style={[styles.headerTitle, { color: t.text }]}>
          {document.title}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: t.text }]}>{document.title}</Text>
        <Text style={[styles.meta, { color: t.muted }]}>
          Entrada en vigor: {legal.effectiveDate} · {legal.appName} {version}
        </Text>
        <Text style={[styles.intro, { color: t.text }]}>{document.intro}</Text>

        <View style={[styles.notice, { backgroundColor: t.surface }]}>
          <Ionicons name="shield-checkmark-outline" size={18} color={t.text} />
          <Text style={[styles.noticeText, { color: t.muted }]}>
            Esta información está disponible sin conexión dentro de la app. La misma política se
            publica en la página legal de la aplicación para las tiendas.
          </Text>
          <Pressable
            onPress={openPublicPage}
            accessibilityRole="button"
            accessibilityLabel="Abrir la versión pública en el navegador"
            style={({ pressed }) => [
              styles.publicBtn,
              { backgroundColor: t.bg, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Ionicons name="open-outline" size={15} color={t.text} />
            <Text style={[styles.publicText, { color: t.text }]}>Ver en el navegador</Text>
          </Pressable>
        </View>

        {document.sections.map((item) => (
          <View key={item.heading} style={styles.section}>
            <Text style={[styles.heading, { color: t.text }]}>{item.heading}</Text>
            <Text selectable style={[styles.body, { color: t.text }]}>
              {item.body}
            </Text>
          </View>
        ))}

        <View style={[styles.contact, { backgroundColor: t.surface }]}>
          <Text style={[styles.heading, { color: t.text }]}>Contacto</Text>
          <Text selectable style={[styles.body, { color: t.text }]}>
            {legal.contactEmail}
          </Text>
          <Pressable
            onPress={sendEmail}
            accessibilityRole="button"
            accessibilityLabel="Enviar correo a soporte"
            style={({ pressed }) => [
              styles.emailBtn,
              { backgroundColor: t.text, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Ionicons name="mail-outline" size={17} color={t.bg} />
            <Text style={[styles.emailText, { color: t.bg }]}>Escribir a soporte</Text>
          </Pressable>
        </View>

        <Text style={[styles.footer, { color: t.muted }]}>
          {legal.appName} · {legal.developer}
        </Text>
        <View style={{ height: 40 + insets.bottom }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  headerTitle: { fontSize: 16, fontWeight: '700', flex: 1, textAlign: 'center' },
  scroll: { paddingHorizontal: 20, paddingBottom: 20 },
  title: { fontSize: 30, fontWeight: '700', letterSpacing: -0.5, marginBottom: 4 },
  meta: { fontSize: 12, marginBottom: 14 },
  intro: { fontSize: 15.5, lineHeight: 23, marginBottom: 16 },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
  },
  noticeText: { fontSize: 12.5, lineHeight: 18, flex: 1 },
  publicBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    marginLeft: 2,
  },
  publicText: { fontSize: 12, fontWeight: '700' },
  section: { paddingTop: 16 },
  heading: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  body: { fontSize: 14.5, lineHeight: 22 },
  contact: { borderRadius: 16, padding: 16, marginTop: 22, gap: 6 },
  emailBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    marginTop: 8,
  },
  emailText: { fontSize: 13.5, fontWeight: '700' },
  footer: { fontSize: 12, textAlign: 'center', marginTop: 22 },
});
