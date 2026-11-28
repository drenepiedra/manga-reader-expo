import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import IconButton from '../components/IconButton';
import { readDocBytes } from '../importer';
import { loadPdfJs } from '../lib/pdfjs';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export default function PdfView({ doc, t, initialPage = 0, onPageChange }) {
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [page, setPage] = useState(initialPage + 1);
  const [numPages, setNumPages] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [pageText, setPageText] = useState('');

  const pdfRef = useRef(null);
  const canvasRef = useRef(null);
  const renderRef = useRef(null);
  const pageRef = useRef(initialPage + 1);
  const progressRef = useRef(onPageChange);
  progressRef.current = onPageChange;

  useEffect(() => {
    let active = true;
    setStatus('loading');
    setError('');
    setPage(initialPage + 1);
    pageRef.current = initialPage + 1;

    (async () => {
      try {
        const bytes = await readDocBytes(doc, 0);
        const pdfjs = await loadPdfJs();
        if (!pdfjs) throw new Error('No se pudo cargar el motor de PDF.');

        const loaded = await pdfjs.getDocument({ data: bytes, isEvalSupported: false }).promise;
        if (!active) {
          loaded.destroy();
          return;
        }

        pdfRef.current = loaded;
        const start = clamp(initialPage + 1, 1, loaded.numPages);
        setNumPages(loaded.numPages);
        setPage(start);
        pageRef.current = start;
        setStatus('ready');
        progressRef.current?.(start - 1, loaded.numPages);
      } catch (loadError) {
        if (active) {
          setError(loadError.message || 'No se pudo abrir el PDF.');
          setStatus('error');
        }
      }
    })();

    return () => {
      active = false;
      if (renderRef.current) {
        try {
          renderRef.current.cancel();
        } catch (error) {
          // silencioso
        }
        renderRef.current = null;
      }
      if (pdfRef.current) {
        pdfRef.current.destroy();
        pdfRef.current = null;
      }
    };
  }, [doc.id]);

  useEffect(() => {
    if (status !== 'ready' || !pdfRef.current || !viewport.width || !viewport.height) return;
    let cancelled = false;

    const renderPage = async () => {
      try {
        setPageText('');
        if (renderRef.current) {
          try {
            renderRef.current.cancel();
          } catch (error) {
            // silencioso
          }
          renderRef.current = null;
        }

        const pdfPage = await pdfRef.current.getPage(page);
        if (cancelled) return;

        const base = pdfPage.getViewport({ scale: 1 });
        const fit = Math.min(viewport.width / base.width, (viewport.height - 16) / base.height);
        const scale = Math.max(0.1, fit * zoom);
        const pageViewport = pdfPage.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas) return;

        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.max(1, Math.floor(pageViewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(pageViewport.height * dpr));
        canvas.style.width = `${Math.floor(pageViewport.width)}px`;
        canvas.style.height = `${Math.floor(pageViewport.height)}px`;

        const context = canvas.getContext('2d');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);

        const task = pdfPage.render({
          canvasContext: context,
          viewport: pageViewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null,
        });
        renderRef.current = task;
        await task.promise;
        if (!cancelled) {
          renderRef.current = null;
          try {
            const textContent = await pdfPage.getTextContent();
            if (!cancelled) {
              setPageText(
                textContent.items
                  .map((item) => item.str || '')
                  .join(' ')
                  .replace(/\s+/g, ' ')
                  .trim()
              );
            }
          } catch (textError) {
            // Un PDF escaneado puede no tener capa de texto.
          }
        }
      } catch (renderError) {
        if (!cancelled && renderError && renderError.name !== 'RenderingCancelledException') {
          // Si falla una página concreta, se mantiene la anterior en pantalla.
        }
      }
    };

    renderPage();
    return () => {
      cancelled = true;
      if (renderRef.current) {
        try {
          renderRef.current.cancel();
        } catch (error) {
          // silencioso
        }
        renderRef.current = null;
      }
    };
  }, [status, page, zoom, viewport.width, viewport.height]);

  const goTo = useCallback(
    (next) => {
      const target = clamp(next, 1, numPages || 1);
      if (target === pageRef.current) return;
      pageRef.current = target;
      setPage(target);
      progressRef.current?.(target - 1, numPages);
    },
    [numPages]
  );

  useEffect(() => {
    if (status !== 'ready' || typeof window === 'undefined') return;
    const handler = (event) => {
      if (event.key === 'ArrowRight' || event.key === ' ') {
        event.preventDefault();
        goTo(pageRef.current + 1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goTo(pageRef.current - 1);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [status, goTo]);

  const changeZoom = (delta) => {
    setZoom((current) => clamp(Math.round((current + delta) * 100) / 100, MIN_ZOOM, MAX_ZOOM));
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
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 }}>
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
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#2b2b2e' }}>
      <View
        style={{ flex: 1 }}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          setViewport((current) =>
            current.width === width && current.height === height ? current : { width, height }
          );
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            overflow: 'auto',
          }}
          role="document"
          tabIndex={0}
          aria-label={`Página ${page} de ${numPages}. ${pageText || 'Sin texto accesible.'}`}
        >
          <div style={{ width: 'fit-content', margin: '0 auto', padding: 8 }}>
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              style={{
                display: 'block',
                backgroundColor: '#ffffff',
                boxShadow: '0 6px 24px rgba(0,0,0,0.35)',
              }}
            />
          </div>
          <p
            style={{
              position: 'absolute',
              width: 1,
              height: 1,
              overflow: 'hidden',
              clip: 'rect(0 0 0 0)',
              whiteSpace: 'nowrap',
            }}
          >
            {pageText}
          </p>
        </div>
      </View>

      <View style={[styles.footer, { backgroundColor: t.surface }]}>
        <View style={styles.row}>
          <IconButton
            name="chevron-back"
            label="Página anterior"
            onPress={() => goTo(page - 1)}
            color={page > 1 ? t.text : t.line}
            size={22}
          />
          <Text style={{ color: t.text, fontSize: 13, fontWeight: '700' }}>
            {page} / {numPages}
          </Text>
          <View style={styles.zoomGroup}>
            <IconButton
              name="remove"
              label="Reducir zoom"
              onPress={() => changeZoom(-ZOOM_STEP)}
              color={zoom > MIN_ZOOM ? t.text : t.line}
              size={18}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Restablecer zoom"
              onPress={() => setZoom(1)}
              hitSlop={6}
            >
              <Text style={[styles.zoomText, { color: t.text }]}>
                {Math.round(zoom * 100)}%
              </Text>
            </Pressable>
            <IconButton
              name="add"
              label="Aumentar zoom"
              onPress={() => changeZoom(ZOOM_STEP)}
              color={zoom < MAX_ZOOM ? t.text : t.line}
              size={18}
            />
          </View>
          <IconButton
            name="chevron-forward"
            label="Página siguiente"
            onPress={() => goTo(page + 1)}
            color={page < numPages ? t.text : t.line}
            size={22}
          />
        </View>
        <View style={[styles.track, { backgroundColor: t.line }]}>
          <View
            style={[
              styles.fill,
              { backgroundColor: t.text, width: `${numPages ? (page / numPages) * 100 : 0}%` },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

const styles = {
  footer: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 14,
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  zoomGroup: { flexDirection: 'row', alignItems: 'center' },
  zoomText: { fontSize: 12, fontWeight: '700', minWidth: 44, textAlign: 'center' },
  track: { height: 3, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%' },
};
