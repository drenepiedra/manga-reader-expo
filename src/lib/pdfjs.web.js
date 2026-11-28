let pdfjsPromise = null;

export function loadPdfJs() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (pdfjsPromise) return pdfjsPromise;

  pdfjsPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = new URL('pdf/pdf.min.js', document.baseURI).href;
    script.async = true;
    script.onload = () => {
      const library = window.pdfjsLib;
      if (!library) {
        resolve(null);
        return;
      }
      try {
        library.GlobalWorkerOptions.workerSrc = new URL(
          'pdf/pdf.worker.min.js',
          document.baseURI
        ).href;
      } catch (error) {
        // el worker es opcional: PDF.js puede usar el modo sin worker
      }
      resolve(library);
    };
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });

  return pdfjsPromise;
}
