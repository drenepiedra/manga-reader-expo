import React, { useState } from 'react';
import { assetsFromFileList } from '../localFiles';

export default function DropZone({ onFiles, children }) {
  const [over, setOver] = useState(false);

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setOver(false);
    const assets = assetsFromFileList(event.dataTransfer && event.dataTransfer.files);
    if (assets.length) onFiles(assets);
  };

  return (
    <div
      onDragEnter={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        if (!over) setOver(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        setOver(false);
      }}
      onDrop={handleDrop}
      style={{ height: '100%', width: '100%', position: 'relative', display: 'flex' }}
    >
      {children}
      {over ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 50,
            background: 'rgba(0, 0, 0, 0.55)',
            border: '2px dashed rgba(255,255,255,0.85)',
            borderRadius: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            fontFamily: 'system-ui, -apple-system, Segoe UI, sans-serif',
            fontSize: 18,
            fontWeight: 600,
            pointerEvents: 'none',
          }}
        >
          Suelta los archivos para importarlos
        </div>
      ) : null}
    </div>
  );
}
