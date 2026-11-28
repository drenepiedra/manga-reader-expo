export function createPageUri(bytes, mime) {
  return URL.createObjectURL(new Blob([bytes], { type: mime || 'image/jpeg' }));
}

export function releasePageUri(uri) {
  if (typeof uri === 'string' && uri.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(uri);
    } catch (error) {
      // silencioso
    }
  }
}
