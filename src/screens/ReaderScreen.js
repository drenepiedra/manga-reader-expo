import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import IconButton from '../components/IconButton';
import { formatLabel, isPageFormat } from '../format';
import { loadImagePages, readDocBytes, readDocHeader, readDocPath } from '../importer';
import { cachePages, readCachedPages } from '../pageCache';
import { decodeTextSmart } from '../lib/bytes';
import { textToHtml, wrapHtmlDocument } from '../lib/html';
import { parseEpub } from '../lib/epub';
import { parseDocx } from '../lib/docx';
import { parseDoc } from '../lib/doc';
import { parseComic } from '../lib/comic';
import { sniffArchive } from '../lib/comic';
import { createPageUri, releasePageUri } from '../lib/pageUri';
import { getReadingTheme } from '../lib/readingThemes';
import HtmlView from '../readers/HtmlView';
import PdfView from '../readers/PdfView';
import ZoomablePage from '../readers/ZoomablePage';

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.5;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function buildDisplayPages(sources) {
  // Las páginas extraídas de un CBR nativo ya son archivos en disco: usamos su
  // ruta directamente para no cargar todas las imágenes en memoria a la vez.
  return sources.map((source) => ({
    name: source.name,
    uri: source.uri || createPageUri(source.bytes, source.mime),
  }));
}

function PagesReader({
  pages,
  paged,
  initialPage,
  onPageChange,
  t,
  direction,
  viewportWidth,
  viewportHeight,
  zoom,
  onZoomChange,
  doublePage,
}) {
  const insets = useSafeAreaInsets();
  const listRef = useRef(null);
  const initial = clamp(initialPage || 0, 0, pages.length - 1);
  const pageRef = useRef(initial);
  const [page, setPage] = useState(initial);

  const wide = viewportWidth >= 900;
  const useDouble = paged && doublePage && wide && zoom === 1;
  const perView = useDouble ? 2 : 1;
  const rtl = paged && direction === 'rtl' && zoom === 1;
  const gap = 6;
  const baseWidth = Math.min(viewportWidth, 900);
  const verticalPageWidth = baseWidth;
  const verticalPageHeight = baseWidth * 1.45;
  const verticalStep = verticalPageHeight + gap;

  // Agrupamos dos páginas por vista solo en modo paginado. En vertical cada
  // elemento es una página, de modo que la lista virtualiza el resto y no
  // decodifica cientos de imágenes a la vez.
  const groups = useMemo(() => {
    if (!(paged && zoom === 1)) return [];
    const out = [];
    for (let i = 0; i < pages.length; i += perView) out.push(pages.slice(i, i + perView));
    return out;
  }, [pages, paged, zoom, perView]);

  useEffect(() => {
    if (!paged) return;
    const normalized = Math.floor(pageRef.current / perView) * perView;
    if (normalized !== pageRef.current) {
      pageRef.current = normalized;
      setPage(normalized);
      onPageChange(normalized);
    }
  }, [perView, paged]);

  useEffect(() => {
    const target = clamp(pageRef.current, 0, pages.length - 1);
    const timer = setTimeout(() => {
      if (paged && zoom === 1) {
        listRef.current?.scrollToOffset({
          offset: Math.floor(target / perView) * viewportWidth,
          animated: false,
        });
      } else if (!paged) {
        listRef.current?.scrollToOffset({ offset: target * verticalStep, animated: false });
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [pages.length, paged, zoom, viewportWidth, viewportHeight, useDouble, verticalStep, perView]);

  const announce = (index) => {
    const target = clamp(index, 0, pages.length - 1);
    if (target !== pageRef.current) {
      pageRef.current = target;
      setPage(target);
      onPageChange(target);
    }
  };

  const handleScroll = (event) => {
    const { x, y } = event.nativeEvent.contentOffset;
    if (paged) {
      const viewIndex = Math.round(x / Math.max(1, viewportWidth));
      announce(viewIndex * perView);
    } else {
      announce(Math.round(y / Math.max(1, verticalStep)));
    }
  };

  const goTo = (index) => {
    const target = clamp(index, 0, pages.length - 1);
    pageRef.current = target;
    setPage(target);
    onPageChange(target);
    if (paged) {
      if (zoom === 1) {
        listRef.current?.scrollToOffset({
          offset: Math.floor(target / perView) * viewportWidth,
          animated: true,
        });
      }
    } else {
      listRef.current?.scrollToOffset({ offset: target * verticalStep, animated: true });
    }
  };

  let reader;
  if (paged && zoom > 1) {
    reader = (
      <ZoomablePage
        uri={pages[page].uri}
        width={viewportWidth}
        height={viewportHeight}
        zoom={zoom}
        label={`Página ${page + 1} de ${pages.length}`}
      />
    );
  } else if (paged) {
    reader = (
      <FlatList
        ref={listRef}
        data={groups}
        horizontal
        pagingEnabled
        keyExtractor={(group, viewIndex) => `view-${viewIndex}`}
        renderItem={({ item: group, index: viewIndex }) => (
          <View
            style={{ width: viewportWidth, height: viewportHeight, flexDirection: 'row' }}
          >
            {group.map((pageItem, pageIndex) => (
              <View
                key={`${pageItem.name}-${viewIndex}-${pageIndex}`}
                style={[
                  styles.pageCenter,
                  { flex: 1 },
                  rtl && { transform: [{ scaleX: -1 }] },
                ]}
              >
                <Image
                  source={{ uri: pageItem.uri }}
                  resizeMode="contain"
                  style={styles.full}
                  accessible
                  accessibilityLabel={`Página ${viewIndex * perView + pageIndex + 1} de ${pages.length}`}
                />
              </View>
            ))}
            {group.length < perView ? <View style={{ flex: perView - group.length }} /> : null}
          </View>
        )}
        getItemLayout={(_, index) => ({
          length: viewportWidth,
          offset: viewportWidth * index,
          index,
        })}
        initialScrollIndex={Math.floor(initial / perView)}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        windowSize={3}
        removeClippedSubviews={false}
        onScrollToIndexFailed={() => {}}
        style={[styles.flex, rtl && { transform: [{ scaleX: -1 }] }]}
      />
    );
  } else {
    reader = (
      <FlatList
        ref={listRef}
        data={pages}
        keyExtractor={(pageItem, index) => `${pageItem.name}-${index}`}
        renderItem={({ item: pageItem, index }) => (
          <View
            style={{
              width: verticalPageWidth,
              height: verticalPageHeight,
              marginBottom: gap,
            }}
          >
            <Image
              source={{ uri: pageItem.uri }}
              resizeMode="contain"
              style={styles.full}
              accessible
              accessibilityLabel={`Página ${index + 1} de ${pages.length}`}
            />
          </View>
        )}
        getItemLayout={(_, index) => ({
          length: verticalStep,
          offset: verticalStep * index,
          index,
        })}
        initialScrollIndex={initial}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        style={styles.flex}
        contentContainerStyle={{ alignItems: 'center' }}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={5}
        removeClippedSubviews={false}
        onScrollToIndexFailed={() => {}}
      />
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#0b0b0c' }}>
      {reader}

      <View style={[styles.footer, { backgroundColor: t.surface, paddingBottom: 14 + insets.bottom }]}>
        <View style={styles.footerRow}>
          <IconButton
            name="chevron-back"
            label="Página anterior"
            onPress={() => goTo(page - perView)}
            color={page > 0 ? t.text : t.line}
            size={22}
          />
          <Text style={{ color: t.text, fontSize: 13, fontWeight: '700', minWidth: 70, textAlign: 'center' }}>
            {page + 1} / {pages.length}
          </Text>
          {paged ? (
            <View style={styles.zoomRow}>
              <IconButton
                name="remove"
                label="Reducir zoom"
                onPress={() => onZoomChange(-ZOOM_STEP)}
                color={zoom > MIN_ZOOM ? t.text : t.line}
                size={16}
              />
              <Pressable accessibilityRole="button" accessibilityLabel="Restablecer zoom" onPress={() => onZoomChange(0)} hitSlop={6}>
                <Text style={[styles.zoomText, { color: t.text }]}>{Math.round(zoom * 100)}%</Text>
              </Pressable>
              <IconButton
                name="add"
                label="Aumentar zoom"
                onPress={() => onZoomChange(ZOOM_STEP)}
                color={zoom < MAX_ZOOM ? t.text : t.line}
                size={16}
              />
            </View>
          ) : (
            <View style={{ width: 64 }} />
          )}
          <IconButton
            name="chevron-forward"
            label="Página siguiente"
            onPress={() => goTo(page + perView)}
            color={page < pages.length - 1 ? t.text : t.line}
            size={22}
          />
        </View>
        <View style={[styles.track, { backgroundColor: t.line }]}>
          <View
            style={[
              styles.fill,
              { backgroundColor: t.text, width: `${((page + 1) / pages.length) * 100}%` },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

export default function ReaderScreen({
  doc,
  t,
  settings,
  initialPage = 0,
  initialScroll = 0,
  onBack,
  onChangeSettings,
  onProgress,
  onDocUpdated,
}) {
  const [content, setContent] = useState({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const pageFormat = isPageFormat(doc.format);
  const readingColors = getReadingTheme(settings.readingTheme);

  useEffect(() => {
    if (settings.keepAwake) activateKeepAwakeAsync();
    return () => deactivateKeepAwake();
  }, [settings.keepAwake]);

  useEffect(() => {
    setZoom(1);
  }, [doc.id, settings.mode]);

  useEffect(() => {
    let active = true;
    setContent({ status: 'loading' });

    (async () => {
      let sources = null;
      try {
        let next;
        if (doc.format === 'images') {
          sources = await loadImagePages(doc);
        } else if (doc.format === 'cbz' || doc.format === 'cbr') {
          sources = await readCachedPages(doc);
          if (!sources) {
            const path = readDocPath(doc);
            const header = await readDocHeader(doc, 0, 8);
            const kind = sniffArchive(header);
            const value = kind === 'zip' || !path ? await readDocBytes(doc, 0) : null;
            const comic = await parseComic(value, path, kind);
            sources = comic.pages;
            cachePages(doc, sources)
              .then((manifest) => {
                if (manifest && onDocUpdated) onDocUpdated(doc.id, { pages: manifest });
              })
              .catch(() => {});
          }
        }

        if (sources) {
          const displayPages = buildDisplayPages(sources);
          if (active) {
            next = { status: 'pages', pages: displayPages };
          } else {
            displayPages.forEach((pageItem) => releasePageUri(pageItem.uri));
          }
        } else if (doc.format === 'epub') {
          const parsed = await parseEpub(await readDocBytes(doc, 0));
          next = { status: 'html', html: parsed.html, text: parsed.text };
        } else if (doc.format === 'docx' || doc.format === 'doc') {
          const bytes = await readDocBytes(doc, 0);
          const isZip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
          if (isZip) {
            const parsed = await parseDocx(bytes, doc.title, readDocPath(doc));
            next = { status: 'html', html: parsed.html, text: parsed.text };
          } else {
            const parsed = parseDoc(bytes, doc.title);
            next = {
              status: 'html',
              html: parsed.html,
              text: parsed.text,
              notice:
                'El formato DOC (Word 97-2003) se muestra como texto extraído. Para conservar el diseño, guárdalo como DOCX o PDF.',
            };
          }
        } else if (doc.format === 'txt') {
          const text = decodeTextSmart(await readDocBytes(doc, 0));
          next = {
            status: 'html',
            html: wrapHtmlDocument(textToHtml(text), doc.title),
            text,
          };
        } else if (doc.format === 'pdf') {
          next = { status: 'pdf' };
        } else {
          throw new Error('Formato no compatible.');
        }

        if (active && next) setContent(next);
      } catch (error) {
        if (active) setContent({ status: 'error', error: error.message || 'No se pudo abrir el archivo.' });
      }
    })();

    return () => {
      active = false;
    };
  }, [doc.id, reloadKey]);

  useEffect(() => {
    return () => {
      if (content.status === 'pages') {
        content.pages.forEach((pageItem) => releasePageUri(pageItem.uri));
      }
    };
  }, [content]);

  useEffect(() => {
    if (content.status === 'pages') {
      onProgress(
        doc.id,
        clamp(initialPage, 0, content.pages.length - 1),
        content.pages.length,
        null
      );
    }
  }, [content.status, content.pages ? content.pages.length : 0]);

  const handlePageChange = (page) => {
    onProgress(doc.id, page, content.pages?.length || 1, null);
  };

  const changeZoom = (delta) => {
    setZoom((current) => {
      if (delta === 0) return 1;
      return clamp(Math.round((current + delta) * 100) / 100, MIN_ZOOM, MAX_ZOOM);
    });
  };

  const header = (
    <View style={[styles.header, { paddingTop: Constants.statusBarHeight + 8, backgroundColor: t.surface }]}>
      <IconButton name="chevron-back" label="Volver" onPress={onBack} color={t.text} bg={t.bg} size={20} />
      <View style={styles.headerInfo}>
        <Text numberOfLines={1} style={[styles.headerTitle, { color: t.text }]}>
          {doc.title}
        </Text>
        <Text numberOfLines={1} style={[styles.headerSub, { color: t.muted }]}>
          {formatLabel(doc.format)} · {doc.fileName}
        </Text>
      </View>
      {pageFormat && viewport.width >= 900 ? (
        <IconButton
          name="book-outline"
          label="Página doble"
          onPress={() => onChangeSettings({ doublePage: !settings.doublePage })}
          color={settings.doublePage ? '#34c759' : t.text}
          bg={t.bg}
          size={18}
        />
      ) : null}
      {pageFormat ? (
        <IconButton
          name={settings.mode === 'paged' ? 'swap-vertical-outline' : 'swap-horizontal-outline'}
          label="Cambiar modo de lectura"
          onPress={() => onChangeSettings({ mode: settings.mode === 'paged' ? 'vertical' : 'paged' })}
          color={t.text}
          bg={t.bg}
          size={18}
        />
      ) : null}
    </View>
  );

  let body;
  if (content.status === 'loading') {
    body = (
      <View style={styles.center}>
        <ActivityIndicator color={t.text} />
        <Text style={{ color: t.muted, marginTop: 12 }}>
          {doc.format === 'cbr' ? 'Extrayendo CBR…' : 'Abriendo archivo…'}
        </Text>
      </View>
    );
  } else if (content.status === 'error') {
    body = (
      <ScrollView style={styles.flex} contentContainerStyle={styles.centerScroll}>
        <Ionicons name="alert-circle-outline" size={44} color={t.muted} />
        <Text style={[styles.errorTitle, { color: t.text }]}>No se pudo abrir el archivo</Text>
        <Text selectable style={[styles.errorText, { color: t.muted }]}>
          {content.error}
        </Text>
        <Text style={[styles.errorText, { color: t.muted, fontSize: 12 }]}>
          Copia este mensaje si necesitas reportar el problema.
        </Text>
        <View style={styles.errorActions}>
          <Pressable
            onPress={() => setReloadKey((value) => value + 1)}
            style={[styles.errorBtn, { backgroundColor: t.text }]}
          >
            <Text style={{ color: t.bg, fontWeight: '700' }}>Reintentar</Text>
          </Pressable>
          <Pressable onPress={onBack} style={[styles.errorBtn, { backgroundColor: t.surface }]}>
            <Text style={{ color: t.text, fontWeight: '700' }}>Volver</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  } else if (content.status === 'pages') {
    body = (
      <PagesReader
        pages={content.pages}
        paged={settings.mode === 'paged'}
        initialPage={initialPage}
        onPageChange={handlePageChange}
        t={t}
        direction={settings.direction}
        viewportWidth={viewport.width}
        viewportHeight={viewport.height}
        zoom={zoom}
        onZoomChange={changeZoom}
        doublePage={settings.doublePage}
      />
    );
  } else if (content.status === 'pdf') {
    body = (
      <PdfView
        doc={doc}
        t={t}
        initialPage={initialPage}
        onPageChange={(page, total) => onProgress(doc.id, page, total, null)}
      />
    );
  } else {
    body = (
      <View style={{ flex: 1, backgroundColor: readingColors.background }}>
        {content.notice ? (
          <View style={styles.notice}>
            <Ionicons name="information-circle-outline" size={16} color="#7a5c00" />
            <Text style={styles.noticeText}>{content.notice}</Text>
          </View>
        ) : null}
        <HtmlView
          key={doc.id}
          html={content.html}
          text={content.text}
          theme={settings.readingTheme}
          fontScale={settings.fontScale}
          initialScroll={initialScroll}
          onScrollProgress={(percent) => onProgress(doc.id, 0, 1, percent)}
        />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: t.bg }]}>
      {header}
      <View
        style={{ flex: 1 }}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          setViewport((current) =>
            current.width === width && current.height === height ? current : { width, height }
          );
        }}
      >
        {viewport.width > 0 ? body : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  full: { width: '100%', height: '100%' },
  pageCenter: { alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  headerInfo: { flex: 1 },
  headerTitle: { fontSize: 16, fontWeight: '700' },
  headerSub: { fontSize: 11, marginTop: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 },
  centerScroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30,
  },
  errorTitle: { fontSize: 17, fontWeight: '700', marginTop: 12, textAlign: 'center' },
  errorText: { fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 6 },
  errorActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  errorBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
  footer: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 14,
    gap: 6,
  },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  zoomRow: { flexDirection: 'row', alignItems: 'center' },
  zoomText: { fontSize: 12, fontWeight: '700', minWidth: 44, textAlign: 'center' },
  track: { height: 3, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%' },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fff6d6',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  noticeText: { color: '#7a5c00', fontSize: 12, flex: 1 },
});
