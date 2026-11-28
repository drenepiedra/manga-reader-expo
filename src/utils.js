// Convierte el progreso guardado en una lista ordenada por la última lectura
export function getRecent(progress, docs) {
  return Object.entries(progress || {})
    .map(([docId, entry]) => ({
      docId,
      doc: (docs || []).find((doc) => doc.id === docId),
      page: entry.page || 0,
      total: entry.total || 0,
      updatedAt: entry.updatedAt || 0,
    }))
    .filter((item) => item.doc)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function timeAgo(ts) {
  const minutes = Math.floor(Math.max(0, Date.now() - ts) / 60000);
  if (minutes < 1) return 'justo ahora';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'ayer';
  if (days < 7) return `hace ${days} días`;
  return new Date(ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

export function formatDate(ts) {
  return new Date(ts).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
