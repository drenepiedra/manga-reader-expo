import React from 'react';
import { Image, ScrollView } from 'react-native';

export default function ZoomablePage({ uri, width, height, zoom = 1, label }) {
  const pageWidth = Math.max(1, width * zoom);
  const pageHeight = Math.max(1, height * zoom);

  return (
    <ScrollView
      horizontal
      style={{ flex: 1, backgroundColor: '#0b0b0c' }}
      contentContainerStyle={{ backgroundColor: '#0b0b0c' }}
      showsHorizontalScrollIndicator={false}
    >
      <ScrollView
        nestedScrollEnabled
        style={{ width: pageWidth }}
        showsVerticalScrollIndicator={false}
      >
        <Image
          source={{ uri }}
          resizeMode="contain"
          style={{ width: pageWidth, height: pageHeight }}
          accessible
          accessibilityLabel={label}
        />
      </ScrollView>
    </ScrollView>
  );
}
