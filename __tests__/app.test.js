jest.mock('../src/storage', () => ({
  loadState: jest.fn(),
  saveState: jest.fn(),
}));

jest.mock('../src/importer', () => ({
  importAssets: jest.fn(),
  importFromPicker: jest.fn(),
  deleteDocumentFiles: jest.fn(),
  readDocBytes: jest.fn(),
  readDocPath: jest.fn(),
  loadImagePages: jest.fn(),
}));

jest.mock('../src/metadata', () => ({
  enrichDoc: jest.fn(),
}));

jest.mock('../src/covers', () => ({
  loadCover: jest.fn(),
  peekCover: jest.fn(),
  deleteCover: jest.fn(),
}));

jest.mock('../src/pageCache', () => ({
  readCachedPages: jest.fn(),
  cachePages: jest.fn(),
  deletePageCache: jest.fn(),
}));

import { Alert } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import App from '../App';
import { loadState, saveState } from '../src/storage';
import { importAssets, importFromPicker, readDocBytes } from '../src/importer';
import { enrichDoc } from '../src/metadata';
import { loadCover, peekCover } from '../src/covers';
import { cachePages, readCachedPages } from '../src/pageCache';
import { encodeUtf8 } from '../src/lib/bytes';

const PDF_DOC = {
  id: 'd-pdf',
  format: 'pdf',
  title: 'Mi PDF',
  fileName: 'Mi PDF.pdf',
  files: [{ key: 'd-pdf:0', name: 'Mi PDF.pdf', mime: 'application/pdf', size: 100 }],
  size: 100,
  addedAt: 1,
};

const TXT_DOC = {
  id: 'd-txt',
  format: 'txt',
  title: 'Mi texto',
  fileName: 'Mi texto.txt',
  files: [{ key: 'd-txt:0', name: 'Mi texto.txt', mime: 'text/plain', size: 10 }],
  size: 10,
  addedAt: 2,
};

beforeEach(() => {
  loadState.mockResolvedValue(null);
  saveState.mockResolvedValue(undefined);
  importFromPicker.mockResolvedValue({ docs: [], skipped: [] });
  importAssets.mockResolvedValue({ docs: [], skipped: [] });
  readDocBytes.mockResolvedValue(encodeUtf8('Hola lector'));
  enrichDoc.mockResolvedValue(null);
  loadCover.mockResolvedValue(null);
  peekCover.mockReturnValue(null);
  readCachedPages.mockResolvedValue(null);
  cachePages.mockResolvedValue([]);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('App', () => {
  it('carga el estado guardado y muestra la biblioteca', async () => {
    loadState.mockResolvedValue({
      settings: { theme: 'dark', mode: 'paged' },
      docs: [PDF_DOC, TXT_DOC],
      progress: {},
      collections: [{ id: 'c1', name: 'Favoritos' }],
    });

    await render(<App />);

    expect((await screen.findAllByText('Biblioteca')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Mi PDF').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Mi texto').length).toBeGreaterThan(0);
    expect(screen.getByText('2 archivos')).toBeTruthy();
  });

  it('muestra la biblioteca vacía y permite importar', async () => {
    await render(<App />);

    expect(await screen.findByText('Tu biblioteca está vacía')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Importar archivos'));

    await waitFor(() => expect(importFromPicker).toHaveBeenCalledTimes(1));
    expect(importAssets).not.toHaveBeenCalled();
  });

  it('avisa de los archivos que no se pudieron importar', async () => {
    importFromPicker.mockResolvedValue({
      docs: [],
      skipped: [
        { name: 'malo.exe', reason: 'Formato no compatible' },
        { name: 'roto.pdf', reason: 'No se pudo leer el archivo' },
      ],
    });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    await render(<App />);
    await screen.findByText('Tu biblioteca está vacía');
    await fireEvent.press(screen.getByLabelText('Importar archivos'));

    await waitFor(() => expect(alert).toHaveBeenCalled());
    const [title, message] = alert.mock.calls[0];
    expect(title).toBe('Algunos archivos no se importaron');
    expect(message).toContain('malo.exe: Formato no compatible');
    expect(message).toContain('roto.pdf: No se pudo leer el archivo');
  });

  it('navega a ajustes y vuelve a la biblioteca', async () => {
    await render(<App />);
    await screen.findAllByText('Biblioteca');

    await fireEvent.press(screen.getByLabelText('Ajustes'));

    expect((await screen.findAllByText('Ajustes')).length).toBeGreaterThan(0);
    expect(screen.getByText('APARIENCIA')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Biblioteca'));
    expect((await screen.findAllByText('Biblioteca')).length).toBeGreaterThan(0);
  });

  it('abre un documento, guarda progreso y vuelve', async () => {
    loadState.mockResolvedValue({
      docs: [TXT_DOC],
      progress: {},
      collections: [],
    });

    await render(<App />);
    await screen.findAllByText('Biblioteca');

    await fireEvent.press(screen.getByLabelText('Abrir Mi texto'));

    expect(await screen.findByLabelText('Volver')).toBeTruthy();
    expect(screen.getAllByText('Mi texto').length).toBeGreaterThan(0);

    await fireEvent.press(screen.getByLabelText('Volver'));
    expect((await screen.findAllByText('Biblioteca')).length).toBeGreaterThan(0);
  });

  it('añade a la biblioteca los documentos importados', async () => {
    importFromPicker.mockResolvedValue({ docs: [TXT_DOC], skipped: [] });

    await render(<App />);
    await screen.findByText('Tu biblioteca está vacía');

    await fireEvent.press(screen.getByLabelText('Importar archivos'));

    await waitFor(() => expect(importFromPicker).toHaveBeenCalledTimes(1));
    expect(await screen.findByLabelText('Abrir Mi texto')).toBeTruthy();
    await waitFor(() => expect(saveState).toHaveBeenCalled());
  });
});
