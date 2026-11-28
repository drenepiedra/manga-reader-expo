import React, { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { loadCover, peekCover } from '../covers';
import { FORMATS, formatLabel } from '../format';

export default function Cover({ doc, width, height, radius = 12, showTitle = true }) {
  const info = FORMATS[doc.format] || FORMATS.txt;
  const [uri, setUri] = useState(() => peekCover(doc));

  useEffect(() => {
    let active = true;
    if (uri === undefined) {
      loadCover(doc)
        .then((cover) => {
          if (active) setUri(cover || null);
        })
        .catch(() => {
          if (active) setUri(null);
        });
    }
    return () => {
      active = false;
    };
  }, [doc.id]);

  const iconSize = Math.max(18, Math.min(width * 0.3, 64));

  return (
    <View
      style={{
        width,
        height,
        borderRadius: radius,
        backgroundColor: info.color,
        overflow: 'hidden',
      }}
    >
      {uri ? (
        <Image
          source={{ uri }}
          resizeMode="cover"
          style={{ width, height }}
          onError={() => setUri(null)}
          accessible
          accessibilityLabel={`Portada de ${doc.title}`}
        />
      ) : (
        <>
          <View
            style={{
              position: 'absolute',
              top: width * 0.1,
              right: width * 0.1,
              opacity: 0.85,
            }}
          >
            <Ionicons name={info.icon} size={iconSize} color="#ffffff" />
          </View>

          <View style={{ flex: 1 }} />

          <View
            style={{
              paddingHorizontal: width * 0.08,
              paddingVertical: width * 0.07,
              backgroundColor: 'rgba(0,0,0,0.28)',
            }}
          >
            {showTitle ? (
              <Text
                numberOfLines={2}
                style={{
                  color: '#ffffff',
                  fontWeight: '700',
                  fontSize: Math.max(10, width * 0.115),
                  lineHeight: Math.max(13, width * 0.145),
                }}
              >
                {doc.title}
              </Text>
            ) : null}
          </View>
        </>
      )}

      <View
        style={{
          position: 'absolute',
          left: 6,
          bottom: 6,
          backgroundColor: 'rgba(0,0,0,0.55)',
          borderRadius: 5,
          paddingHorizontal: 5,
          paddingVertical: 2,
        }}
      >
        <Text
          style={{
            color: '#ffffff',
            fontSize: Math.max(8, width * 0.07),
            fontWeight: '800',
            letterSpacing: 0.6,
          }}
        >
          {formatLabel(doc.format)}
        </Text>
      </View>
    </View>
  );
}
