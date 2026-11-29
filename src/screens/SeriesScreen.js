import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Cover from '../components/Cover';
import IconButton from '../components/IconButton';
import { formatBytes, formatLabel } from '../format';
import { getSeriesInfo } from '../lib/comicInfo';

function volumeLabel(doc) {
  const info = getSeriesInfo(doc);
  if (info && info.number != null && info.number !== '') return `Vol. ${info.number}`;
  return doc.title;
}

function progressLabel(doc, progress) {
  const entry = progress[doc.id];
  if (!entry) return 'Sin empezar';
  if (entry.scroll != null) return `${Math.round(entry.scroll * 100)} % leído`;
  if (entry.total > 1) return `Pág. ${entry.page + 1} de ${entry.total}`;
  return 'Abierto';
}

export default function SeriesScreen({ t, title, docs, progress, onBack, onOpenDoc }) {
  const insets = useSafeAreaInsets();
  const sorted = [...docs].sort((a, b) => {
    const na = Number(getSeriesInfo(a)?.number);
    const nb = Number(getSeriesInfo(b)?.number);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return String(a.title).localeCompare(String(b.title), undefined, { numeric: true });
  });
  const writer = docs.find((doc) => doc.comic && doc.comic.writer)?.comic.writer;

  return (
    <View style={styles.flex}>
      <View
        style={[
          styles.header,
          { paddingTop: Constants.statusBarHeight + 8, backgroundColor: t.bg },
        ]}
      >
        <IconButton name="chevron-back" label="Volver" onPress={onBack} color={t.text} bg={t.surface} size={20} />
        <View style={styles.headerInfo}>
          <Text numberOfLines={1} style={[styles.headerTitle, { color: t.text }]}>
            {title}
          </Text>
          <Text style={[styles.headerSub, { color: t.muted }]}>
            {docs.length} {docs.length === 1 ? 'volumen' : 'volúmenes'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { backgroundColor: t.surface }]}>
          <Cover doc={sorted[0]} width={96} height={140} />
          <View style={styles.heroInfo}>
            <Text style={[styles.heroTitle, { color: t.text }]} numberOfLines={3}>
              {title}
            </Text>
            {writer ? (
              <Text style={[styles.heroSub, { color: t.muted }]} numberOfLines={1}>
                {writer}
              </Text>
            ) : null}
            <Text style={[styles.heroSub, { color: t.muted }]}>
              {docs.length} {docs.length === 1 ? 'archivo' : 'archivos'}
            </Text>
          </View>
        </View>

        <Text style={[styles.section, { color: t.text }]}>Volúmenes</Text>

        {sorted.map((doc) => (
          <Pressable
            key={doc.id}
            onPress={() => onOpenDoc(doc.id)}
            style={[styles.row, { borderBottomColor: t.line }]}
          >
            <Cover doc={doc} width={56} height={82} radius={8} />
            <View style={styles.rowInfo}>
              <Text numberOfLines={1} style={[styles.rowTitle, { color: t.text }]}>
                {volumeLabel(doc)}
                {doc.comic && doc.comic.title ? ` · ${doc.comic.title}` : ''}
              </Text>
              <Text numberOfLines={1} style={[styles.rowSub, { color: t.muted }]}>
                {formatLabel(doc.format)} · {formatBytes(doc.size)}
              </Text>
              <Text style={[styles.rowSub, { color: t.muted }]}>
                {progressLabel(doc, progress)}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={t.muted} />
          </Pressable>
        ))}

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
  headerInfo: { flex: 1 },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  headerSub: { fontSize: 11, marginTop: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: 20 },
  hero: {
    flexDirection: 'row',
    gap: 14,
    padding: 14,
    borderRadius: 18,
    marginBottom: 22,
    alignItems: 'center',
  },
  heroInfo: { flex: 1, gap: 4 },
  heroTitle: { fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
  heroSub: { fontSize: 13 },
  section: { fontSize: 20, fontWeight: '700', marginBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowInfo: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  rowSub: { fontSize: 12 },
});
