import { FILE_ACCEPT } from './format';

export function fileToAsset(file) {
  return {
    name: file.name,
    size: file.size || 0,
    mime: file.type || '',
    read: () => file.arrayBuffer(),
  };
}

export function assetsFromFileList(fileList) {
  return Array.from(fileList || [])
    .filter((file) => file && file.name)
    .map(fileToAsset);
}

export function pickLocalFiles({ multiple = true } = {}) {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve([]);
      return;
    }

    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = multiple;
    input.accept = FILE_ACCEPT;
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    input.style.top = '0';
    document.body.appendChild(input);

    let settled = false;
    const cleanup = () => {
      window.removeEventListener('focus', onFocus);
      try {
        input.remove();
      } catch (error) {
        // silencioso
      }
    };
    const finish = (assets) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(assets);
    };

    const onFocus = () => {
      setTimeout(() => {
        if (!input.files || input.files.length === 0) finish([]);
      }, 500);
    };

    input.onchange = () => finish(assetsFromFileList(input.files));
    window.addEventListener('focus', onFocus, { once: true });

    input.click();
  });
}
