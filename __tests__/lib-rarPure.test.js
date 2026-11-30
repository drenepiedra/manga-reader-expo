import {
  extractCbrComicInfoPure,
  extractCbrCoverPure,
  parseCbrPure,
} from '../src/lib/rarPure';
import { encodeUtf8 } from '../src/lib/bytes';

describe('lib/rarPure', () => {
  const garbage = encodeUtf8('esto no es un RAR');

  it('falla de forma controlada con un archivo que no es RAR', () => {
    expect(() => parseCbrPure(garbage)).toThrow(/No se pudo (leer|extraer) el (archivo )?CBR/);
  });

  it('la portada devuelve null si no puede leer el RAR', () => {
    expect(extractCbrCoverPure(garbage)).toBeNull();
  });

  it('los metadatos devuelven null si no puede leer el RAR', () => {
    expect(extractCbrComicInfoPure(garbage)).toBeNull();
  });
});
