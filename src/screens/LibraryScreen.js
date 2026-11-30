import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Cover from '../components/Cover';
import DropZone from '../components/DropZone';
import Sheet from '../components/Sheet';
import { confirmAction } from '../confirm';
import { formatBytes, formatLabel } from '../format';
import { getSeriesInfo, seriesKey } from '../lib/comicInfo';
import { formatDate, getRecent, timeAgo } from '../utils';

const COLUMNS = 3;

const SORTS = [
  { key: 'recent', label: 'Recientes' },
  { key: 'title', label: 'Título A-Z' },
  { key: 'size', label: 'Tamaño' },
  { key: 'format', label: 'Formato' },
];

const FORMAT_FILTERS = [
  { key: 'comics', label: 'Cómics', formats: ['cbz', 'cbr'] },
  { key: 'pdf', label: 'PDF', formats: ['pdf'] },
  { key: 'epub', label: 'EPUB', formats: ['epub'] },
  { key: 'docs', label: 'Docs', formats: ['docx', 'doc', 'txt'] },
  { key: 'images', label: 'Imágenes', formats: ['images'] },
];

const FORMAT_CHIPS = ['PDF', 'EPUB', 'DOCX', 'DOC', 'TXT', 'CBZ', 'CBR', 'Imágenes'];

// Se conserva durante la sesión para no perder filtros al entrar y salir de un lector.
const LIBRARY_UI = { filter: 'all', sort: 'recent', groupSeries: true };

function SheetRow({ t, icon, label, value, onPress, right, danger, last }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.sheetRow,
        !last && { borderBottomColor: t.line, borderBottomWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <Ionicons name={icon} size={20} color={danger ? '#ff453a' : t.text} />
      <Text
        numberOfLines={1}
        style={[styles.sheetLabel, { color: danger ? '#ff453a' : t.text }]}
      >
        {label}
      </Text>
      {value ? (
        <Text style={[styles.sheetValue, { color: t.muted }]} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {right || null}
    </Pressable>
  );
}

function InfoRow({ t, label, value }) {
  if (!value) return null;
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: t.muted }]}>{label}</Text>
      <Text selectable style={[styles.infoValue, { color: t.text }]}>
        {value}
      </Text>
    </View>
  );
}

function entryPercent(entry) {
  if (!entry) return 0;
  if (entry.scroll != null) return Math.round(entry.scroll * 100);
  if (entry.total > 1) return Math.round(((entry.page + 1) / entry.total) * 100);
  return 0;
}

function entryLabel(entry) {
  if (!entry) return 'Sin empezar';
  if (entry.scroll != null) return `${Math.round(entry.scroll * 100)} % leído`;
  if (entry.total > 1) return `Pág. ${entry.page + 1} de ${entry.total}`;
  return 'Abierto';
}

function docMeta(doc) {
  const info = getSeriesInfo(doc);
  if (info && info.series) {
    return info.number != null && info.number !== ''
      ? `${info.series} · Vol. ${info.number}`
      : info.series;
  }
  return `${formatLabel(doc.format)} · ${formatBytes(doc.size)}`;
}

function documentLabel(doc) {
  if (doc.comic && doc.comic.title) return doc.comic.title;
  return doc.title;
}

export default function LibraryScreen({
  t,
  docs,
  progress,
  collections = [],
  importing,
  onImport,
  onDropFiles,
  onOpenDoc,
  onOpenSeries,
  onRemoveDoc,
  onRemoveDocs,
  onUpdateDoc,
  onCreateCollection,
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [filter, setFilterState] = useState(LIBRARY_UI.filter);
  const [sort, setSortState] = useState(LIBRARY_UI.sort);
  const [groupSeries, setGroupSeriesState] = useState(LIBRARY_UI.groupSeries);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [sheet, setSheetState] = useState(null);
  const sheetRef = useRef(sheet);
  const sheetTimer = useRef(null);
  const [newCollection, setNewCollection] = useState('');

  sheetRef.current = sheet;

  // Al pasar de un modal a otro, esperamos a que termine la animación de
  // cierre antes de abrir el siguiente para que no se superpongan.
  const setSheet = (next) => {
    if (sheetTimer.current) {
      clearTimeout(sheetTimer.current);
      sheetTimer.current = null;
    }
    if (next && sheetRef.current) {
      setSheetState(null);
      sheetTimer.current = setTimeout(() => {
        sheetTimer.current = null;
        setSheetState(next);
      }, 200);
    } else {
      setSheetState(next);
    }
  };

  useEffect(
    () => () => {
      if (sheetTimer.current) clearTimeout(sheetTimer.current);
    },
    []
  );

  const setFilter = (value) => {
    LIBRARY_UI.filter = value;
    setFilterState(value);
  };
  const setSort = (value) => {
    LIBRARY_UI.sort = value;
    setSortState(value);
  };
  const setGroupSeries = (value) => {
    const next = typeof value === 'function' ? value(LIBRARY_UI.groupSeries) : value;
    LIBRARY_UI.groupSeries = next;
    setGroupSeriesState(next);
  };

  const recent = useMemo(() => getRecent(progress, docs), [progress, docs]);
  const latest = recent[0];
  const others = recent.slice(1, 11);
  const itemW = (width - 40 - 12 * (COLUMNS - 1)) / COLUMNS;

  const filters = useMemo(
    () => [
      { key: 'all', label: 'Todos' },
      { key: 'favorites', label: 'Favoritos', icon: 'heart' },
      ...FORMAT_FILTERS,
      ...collections.map((collection) => ({
        key: `collection:${collection.id}`,
        label: collection.name,
        icon: 'folder-outline',
      })),
    ],
    [collections]
  );

  const visibleDocs = useMemo(() => {
    const term = query.trim().toLowerCase();
    const formatSet = FORMAT_FILTERS.find((item) => item.key === filter)?.formats;

    const matchesFilter = (doc) => {
      if (filter === 'all') return true;
      if (filter === 'favorites') return Boolean(doc.favorite);
      if (filter.startsWith('collection:')) {
        return doc.collectionId === filter.slice('collection:'.length);
      }
      return formatSet ? formatSet.includes(doc.format) : true;
    };

    const matchesSearch = (doc) => {
      if (!term) return true;
      const comic = doc.comic || {};
      return (
        String(doc.title || '').toLowerCase().includes(term) ||
        String(doc.fileName || '').toLowerCase().includes(term) ||
        String(comic.series || '').toLowerCase().includes(term) ||
        String(comic.writer || '').toLowerCase().includes(term)
      );
    };

    return docs.filter((doc) => matchesFilter(doc) && matchesSearch(doc));
  }, [docs, filter, query]);

  const sortedDocs = useMemo(() => {
    const list = [...visibleDocs];
    list.sort((a, b) => {
      if (sort === 'title') {
        return String(a.title).localeCompare(String(b.title), undefined, { numeric: true });
      }
      if (sort === 'size') return (b.size || 0) - (a.size || 0);
      if (sort === 'format') {
        return (
          String(a.format).localeCompare(String(b.format)) ||
          String(a.title).localeCompare(String(b.title), undefined, { numeric: true })
        );
      }
      return (b.addedAt || 0) - (a.addedAt || 0);
    });
    return list;
  }, [visibleDocs, sort]);

  const entries = useMemo(() => {
    if (!groupSeries) return sortedDocs.map((doc) => ({ type: 'doc', doc }));

    const order = new Map(sortedDocs.map((doc, index) => [doc.id, index]));
    const groups = new Map();
    const single = [];

    for (const doc of sortedDocs) {
      const info = getSeriesInfo(doc);
      if (!info || !info.series) {
        single.push({ type: 'doc', doc });
        continue;
      }
      const key = seriesKey(info.series);
      if (!groups.has(key)) {
        groups.set(key, { type: 'series', key, series: info.series, docs: [] });
      }
      groups.get(key).docs.push(doc);
    }

    const result = [...single];
    for (const group of groups.values()) {
      if (group.docs.length > 1) result.push(group);
      else result.push({ type: 'doc', doc: group.docs[0] });
    }

    result.sort((a, b) => {
      const indexA =
        a.type === 'doc'
          ? order.get(a.doc.id)
          : Math.min(...a.docs.map((doc) => order.get(doc.id)));
      const indexB =
        b.type === 'doc'
          ? order.get(b.doc.id)
          : Math.min(...b.docs.map((doc) => order.get(doc.id)));
      return indexA - indexB;
    });
    return result;
  }, [sortedDocs, groupSeries]);

  const activeDoc = sheet && sheet.doc ? docs.find((doc) => doc.id === sheet.doc.id) || sheet.doc : null;
  const collectionName = activeDoc
    ? collections.find((collection) => collection.id === activeDoc.collectionId)?.name || 'Sin colección'
    : '';

  const toggleSelected = (id) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleGroupSelected = (group) => {
    const allSelected = group.docs.every((doc) => selected.has(doc.id));
    setSelected((current) => {
      const next = new Set(current);
      for (const doc of group.docs) {
        if (allSelected) next.delete(doc.id);
        else next.add(doc.id);
      }
      return next;
    });
  };

  const exitSelection = () => {
    setSelectMode(false);
    setSelected(new Set());
  };

  const deleteSelected = async () => {
    if (!selected.size) return;
    const ok = await confirmAction(
      'Eliminar archivos',
      `Se eliminarán ${selected.size} archivo(s) de la app. Los archivos originales de tu dispositivo no se borran.`
    );
    if (!ok) return;
    await onRemoveDocs([...selected]);
    exitSelection();
  };

  const changeFilter = (key) => {
    setFilter(key);
    setSelectMode(false);
    setSelected(new Set());
  };

  const askRemoveDoc = async (doc) => {
    setSheet(null);
    const ok = await confirmAction(
      'Quitar de la biblioteca',
      `"${doc.title}" se eliminará de la app. El archivo original de tu dispositivo no se borra.`
    );
    if (ok) onRemoveDoc(doc.id);
  };

  const importButton = (
    <Pressable
      onPress={onImport}
      disabled={importing}
      accessibilityRole="button"
      accessibilityLabel="Importar archivos"
      style={({ pressed }) => [
        styles.importBtn,
        { backgroundColor: t.accent, opacity: pressed || importing ? 0.7 : 1 },
      ]}
    >
      {importing ? (
        <ActivityIndicator size="small" color={t.accentText} />
      ) : (
        <Ionicons name="add" size={18} color={t.accentText} />
      )}
      <Text style={[styles.importText, { color: t.accentText }]}>
        {importing ? 'Importando…' : 'Importar'}
      </Text>
    </Pressable>
  );

  const renderDocCard = (doc) => {
    const isSelected = selected.has(doc.id);
    return (
      <View key={doc.id} style={{ width: itemW }}>
        <View style={{ position: 'relative' }}>
          <Pressable
            onPress={() => (selectMode ? toggleSelected(doc.id) : onOpenDoc(doc.id))}
            onLongPress={() => {
              if (!selectMode) setSheet({ type: 'actions', doc });
            }}
            accessibilityRole="button"
            accessibilityLabel={
              selectMode
                ? `${isSelected ? 'Deseleccionar' : 'Seleccionar'} ${documentLabel(doc)}`
                : `Abrir ${documentLabel(doc)}`
            }
            accessibilityHint={docMeta(doc)}
            accessibilityState={selectMode ? { selected: isSelected } : undefined}
            style={{ width: itemW }}
          >
            <View style={{ height: itemW * 1.5 }}>
              <Cover doc={doc} width={itemW} height={itemW * 1.5} />

              {selectMode ? (
                <View
                  style={[
                    styles.check,
                    {
                      borderColor: isSelected ? t.text : 'rgba(255,255,255,0.85)',
                      backgroundColor: isSelected ? t.text : 'rgba(0,0,0,0.35)',
                    },
                  ]}
                >
                  {isSelected ? <Ionicons name="checkmark" size={16} color={t.bg} /> : null}
                </View>
              ) : null}

              {!selectMode && doc.favorite ? (
                <View style={styles.favBadge}>
                  <Ionicons name="heart" size={12} color="#ff453a" />
                </View>
              ) : null}
            </View>

            <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>
              {documentLabel(doc)}
            </Text>
            <Text style={[styles.meta, { color: t.muted }]} numberOfLines={1}>
              {docMeta(doc)}
            </Text>
          </Pressable>

          {!selectMode ? (
            <Pressable
              onPress={() => setSheet({ type: 'actions', doc })}
              accessibilityRole="button"
              accessibilityLabel={`Opciones de ${documentLabel(doc)}`}
              hitSlop={8}
              style={styles.menuBtn}
            >
              <Ionicons name="ellipsis-horizontal" size={14} color="#ffffff" />
            </Pressable>
          ) : null}
        </View>
      </View>
    );
  };

  const renderSeriesCard = (group) => {
    const allSelected = group.docs.every((doc) => selected.has(doc.id));
    return (
      <Pressable
        key={`series-${group.key}`}
        onPress={() =>
          selectMode ? toggleGroupSelected(group) : onOpenSeries(group.series)
        }
        accessibilityRole="button"
        accessibilityLabel={
          selectMode
            ? `${allSelected ? 'Deseleccionar' : 'Seleccionar'} la serie ${group.series}`
            : `Abrir la serie ${group.series}`
        }
        accessibilityHint={`${group.docs.length} volúmenes`}
        accessibilityState={selectMode ? { selected: allSelected } : undefined}
        style={{ width: itemW }}
      >
        <View style={{ height: itemW * 1.5 }}>
          <View style={[styles.stackBack, { backgroundColor: t.line }]} />
          <View style={[styles.stackMid, { backgroundColor: t.surface }]} />
          <Cover doc={group.docs[0]} width={itemW} height={itemW * 1.5} />

          {selectMode ? (
            <View
              style={[
                styles.check,
                {
                  borderColor: allSelected ? t.text : 'rgba(255,255,255,0.85)',
                  backgroundColor: allSelected ? t.text : 'rgba(0,0,0,0.35)',
                },
              ]}
            >
              {allSelected ? <Ionicons name="checkmark" size={16} color={t.bg} /> : null}
            </View>
          ) : null}

          <View style={[styles.countBadge, { backgroundColor: t.text }]}>
            <Text style={[styles.countText, { color: t.bg }]}>{group.docs.length}</Text>
          </View>
        </View>

        <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>
          {group.series}
        </Text>
        <Text style={[styles.meta, { color: t.muted }]} numberOfLines={1}>
          {group.docs.length} volúmenes
        </Text>
      </Pressable>
    );
  };

  const showContinue = latest && !query && filter === 'all' && !selectMode;
  const showRecents = others.length > 0 && !query && filter === 'all' && !selectMode;
  const percent = latest ? entryPercent(progress[latest.docId]) : 0;
  const sortLabel = SORTS.find((item) => item.key === sort)?.label || 'Recientes';

  return (
    <DropZone onFiles={onDropFiles}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scroll, { paddingTop: Constants.statusBarHeight + 8 }]}
        showsVerticalScrollIndicator={false}
      >
        {selectMode ? (
          <View style={styles.headerRow}>
            <Pressable
              onPress={exitSelection}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Cancelar selección"
            >
              <Text style={[styles.headerAction, { color: t.muted }]}>Cancelar</Text>
            </Pressable>
            <Text style={[styles.selectionTitle, { color: t.text }]}>
              {selected.size} seleccionado{selected.size === 1 ? '' : 's'}
            </Text>
            <Pressable
              onPress={deleteSelected}
              disabled={!selected.size}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Eliminar archivos seleccionados"
            >
              <Text
                style={[
                  styles.headerAction,
                  { color: selected.size ? '#ff453a' : t.muted, fontWeight: '700' },
                ]}
              >
                Eliminar
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: t.text }]}>Biblioteca</Text>
            <View style={styles.headerActions}>
              <Pressable
                onPress={() => setSheet({ type: 'menu' })}
                accessibilityRole="button"
                accessibilityLabel="Opciones de biblioteca"
                style={[styles.circleBtn, { backgroundColor: t.surface }]}
                hitSlop={6}
              >
                <Ionicons name="ellipsis-horizontal" size={18} color={t.text} />
              </Pressable>
              {docs.length > 0 ? importButton : null}
            </View>
          </View>
        )}

        <Text style={[styles.hint, { color: t.muted }]}>
          PDF, EPUB, DOCX, DOC, TXT, CBZ, CBR e imágenes · también puedes arrastrarlos aquí.
        </Text>

        {docs.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: t.surface }]}>
            <View style={[styles.emptyIcon, { backgroundColor: t.bg }]}>
              <Ionicons name="folder-open-outline" size={36} color={t.text} />
            </View>
            <Text style={[styles.emptyTitle, { color: t.text }]}>Tu biblioteca está vacía</Text>
            <Text style={[styles.emptyText, { color: t.muted }]}>
              Elige uno o varios archivos de tu dispositivo. Los CBR se abren enteros y las
              imágenes seleccionadas se agrupan en un solo manga.
            </Text>
            {importButton}
            <View style={styles.chips}>
              {FORMAT_CHIPS.map((label) => (
                <Text key={label} style={[styles.chip, { backgroundColor: t.bg, color: t.muted }]}>
                  {label}
                </Text>
              ))}
            </View>
          </View>
        ) : (
          <>
            <View style={[styles.search, { backgroundColor: t.surface }]}>
              <Ionicons name="search" size={18} color={t.muted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar por título, serie o autor"
                placeholderTextColor={t.muted}
                style={[styles.input, { color: t.text }]}
              />
              {query ? (
                <Pressable onPress={() => setQuery('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={17} color={t.muted} />
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filtersRow}
              style={styles.filtersScroll}
            >
              {filters.map((item) => {
                const active = filter === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => changeFilter(item.key)}
                    accessibilityRole="button"
                    accessibilityLabel={`Filtrar: ${item.label}`}
                    style={[
                      styles.filterChip,
                      { backgroundColor: active ? t.text : t.surface },
                    ]}
                  >
                    {item.icon ? (
                      <Ionicons
                        name={item.icon}
                        size={13}
                        color={active ? t.bg : t.muted}
                      />
                    ) : null}
                    <Text
                      style={[
                        styles.filterText,
                        { color: active ? t.bg : t.muted },
                      ]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {showContinue ? (
              <Pressable
                onPress={() => onOpenDoc(latest.doc.id)}
                accessibilityRole="button"
                accessibilityLabel={`Continuar leyendo ${documentLabel(latest.doc)}`}
                accessibilityHint={entryLabel(progress[latest.docId])}
                style={[styles.continue, { backgroundColor: t.surface }]}
              >
                <Cover doc={latest.doc} width={90} height={128} />
                <View style={styles.continueInfo}>
                  <View>
                    <Text style={[styles.eyebrow, { color: t.muted }]}>
                      SEGUIR LEYENDO · {timeAgo(latest.updatedAt).toUpperCase()}
                    </Text>
                    <Text style={[styles.h2, { color: t.text }]} numberOfLines={1}>
                      {documentLabel(latest.doc)}
                    </Text>
                    <Text style={[styles.sub, { color: t.muted }]} numberOfLines={1}>
                      {entryLabel(progress[latest.docId])}
                    </Text>
                  </View>
                  {percent > 0 ? (
                    <View style={[styles.bar, { backgroundColor: t.line }]}>
                      <View
                        style={[
                          styles.barFill,
                          { backgroundColor: t.accent, width: `${Math.min(100, percent)}%` },
                        ]}
                      />
                    </View>
                  ) : null}
                  <View style={[styles.playBtn, { backgroundColor: t.accent }]}>
                    <Ionicons name="play" size={14} color={t.accentText} />
                    <Text style={[styles.playText, { color: t.accentText }]}>Continuar</Text>
                  </View>
                </View>
              </Pressable>
            ) : null}

            {showRecents ? (
              <>
                <View style={styles.sectionHead}>
                  <Text style={[styles.h3, { color: t.text }]}>Recientes</Text>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.recentRow}
                  style={styles.recentScroll}
                >
                  {others.map((item) => (
                    <Pressable
                      key={item.docId}
                      onPress={() => onOpenDoc(item.doc.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Abrir ${documentLabel(item.doc)}`}
                      style={styles.recentItem}
                    >
                      <Cover doc={item.doc} width={100} height={150} />
                      <Text style={[styles.name, { color: t.text }]} numberOfLines={1}>
                        {documentLabel(item.doc)}
                      </Text>
                      <Text style={[styles.meta, { color: t.muted }]}>
                        {timeAgo(item.updatedAt)}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            ) : null}

            <View style={styles.sectionHead}>
              <View>
                <Text style={[styles.h3, { color: t.text }]}>Mi biblioteca</Text>
                <Text style={[styles.meta, { color: t.muted }]}>
                  {visibleDocs.length} {visibleDocs.length === 1 ? 'archivo' : 'archivos'}
                </Text>
              </View>
              <View style={styles.toolsRow}>
                <Pressable
                  onPress={() => setSheet({ type: 'sort' })}
                  accessibilityRole="button"
                  accessibilityLabel="Ordenar biblioteca"
                  style={[styles.tool, { backgroundColor: t.surface }]}
                >
                  <Ionicons name="swap-vertical-outline" size={13} color={t.muted} />
                  <Text style={[styles.toolText, { color: t.muted }]}>{sortLabel}</Text>
                </Pressable>
                <Pressable
                  onPress={() => setGroupSeries((value) => !value)}
                  accessibilityRole="button"
                  accessibilityLabel="Agrupar por series"
                  accessibilityState={{ selected: groupSeries }}
                  style={[
                    styles.tool,
                    { backgroundColor: groupSeries ? t.text : t.surface },
                  ]}
                >
                  <Ionicons
                    name="layers-outline"
                    size={13}
                    color={groupSeries ? t.bg : t.muted}
                  />
                  <Text
                    style={[styles.toolText, { color: groupSeries ? t.bg : t.muted }]}
                  >
                    Series
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.grid}>
              {entries.map((entry) =>
                entry.type === 'series'
                  ? renderSeriesCard(entry)
                  : renderDocCard(entry.doc)
              )}
            </View>

            {entries.length === 0 ? (
              <View style={styles.noResults}>
                <Text style={[styles.sub, { color: t.muted }]}>Sin resultados</Text>
                <Pressable
                  onPress={() => {
                    setQuery('');
                    changeFilter('all');
                  }}
                  style={[styles.clearBtn, { backgroundColor: t.surface }]}
                >
                  <Text style={[styles.clearText, { color: t.text }]}>Limpiar filtros</Text>
                </Pressable>
              </View>
            ) : null}
          </>
        )}

        <View style={{ height: 130 + insets.bottom }} />
      </ScrollView>

      <Sheet
        visible={sheet?.type === 'menu'}
        onClose={() => setSheet(null)}
        t={t}
        title="Biblioteca"
      >
        <SheetRow
          t={t}
          icon="swap-vertical-outline"
          label="Ordenar"
          value={sortLabel}
          onPress={() => setSheet({ type: 'sort' })}
        />
        <SheetRow
          t={t}
          icon="layers-outline"
          label="Agrupar por series"
          onPress={() => setGroupSeries((value) => !value)}
          right={
            <View style={{ pointerEvents: 'none' }}>
              <Switch
                value={groupSeries}
                trackColor={{ false: t.line, true: '#34c759' }}
              />
            </View>
          }
        />
        <SheetRow
          t={t}
          icon="checkmark-circle-outline"
          label="Seleccionar archivos"
          onPress={() => {
            setSheet(null);
            setSelected(new Set());
            setSelectMode(true);
          }}
        />
        <SheetRow
          t={t}
          icon="folder-outline"
          label="Nueva colección"
          onPress={() => {
            setNewCollection('');
            setSheet({ type: 'newCollection' });
          }}
          last
        />
      </Sheet>

      <Sheet
        visible={sheet?.type === 'sort'}
        onClose={() => setSheet(null)}
        t={t}
        title="Ordenar por"
      >
        {SORTS.map((item, index) => (
          <SheetRow
            key={item.key}
            t={t}
            icon={sort === item.key ? 'radio-button-on' : 'radio-button-off'}
            label={item.label}
            onPress={() => {
              setSort(item.key);
              setSheet(null);
            }}
            last={index === SORTS.length - 1}
          />
        ))}
      </Sheet>

      <Sheet
        visible={sheet?.type === 'actions' && Boolean(activeDoc)}
        onClose={() => setSheet(null)}
        t={t}
        title={activeDoc ? documentLabel(activeDoc) : ''}
      >
        {activeDoc ? (
          <>
            <SheetRow
              t={t}
              icon="book-outline"
              label="Leer"
              onPress={() => {
                setSheet(null);
                onOpenDoc(activeDoc.id);
              }}
            />
            <SheetRow
              t={t}
              icon={activeDoc.favorite ? 'heart' : 'heart-outline'}
              label={activeDoc.favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
              onPress={() =>
                onUpdateDoc(activeDoc.id, { favorite: !activeDoc.favorite })
              }
            />
            <SheetRow
              t={t}
              icon="folder-outline"
              label="Mover a colección"
              value={collectionName}
              onPress={() => setSheet({ type: 'collection', doc: activeDoc })}
            />
            <SheetRow
              t={t}
              icon="information-circle-outline"
              label="Información"
              onPress={() => setSheet({ type: 'info', doc: activeDoc })}
            />
            <SheetRow
              t={t}
              icon="trash-outline"
              label="Eliminar"
              danger
              onPress={() => askRemoveDoc(activeDoc)}
              last
            />
          </>
        ) : null}
      </Sheet>

      <Sheet
        visible={sheet?.type === 'info' && Boolean(activeDoc)}
        onClose={() => setSheet(null)}
        t={t}
        title="Información"
        scroll
      >
        {activeDoc ? (
          <View style={{ paddingBottom: 6 }}>
            <InfoRow t={t} label="Título" value={documentLabel(activeDoc)} />
            <InfoRow t={t} label="Archivo" value={activeDoc.fileName} />
            <InfoRow t={t} label="Formato" value={formatLabel(activeDoc.format)} />
            <InfoRow t={t} label="Tamaño" value={formatBytes(activeDoc.size)} />
            <InfoRow t={t} label="Añadido" value={formatDate(activeDoc.addedAt)} />
            {activeDoc.comic ? (
              <>
                <InfoRow t={t} label="Serie" value={activeDoc.comic.series} />
                <InfoRow
                  t={t}
                  label="Volumen"
                  value={
                    activeDoc.comic.volume != null
                      ? String(activeDoc.comic.volume)
                      : activeDoc.comic.number != null
                      ? String(activeDoc.comic.number)
                      : ''
                  }
                />
                <InfoRow t={t} label="Autor" value={activeDoc.comic.writer} />
                <InfoRow
                  t={t}
                  label="Año"
                  value={activeDoc.comic.year ? String(activeDoc.comic.year) : ''}
                />
                <InfoRow t={t} label="Género" value={activeDoc.comic.genre} />
                {activeDoc.comic.summary ? (
                  <View style={styles.summaryBox}>
                    <Text style={[styles.infoLabel, { color: t.muted }]}>Sinopsis</Text>
                    <Text
                      selectable
                      style={[styles.summaryText, { color: t.text }]}
                    >
                      {activeDoc.comic.summary}
                    </Text>
                  </View>
                ) : null}
              </>
            ) : null}
          </View>
        ) : null}
      </Sheet>

      <Sheet
        visible={sheet?.type === 'collection' && Boolean(activeDoc)}
        onClose={() => setSheet(null)}
        t={t}
        title="Mover a colección"
        scroll
      >
        {activeDoc ? (
          <>
            <SheetRow
              t={t}
              icon="remove-circle-outline"
              label="Sin colección"
              right={
                !activeDoc.collectionId ? (
                  <Ionicons name="checkmark" size={18} color={t.text} />
                ) : null
              }
              onPress={() => {
                onUpdateDoc(activeDoc.id, { collectionId: null });
                setSheet(null);
              }}
            />
            {collections.map((collection) => (
              <SheetRow
                key={collection.id}
                t={t}
                icon="folder-outline"
                label={collection.name}
                right={
                  activeDoc.collectionId === collection.id ? (
                    <Ionicons name="checkmark" size={18} color={t.text} />
                  ) : null
                }
                onPress={() => {
                  onUpdateDoc(activeDoc.id, { collectionId: collection.id });
                  setSheet(null);
                }}
              />
            ))}
            <SheetRow
              t={t}
              icon="add-circle-outline"
              label="Nueva colección"
              onPress={() => {
                setNewCollection('');
                setSheet({ type: 'newCollection', doc: activeDoc });
              }}
              last
            />
          </>
        ) : null}
      </Sheet>

      <Sheet
        visible={sheet?.type === 'newCollection'}
        onClose={() => setSheet(null)}
        t={t}
        title="Nueva colección"
      >
        <TextInput
          value={newCollection}
          onChangeText={setNewCollection}
          placeholder="Nombre de la colección"
          placeholderTextColor={t.muted}
          style={[styles.collectionInput, { backgroundColor: t.bg, color: t.text }]}
          autoFocus
        />
        <Pressable
          disabled={!newCollection.trim()}
          onPress={() => {
            const id = onCreateCollection(newCollection);
            if (id && sheet && sheet.doc) {
              onUpdateDoc(sheet.doc.id, { collectionId: id });
            }
            setNewCollection('');
            setSheet(null);
          }}
          style={[
            styles.primaryBtn,
            { backgroundColor: t.text, opacity: newCollection.trim() ? 1 : 0.4 },
          ]}
        >
          <Text style={[styles.primaryText, { color: t.bg }]}>Crear colección</Text>
        </Pressable>
      </Sheet>
    </DropZone>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 20 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 10,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerAction: { fontSize: 14 },
  selectionTitle: { fontSize: 17, fontWeight: '700', flex: 1, textAlign: 'center' },
  title: { fontSize: 34, fontWeight: '700', letterSpacing: -0.5 },
  hint: { fontSize: 12.5, lineHeight: 18, marginBottom: 14 },
  circleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  importText: { fontSize: 14, fontWeight: '700' },
  search: {
    height: 40,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
    marginBottom: 12,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: 0 },
  filtersScroll: { marginHorizontal: -20, marginBottom: 18 },
  filtersRow: { paddingHorizontal: 20, gap: 8 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  filterText: { fontSize: 12.5, fontWeight: '600' },
  continue: { flexDirection: 'row', borderRadius: 18, padding: 12, gap: 14, marginBottom: 24 },
  continueInfo: { flex: 1, justifyContent: 'space-between', paddingVertical: 2 },
  eyebrow: { fontSize: 11, letterSpacing: 0.6, fontWeight: '600' },
  h2: { fontSize: 17, fontWeight: '600', marginTop: 2 },
  sub: { fontSize: 14, marginTop: 2 },
  bar: { height: 4, borderRadius: 4, overflow: 'hidden', marginTop: 8 },
  barFill: { height: '100%' },
  playBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    marginTop: 10,
  },
  playText: { fontSize: 14, fontWeight: '600' },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  h3: { fontSize: 20, fontWeight: '700' },
  toolsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tool: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 999,
  },
  toolText: { fontSize: 11.5, fontWeight: '600' },
  recentScroll: { marginBottom: 24, marginHorizontal: -20 },
  recentRow: { paddingHorizontal: 20, gap: 14 },
  recentItem: { width: 100 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  menuBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  check: {
    position: 'absolute',
    top: 6,
    left: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  stackBack: {
    position: 'absolute',
    top: 6,
    left: 6,
    right: 6,
    bottom: 0,
    borderRadius: 12,
  },
  stackMid: {
    position: 'absolute',
    top: 3,
    left: 3,
    right: 3,
    bottom: 0,
    borderRadius: 12,
  },
  countBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  countText: { fontSize: 11, fontWeight: '800' },
  name: { fontSize: 13, fontWeight: '600', marginTop: 6 },
  meta: { fontSize: 12, marginTop: 1 },
  noResults: { alignItems: 'center', marginTop: 24, gap: 10 },
  clearBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  clearText: { fontSize: 13, fontWeight: '600' },
  empty: { borderRadius: 22, padding: 24, alignItems: 'center' },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  emptyText: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 18,
    maxWidth: 420,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 16 },
  chip: {
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: 'hidden',
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  sheetLabel: { fontSize: 15.5, flex: 1 },
  sheetValue: { fontSize: 13, maxWidth: '48%' },
  infoRow: { marginBottom: 12 },
  infoLabel: { fontSize: 12, marginBottom: 2 },
  infoValue: { fontSize: 14.5 },
  summaryBox: { marginTop: 4 },
  summaryText: { fontSize: 14, lineHeight: 21, marginTop: 4 },
  collectionInput: {
    height: 46,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
    marginBottom: 12,
  },
  primaryBtn: {
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontSize: 15, fontWeight: '700' },
});
