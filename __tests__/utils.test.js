import { formatDate, getRecent, timeAgo } from '../src/utils';

describe('utils', () => {
  describe('getRecent', () => {
    const docs = [
      { id: 'a', title: 'A' },
      { id: 'b', title: 'B' },
    ];

    it('ordena por última lectura y descarta ids desconocidos', () => {
      const result = getRecent(
        {
          a: { page: 2, total: 10, updatedAt: 100 },
          b: { page: 0, total: 0, updatedAt: 300 },
          fantasma: { page: 1, total: 1, updatedAt: 999 },
        },
        docs
      );

      expect(result.map((item) => item.docId)).toEqual(['b', 'a']);
      expect(result[0].doc).toEqual(docs[1]);
      expect(result[1].page).toBe(2);
      expect(result[1].total).toBe(10);
    });

    it('usa valores por defecto si faltan datos', () => {
      const result = getRecent({ a: {} }, docs);
      expect(result[0]).toMatchObject({ docId: 'a', page: 0, total: 0, updatedAt: 0 });
    });

    it('tolera entradas nulas', () => {
      expect(getRecent(null, docs)).toEqual([]);
      expect(getRecent({}, null)).toEqual([]);
    });
  });

  describe('timeAgo', () => {
    const now = new Date('2026-06-15T12:00:00Z').getTime();

    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(now);
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('gestiona minutos, horas y días', () => {
      expect(timeAgo(now)).toBe('justo ahora');
      expect(timeAgo(now - 30 * 1000)).toBe('justo ahora');
      expect(timeAgo(now - 5 * 60 * 1000)).toBe('hace 5 min');
      expect(timeAgo(now - 59 * 60 * 1000)).toBe('hace 59 min');
      expect(timeAgo(now - 2 * 60 * 60 * 1000)).toBe('hace 2 h');
      expect(timeAgo(now - 23 * 60 * 60 * 1000)).toBe('hace 23 h');
      expect(timeAgo(now - 24 * 60 * 60 * 1000)).toBe('ayer');
      expect(timeAgo(now - 3 * 24 * 60 * 60 * 1000)).toBe('hace 3 días');
    });

    it('usa fecha corta a partir de una semana', () => {
      const ts = now - 10 * 24 * 60 * 60 * 1000;
      expect(timeAgo(ts)).toBe(
        new Date(ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
      );
    });

    it('no muestra tiempos negativos', () => {
      expect(timeAgo(now + 5000)).toBe('justo ahora');
    });
  });

  describe('formatDate', () => {
    it('formatea con día, mes corto y año', () => {
      const ts = new Date('2024-01-05T12:00:00Z').getTime();
      expect(formatDate(ts)).toBe(
        new Date(ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
      );
    });
  });
});
