import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadState, saveState } from '../src/storage';

const KEY = 'mangaReader:state:v2';

describe('storage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  describe('loadState', () => {
    it('devuelve null si no hay nada guardado', async () => {
      await expect(loadState()).resolves.toBeNull();
    });

    it('lee y parsea el estado', async () => {
      const state = {
        settings: { theme: 'dark' },
        docs: [{ id: 'a' }],
        progress: { a: { page: 2 } },
        collections: [{ id: 'c', name: 'Favoritos' }],
      };
      await AsyncStorage.setItem(KEY, JSON.stringify(state));
      await expect(loadState()).resolves.toEqual(state);
    });

    it('devuelve null si el JSON está dañado', async () => {
      await AsyncStorage.setItem(KEY, '{json roto');
      await expect(loadState()).resolves.toBeNull();
    });

    it('devuelve null si AsyncStorage falla', async () => {
      jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('fallo'));
      await expect(loadState()).resolves.toBeNull();
    });
  });

  describe('saveState', () => {
    it('guarda el estado serializado en la clave correcta', async () => {
      const state = { settings: { theme: 'light' }, docs: [], progress: {}, collections: [] };
      await saveState(state);

      expect(AsyncStorage.setItem).toHaveBeenCalledWith(KEY, JSON.stringify(state));
      await expect(loadState()).resolves.toEqual(state);
    });

    it('no propaga errores de escritura', async () => {
      jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disco lleno'));
      await expect(saveState({ docs: [] })).resolves.toBeUndefined();
    });
  });
});
