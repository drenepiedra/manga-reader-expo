import React, { useEffect, useRef, useState } from 'react';
import { View, useColorScheme, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getTheme } from './src/theme';
import { loadState, saveState } from './src/storage';
import { deleteDocumentFiles, importAssets, importFromPicker } from './src/importer';
import { deleteCover } from './src/covers';
import { deletePageCache } from './src/pageCache';
import { enrichDoc } from './src/metadata';
import { getSeriesInfo, seriesKey } from './src/lib/comicInfo';
import { notify } from './src/confirm';
import { setupPwa } from './src/pwa';
import TabBar from './src/components/TabBar';
import LibraryScreen from './src/screens/LibraryScreen';
import ReaderScreen from './src/screens/ReaderScreen';
import SeriesScreen from './src/screens/SeriesScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import LegalScreen from './src/screens/LegalScreen';
import RarEngineBridge from './src/components/RarEngineBridge';

const DEFAULT_SETTINGS = {
  theme: 'system', // 'light' | 'dark' | 'system'
  mode: 'vertical', // 'vertical' | 'paged' (CBZ, CBR e imágenes)
  direction: 'ltr', // 'ltr' | 'rtl'
  keepAwake: true,
  readingTheme: 'light', // 'light' | 'sepia' | 'dark' (EPUB/DOCX/DOC/TXT)
  fontScale: 1,
  doublePage: false,
};

export default function App() {
  const systemScheme = useColorScheme();
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [docs, setDocs] = useState([]);
  const [progress, setProgress] = useState({});
  const [collections, setCollections] = useState([]);
  const [stack, setStack] = useState([{ name: 'library' }]);
  const [importing, setImporting] = useState(false);
  const importChain = useRef(Promise.resolve());
  const pendingImports = useRef(0);
  const enriching = useRef(new Set());
  const metaQueue = useRef(Promise.resolve());

  useEffect(() => {
    setupPwa();
  }, []);

  useEffect(() => {
    (async () => {
      const saved = await loadState();
      if (saved) {
        if (saved.settings) setSettings({ ...DEFAULT_SETTINGS, ...saved.settings });
        if (Array.isArray(saved.docs)) setDocs(saved.docs);
        if (saved.progress && typeof saved.progress === 'object') setProgress(saved.progress);
        if (Array.isArray(saved.collections)) setCollections(saved.collections);
      }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => {
      saveState({ settings, docs, progress, collections });
    }, 600);
    return () => clearTimeout(timer);
  }, [loaded, settings, docs, progress, collections]);

  const scheme = settings.theme === 'system' ? systemScheme || 'light' : settings.theme;
  const t = getTheme(scheme);
  const route = stack[stack.length - 1];

  useEffect(() => {
    if (!loaded) return;
    if (route.name === 'reader' && !docs.some((doc) => doc.id === route.docId)) {
      setStack([{ name: 'library' }]);
    }
    if (route.name === 'series') {
      const key = seriesKey(route.seriesName);
      const hasSeries = docs.some((doc) => {
        const info = getSeriesInfo(doc);
        return info && seriesKey(info.series) === key;
      });
      if (!hasSeries) setStack([{ name: 'library' }]);
    }
  }, [loaded, route, docs]);

  // Enriquecer con ComicInfo.xml / serie deducida del nombre.
  useEffect(() => {
    if (!loaded) return;
    docs.forEach((doc) => {
      if (doc.format !== 'cbz' && doc.format !== 'cbr') return;
      if (doc.comicChecked || enriching.current.has(doc.id)) return;
      enriching.current.add(doc.id);
      metaQueue.current = metaQueue.current.then(async () => {
        try {
          const patch = await enrichDoc(doc);
          if (patch) {
            setDocs((current) =>
              current.map((item) => (item.id === doc.id ? { ...item, ...patch } : item))
            );
          }
        } catch (error) {
          // sin metadatos
        } finally {
          enriching.current.delete(doc.id);
        }
      });
    });
  }, [loaded, docs]);

  const push = (next) => setStack((current) => [...current, next]);
  const pop = () => setStack((current) => (current.length > 1 ? current.slice(0, -1) : current));
  const switchTab = (key) => setStack([{ name: key }]);
  const updateSettings = (patch) => setSettings((current) => ({ ...current, ...patch }));

  const updateDoc = (id, patch) =>
    setDocs((current) =>
      current.map((doc) => (doc.id === id ? { ...doc, ...patch } : doc))
    );

  const createCollection = (name) => {
    const clean = String(name || '').trim();
    if (!clean) return null;
    const existing = collections.find(
      (collection) => collection.name.toLowerCase() === clean.toLowerCase()
    );
    if (existing) return existing.id;
    const id = `col_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 4)}`;
    setCollections((current) => [...current, { id, name: clean }]);
    return id;
  };

  const runImport = (assets) => {
    pendingImports.current += 1;
    setImporting(true);

    const task = importChain.current.then(async () => {
      try {
        const result = assets ? await importAssets(assets) : await importFromPicker();
        if (result.docs.length) setDocs((current) => [...result.docs, ...current]);
        if (result.skipped.length) {
          const lines = result.skipped
            .slice(0, 6)
            .map((item) => `• ${item.name}: ${item.reason}`)
            .join('\n');
          const extra =
            result.skipped.length > 6 ? `\n… y ${result.skipped.length - 6} archivo(s) más` : '';
          notify('Algunos archivos no se importaron', `${lines}${extra}`);
        }
      } catch (error) {
        notify('No se pudo importar', error.message || 'Inténtalo de nuevo.');
      }
    });

    importChain.current = task.catch(() => {});
    task.finally(() => {
      pendingImports.current -= 1;
      if (pendingImports.current <= 0) setImporting(false);
    });
    return task;
  };

  const openDoc = (id) => {
    const doc = docs.find((item) => item.id === id);
    if (!doc) return;
    setProgress((current) => {
      const previous = current[id] || {};
      return {
        ...current,
        [id]: {
          page: previous.page || 0,
          total: previous.total || 0,
          scroll: previous.scroll != null ? previous.scroll : null,
          updatedAt: Date.now(),
        },
      };
    });
    push({ name: 'reader', docId: id });
  };

  const openSeries = (seriesName) => {
    push({ name: 'series', seriesName });
  };

  const removeDocs = async (ids) => {
    const set = new Set(ids);
    const targets = docs.filter((doc) => set.has(doc.id));
    if (!targets.length) return;

    setDocs((current) => current.filter((doc) => !set.has(doc.id)));
    setProgress((current) => {
      const next = { ...current };
      for (const id of ids) delete next[id];
      return next;
    });
    setStack((current) =>
      current.filter((item) => !(item.docId && set.has(item.docId)))
    );

    for (const doc of targets) {
      await deleteDocumentFiles(doc);
      await deletePageCache(doc);
      await deleteCover(doc.id);
    }
  };

  const removeDoc = (id) => removeDocs([id]);

  const handleProgress = (docId, page, total, scroll) => {
    const scrollValue =
      typeof scroll === 'number' ? Math.round(scroll * 1000) / 1000 : null;

    setProgress((current) => {
      const previous = current[docId];
      if (
        previous &&
        previous.page === page &&
        previous.total === total &&
        (previous.scroll != null ? previous.scroll : null) === scrollValue
      ) {
        return current;
      }
      return {
        ...current,
        [docId]: { page, total, scroll: scrollValue, updatedAt: Date.now() },
      };
    });
  };

  if (!loaded) {
    return <View style={[styles.root, { backgroundColor: t.bg }]} />;
  }

  let content;
  if (route.name === 'library') {
    content = (
      <LibraryScreen
        t={t}
        docs={docs}
        progress={progress}
        collections={collections}
        importing={importing}
        onImport={() => runImport()}
        onDropFiles={(assets) => runImport(assets)}
        onOpenDoc={openDoc}
        onOpenSeries={openSeries}
        onRemoveDoc={removeDoc}
        onRemoveDocs={removeDocs}
        onUpdateDoc={updateDoc}
        onCreateCollection={createCollection}
      />
    );
  } else if (route.name === 'reader') {
    const doc = docs.find((item) => item.id === route.docId);
    content = doc ? (
      <ReaderScreen
        key={doc.id}
        doc={doc}
        t={t}
        settings={settings}
        initialPage={progress[doc.id]?.page || 0}
        initialScroll={progress[doc.id]?.scroll || 0}
        onBack={pop}
        onChangeSettings={updateSettings}
        onProgress={handleProgress}
        onDocUpdated={updateDoc}
      />
    ) : null;
  } else if (route.name === 'series') {
    const key = seriesKey(route.seriesName);
    const seriesDocs = docs.filter((doc) => {
      const info = getSeriesInfo(doc);
      return info && seriesKey(info.series) === key;
    });
    content = seriesDocs.length ? (
      <SeriesScreen
        t={t}
        title={route.seriesName}
        docs={seriesDocs}
        progress={progress}
        onBack={pop}
        onOpenDoc={openDoc}
      />
    ) : null;
  } else if (route.name === 'legal') {
    content = <LegalScreen t={t} section={route.section} onBack={pop} />;
  } else {
    content = (
      <SettingsScreen
        t={t}
        settings={settings}
        collections={collections}
        onChange={updateSettings}
        onClearHistory={() => setProgress({})}
        onOpenLegal={(section) => push({ name: 'legal', section })}
      />
    );
  }

  const isTabRoute = route.name === 'library' || route.name === 'settings';

  return (
    <SafeAreaProvider>
      <View style={[styles.root, { backgroundColor: t.bg }]}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        {content}
        <RarEngineBridge />
        {isTabRoute ? <TabBar active={route.name} onChange={switchTab} t={t} /> : null}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
