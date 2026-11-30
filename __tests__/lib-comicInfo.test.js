import {
  getSeriesInfo,
  inferSeries,
  parseComicInfo,
  seriesKey,
} from '../src/lib/comicInfo';
import { COMIC_INFO_XML } from './helpers/fixtures';

describe('lib/comicInfo', () => {
  describe('parseComicInfo', () => {
    it('lee todos los campos de ComicInfo.xml', () => {
      expect(parseComicInfo(COMIC_INFO_XML)).toEqual({
        series: 'One Piece',
        title: 'Romance Dawn',
        number: 1,
        volume: 1,
        year: 1997,
        writer: 'Eiichiro Oda',
        genre: 'Action, Adventure',
        summary: 'Luffy & friends set sail.',
        pageCount: 3,
      });
    });

    it('acepta atributos, CDATA y etiquetas anidadas', () => {
      const xml = `
        <ComicInfo>
          <Series lang="es"><b>Berserk</b></Series>
          <Number><![CDATA[3]]></Number>
          <Writer>Kentaro <i>Miura</i></Writer>
        </ComicInfo>`;
      expect(parseComicInfo(xml)).toMatchObject({
        series: 'Berserk',
        number: 3,
        writer: 'Kentaro Miura',
      });
    });

    it('convierte comas decimales y trunca años', () => {
      const xml =
        '<ComicInfo><Series>S</Series><Number>1,5</Number><Year>1997.9</Year><PageCount>12.8</PageCount></ComicInfo>';
      expect(parseComicInfo(xml)).toMatchObject({ number: 1.5, year: 1997, pageCount: 12 });
    });

    it('devuelve null si no hay datos relevantes', () => {
      expect(parseComicInfo('')).toBeNull();
      expect(parseComicInfo(null)).toBeNull();
      expect(parseComicInfo('<ComicInfo><PageCount>3</PageCount></ComicInfo>')).toBeNull();
      expect(parseComicInfo('<otra>cosa</otra>')).toBeNull();
    });

    it('tolera valores no numéricos', () => {
      const parsed = parseComicInfo(
        '<ComicInfo><Series>S</Series><Number>abc</Number><Year>?</Year></ComicInfo>'
      );
      expect(parsed.number).toBeNull();
      expect(parsed.year).toBeNull();
    });
  });

  describe('inferSeries', () => {
    it('deduce serie y número con separadores habituales', () => {
      expect(inferSeries('One Piece v01')).toEqual({
        series: 'One Piece',
        number: '01',
        inferred: true,
      });
      expect(inferSeries('Berserk - Vol. 3')).toEqual({
        series: 'Berserk',
        number: '3',
        inferred: true,
      });
      expect(inferSeries('Naruto 12')).toEqual({
        series: 'Naruto',
        number: '12',
        inferred: true,
      });
      expect(inferSeries('Solo Leveling - Cap 5')).toEqual({
        series: 'Solo Leveling',
        number: '5',
        inferred: true,
      });
      expect(inferSeries('Bleach - chapter 001')).toEqual({
        series: 'Bleach',
        number: '001',
        inferred: true,
      });
      expect(inferSeries('Dragon Ball - Tomo 7')).toEqual({
        series: 'Dragon Ball',
        number: '7',
        inferred: true,
      });
    });

    it('normaliza guiones bajos, puntos y espacios', () => {
      expect(inferSeries('One.Piece_v01')).toMatchObject({ series: 'One Piece', number: '01' });
      expect(inferSeries('  Tokyo   Ghoul   v3  ')).toMatchObject({
        series: 'Tokyo Ghoul',
        number: '3',
      });
    });

    it('acepta números decimales', () => {
      expect(inferSeries('Serie v1.5')).toMatchObject({ series: 'Serie', number: '1.5' });
    });

    it('no inventa series cuando no hay número o el nombre es muy corto', () => {
      expect(inferSeries('One Piece')).toBeNull();
      expect(inferSeries('A 12')).toBeNull();
      expect(inferSeries('')).toBeNull();
      expect(inferSeries(null)).toBeNull();
      expect(inferSeries('v01')).toBeNull();
    });
  });

  describe('getSeriesInfo', () => {
    it('prioriza los metadatos de ComicInfo', () => {
      expect(
        getSeriesInfo({ title: 'Naruto 2', comic: { series: 'Naruto', number: 1 } })
      ).toEqual({ series: 'Naruto', number: 1 });
    });

    it('usa el volumen si falta el número', () => {
      expect(getSeriesInfo({ comic: { series: 'Naruto', volume: 4 } })).toEqual({
        series: 'Naruto',
        number: 4,
      });
    });

    it('deduce la serie del título si no hay metadatos', () => {
      expect(getSeriesInfo({ title: 'One Piece v01' })).toMatchObject({
        series: 'One Piece',
        number: '01',
      });
    });

    it('devuelve null si no hay información', () => {
      expect(getSeriesInfo(null)).toBeNull();
      expect(getSeriesInfo({ title: 'Documento suelto' })).toBeNull();
      expect(getSeriesInfo({ comic: null })).toBeNull();
    });
  });

  describe('seriesKey', () => {
    it('normaliza mayúsculas, espacios y extremos', () => {
      expect(seriesKey('  One   Piece  ')).toBe('one piece');
      expect(seriesKey('ONE PIECE')).toBe(seriesKey('one piece'));
      expect(seriesKey(null)).toBe('');
    });
  });
});
