export function dirname(path) {
  const clean = String(path || '').replace(/\\/g, '/');
  const idx = clean.lastIndexOf('/');
  return idx >= 0 ? clean.slice(0, idx) : '';
}

export function basename(path) {
  const clean = String(path || '').replace(/\\/g, '/');
  const idx = clean.lastIndexOf('/');
  return idx >= 0 ? clean.slice(idx + 1) : clean;
}

export function extname(path) {
  const name = basename(path);
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : '';
}

export function nameWithoutExt(path) {
  const name = basename(path);
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

export function resolvePath(baseDir, href) {
  let ref = String(href || '').trim();
  if (!ref || ref.startsWith('data:') || /^[a-z]+:/i.test(ref)) return '';
  ref = ref.split('#')[0].split('?')[0];
  try {
    ref = decodeURIComponent(ref);
  } catch (e) {
    // si no se puede decodificar, usamos el valor original
  }
  const prefix = ref.startsWith('/') ? '' : String(baseDir || '');
  const parts = `${prefix}/${ref}`.replace(/\\/g, '/').split('/');
  const out = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      out.pop();
    } else {
      out.push(part);
    }
  }
  return out.join('/');
}

// Orden natural: pagina2 < pagina10
export function naturalCompare(a, b) {
  return String(a || '').localeCompare(String(b || ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

export function sortByName(items, getName = (item) => item.name) {
  return [...items].sort((a, b) => naturalCompare(getName(a), getName(b)));
}
