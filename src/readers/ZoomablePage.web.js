import React from 'react';
import { View } from 'react-native';

export default function ZoomablePage({ uri, width, zoom = 1, label }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#0b0b0c' }}>
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          overflow: 'auto',
          background: '#0b0b0c',
        }}
      >
        <div style={{ width: 'fit-content', margin: '0 auto', padding: 8 }}>
          <img
            src={uri}
            alt={label || ''}
            draggable={false}
            style={{
              display: 'block',
              width: Math.max(1, Math.round(width * zoom)),
              height: 'auto',
              userSelect: 'none',
            }}
          />
        </div>
      </div>
    </View>
  );
}
