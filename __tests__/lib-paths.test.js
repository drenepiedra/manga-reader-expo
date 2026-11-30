import {
  basename,
  dirname,
  extname,
  nameWithoutExt,
  naturalCompare,
  resolvePath,
  sortByName,
} from '../src/lib/paths';

describe('lib/paths', () => {
  describe('dirname', () => {
    it('devuelve el directorio con separadores normalizados', () => {
      expect(dirname('OEBPS/text/ch1.xhtml')).toBe('OEBPS/text');
      expect(dirname('OEBPS\\text\\ch1.xhtml')).toBe('OEBPS/text');
      expect(dirname('ch1.xhtml')).toBe('');
      expect(dirname('')).toBe('');
      expect(dirname(null)).toBe('');
    });
  });

  describe('basename', () => {
    it('devuelve el nombre del archivo', () => {
      expect(basename('OEBPS/text/ch1.xhtml')).toBe('ch1.xhtml');
      expect(basename('OEBPS\\text\\ch1.xhtml')).toBe('ch1.xhtml');
      expect(basename('ch1.xhtml')).toBe('ch1.xhtml');
      expect(basename('')).toBe('');
    });
  });

  describe('extname / nameWithoutExt', () => {
    it('extrae la extensión final en minúsculas', () => {
      expect(extname('archivo.TAR.GZ')).toBe('gz');
      expect(extname('a.PDF')).toBe('pdf');
      expect(extname('sin-extension')).toBe('');
      expect(extname('.oculto')).toBe('');
      expect(extname('a.')).toBe('');
    });

    it('quita la extensión final', () => {
      expect(nameWithoutExt('One Piece v01.cbz')).toBe('One Piece v01');
      expect(nameWithoutExt('a.b.c')).toBe('a.b');
      expect(nameWithoutExt('.oculto')).toBe('.oculto');
      expect(nameWithoutExt('sin-extension')).toBe('sin-extension');
      expect(nameWithoutExt('C:\\docs\\comic.cbr')).toBe('comic');
    });
  });

  describe('resolvePath', () => {
    it('resuelve rutas relativas y absolutas dentro del archivo', () => {
      expect(resolvePath('OEBPS', 'images/cover.png')).toBe('OEBPS/images/cover.png');
      expect(resolvePath('OEBPS/text', '../images/cover.png')).toBe('OEBPS/images/cover.png');
      expect(resolvePath('OEBPS/text', '/images/cover.png')).toBe('images/cover.png');
    });

    it('decodifica URI y quita hash/query', () => {
      expect(resolvePath('OEBPS', 'chap%201.xhtml#inicio')).toBe('OEBPS/chap 1.xhtml');
      expect(resolvePath('OEBPS', 'chap1.xhtml?x=1')).toBe('OEBPS/chap1.xhtml');
      expect(resolvePath('OEBPS', 'carpeta%2Fimagen.png')).toBe('OEBPS/carpeta/imagen.png');
    });

    it('no deja escapar del directorio raíz lógico', () => {
      expect(resolvePath('a/b', '../../../../c.png')).toBe('c.png');
    });

    it('ignora URLs externas, data: y vacíos', () => {
      expect(resolvePath('OEBPS', 'http://x.test/a.png')).toBe('');
      expect(resolvePath('OEBPS', 'https://x.test/a.png')).toBe('');
      expect(resolvePath('OEBPS', 'data:image/png;base64,AAA')).toBe('');
      expect(resolvePath('OEBPS', '')).toBe('');
      expect(resolvePath('OEBPS', null)).toBe('');
    });
  });

  describe('naturalCompare / sortByName', () => {
    it('ordena números de forma natural', () => {
      expect(naturalCompare('page2.png', 'page10.png')).toBeLessThan(0);
      expect(naturalCompare('page10.png', 'page2.png')).toBeGreaterThan(0);
      expect(naturalCompare('Page2.png', 'page10.png')).toBeLessThan(0);
      expect(naturalCompare('igual', 'IGUAL')).toBe(0);
    });

    it('sortByName no muta el array original', () => {
      const items = [{ name: 'p10' }, { name: 'p2' }, { name: 'p1' }];
      const sorted = sortByName(items);
      expect(sorted.map((item) => item.name)).toEqual(['p1', 'p2', 'p10']);
      expect(items.map((item) => item.name)).toEqual(['p10', 'p2', 'p1']);
    });

    it('sortByName acepta un selector', () => {
      const items = [{ path: 'b10' }, { path: 'b2' }];
      const sorted = sortByName(items, (item) => item.path);
      expect(sorted.map((item) => item.path)).toEqual(['b2', 'b10']);
    });
  });
});
