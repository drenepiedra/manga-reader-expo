import React, { useRef } from 'react';
import { ScrollView, Text } from 'react-native';
import { getReadingTheme } from '../lib/readingThemes';

export default function HtmlView({
  text,
  theme = 'light',
  fontScale = 1,
  initialScroll = 0,
  onScrollProgress,
}) {
  const colors = getReadingTheme(theme);
  const scrollRef = useRef(null);
  const restoredRef = useRef(false);
  const layoutRef = useRef({ height: 0, contentHeight: 0 });

  const tryRestore = () => {
    if (restoredRef.current || !initialScroll) return;
    const { height, contentHeight } = layoutRef.current;
    if (height > 0 && contentHeight > height) {
      restoredRef.current = true;
      scrollRef.current?.scrollTo({
        y: initialScroll * (contentHeight - height),
        animated: false,
      });
    }
  };

  return (
    <ScrollView
      ref={scrollRef}
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 22, paddingBottom: 60 }}
      onLayout={(event) => {
        layoutRef.current.height = event.nativeEvent.layout.height;
        tryRestore();
      }}
      onContentSizeChange={(width, height) => {
        layoutRef.current.contentHeight = height;
        tryRestore();
      }}
      onScroll={(event) => {
        const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
        const max = Math.max(1, contentSize.height - layoutMeasurement.height);
        onScrollProgress?.(Math.max(0, Math.min(1, contentOffset.y / max)));
      }}
      scrollEventThrottle={200}
      showsVerticalScrollIndicator={false}
    >
      <Text
        selectable
        style={{
          color: colors.text,
          fontSize: 17 * fontScale,
          lineHeight: 26 * fontScale,
          fontFamily: 'Georgia',
        }}
      >
        {text || '(Sin contenido de texto)'}
      </Text>
    </ScrollView>
  );
}
