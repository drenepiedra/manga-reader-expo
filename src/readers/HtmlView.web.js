import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { getReadingTheme } from '../lib/readingThemes';

export default function HtmlView({
  html,
  theme = 'light',
  fontScale = 1,
  initialScroll = 0,
  onScrollProgress,
}) {
  const iframeRef = useRef(null);
  const listenerRef = useRef(null);
  const restoredRef = useRef(false);
  const progressRef = useRef(onScrollProgress);
  const initialRef = useRef(initialScroll);

  progressRef.current = onScrollProgress;

  useEffect(() => {
    restoredRef.current = false;
  }, [html]);

  const attach = () => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    let frameDoc = null;
    let frameWin = null;
    try {
      frameDoc = iframe.contentDocument;
      frameWin = iframe.contentWindow;
    } catch (error) {
      return;
    }
    if (!frameDoc || !frameDoc.body || !frameWin) return;

    const colors = getReadingTheme(theme);

    let style = frameDoc.getElementById('manga-reader-theme');
    if (!style) {
      style = frameDoc.createElement('style');
      style.id = 'manga-reader-theme';
      frameDoc.head.appendChild(style);
    }
    style.textContent = `
      html, body { background: ${colors.background} !important; color: ${colors.text} !important; }
      body { font-size: ${17 * fontScale}px !important; }
      a { color: ${colors.link} !important; }
      img, svg, image, canvas { max-width: 100% !important; height: auto !important; }
    `;

    if (listenerRef.current) {
      listenerRef.current();
      listenerRef.current = null;
    }

    let lastReport = 0;
    const report = (force = false) => {
      const max = Math.max(1, frameDoc.documentElement.scrollHeight - frameWin.innerHeight);
      const percent = Math.max(0, Math.min(1, frameWin.scrollY / max));
      const now = Date.now();
      if (force || now - lastReport > 250) {
        lastReport = now;
        progressRef.current?.(percent);
      }
    };

    if (!restoredRef.current) {
      restoredRef.current = true;
      if (initialRef.current > 0.001) {
        const restore = () => {
          const max = Math.max(0, frameDoc.documentElement.scrollHeight - frameWin.innerHeight);
          if (max > 0) frameWin.scrollTo(0, initialRef.current * max);
        };
        requestAnimationFrame(restore);
        setTimeout(restore, 200);
        setTimeout(() => {
          restore();
          report(true);
        }, 550);
      } else {
        setTimeout(() => report(true), 250);
      }
    } else {
      report(true);
    }

    const handler = () => report(false);
    frameWin.addEventListener('scroll', handler, { passive: true });
    listenerRef.current = () => {
      try {
        frameWin.removeEventListener('scroll', handler);
      } catch (error) {
        // silencioso
      }
    };
  };

  useEffect(() => {
    const timer = setTimeout(attach, 80);
    return () => {
      clearTimeout(timer);
      if (listenerRef.current) {
        listenerRef.current();
        listenerRef.current = null;
      }
    };
  }, [html, theme, fontScale]);

  useEffect(
    () => () => {
      if (listenerRef.current) {
        listenerRef.current();
        listenerRef.current = null;
      }
    },
    []
  );

  const colors = getReadingTheme(theme);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <iframe
        ref={iframeRef}
        title="Documento"
        srcDoc={html}
        sandbox="allow-same-origin"
        referrerPolicy="no-referrer"
        onLoad={attach}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          border: 'none',
          background: colors.background,
        }}
      />
    </View>
  );
}
