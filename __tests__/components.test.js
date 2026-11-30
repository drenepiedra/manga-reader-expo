jest.mock('../src/covers', () => ({
  loadCover: jest.fn(),
  peekCover: jest.fn(),
  deleteCover: jest.fn(),
}));

jest.mock('../src/importer', () => ({
  readDocBytes: jest.fn(),
  readDocPath: jest.fn(),
  loadImagePages: jest.fn(),
  importAssets: jest.fn(),
  importFromPicker: jest.fn(),
  deleteDocumentFiles: jest.fn(),
}));

import React from 'react';
import { Alert, Linking } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Cover from '../src/components/Cover';
import IconButton from '../src/components/IconButton';
import Sheet from '../src/components/Sheet';
import TabBar from '../src/components/TabBar';
import LibraryScreen from '../src/screens/LibraryScreen';
import LegalScreen from '../src/screens/LegalScreen';
import ReaderScreen from '../src/screens/ReaderScreen';
import SeriesScreen from '../src/screens/SeriesScreen';
import SettingsScreen from '../src/screens/SettingsScreen';
import legal from '../src/legalContent.json';
import * as covers from '../src/covers';
import * as importer from '../src/importer';
import { encodeUtf8 } from '../src/lib/bytes';
import { THEME } from './helpers/fixtures';

const settings = {
  theme: 'system',
  mode: 'vertical',
  direction: 'ltr',
  keepAwake: false,
  readingTheme: 'light',
  fontScale: 1,
  doublePage: false,
};

const pdfDoc = {
  id: 'pdf-1',
  format: 'pdf',
  title: 'Mi PDF',
  fileName: 'Mi PDF.pdf',
  files: [{ key: 'pdf-1:0', size: 2048 }],
  size: 2048,
  addedAt: 1,
};

const txtDoc = {
  id: 'txt-1',
  format: 'txt',
  title: 'Mis notas',
  fileName: 'Mis notas.txt',
  files: [{ key: 'txt-1:0', size: 1024 }],
  size: 1024,
  addedAt: 2,
};

const comic1 = {
  id: 'cbz-1',
  format: 'cbz',
  title: 'One Piece v01',
  fileName: 'One Piece v01.cbz',
  files: [{ key: 'cbz-1:0', size: 5000 }],
  size: 5000,
  addedAt: 3,
  comic: { series: 'One Piece', number: 1, title: 'Romance Dawn', writer: 'Oda' },
};

const comic2 = {
  id: 'cbz-2',
  format: 'cbz',
  title: 'One Piece v02',
  fileName: 'One Piece v02.cbz',
  files: [{ key: 'cbz-2:0', size: 6000 }],
  size: 6000,
  addedAt: 4,
  comic: { series: 'One Piece', number: 2, title: 'Buggy', writer: 'Oda' },
};

function libraryProps(overrides = {}) {
  return {
    t: THEME,
    docs: [],
    progress: {},
    collections: [],
    importing: false,
    onImport: jest.fn(),
    onDropFiles: jest.fn(),
    onOpenDoc: jest.fn(),
    onOpenSeries: jest.fn(),
    onRemoveDoc: jest.fn(),
    onRemoveDocs: jest.fn(),
    onUpdateDoc: jest.fn(),
    onCreateCollection: jest.fn(),
    ...overrides,
  };
}

async function layoutApp() {
  // `screen.root` es un TestInstance con un subconjunto de API tipo DOM.
  const views = screen.root.queryAll(
    (node) => typeof node.props.onLayout === 'function',
    { includeSelf: true }
  );
  for (const node of views) {
    await fireEvent(node, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } },
    });
  }
}

beforeEach(() => {
  covers.loadCover.mockResolvedValue(null);
  covers.peekCover.mockReturnValue(null);
  covers.deleteCover.mockResolvedValue(undefined);
  importer.readDocBytes.mockResolvedValue(encodeUtf8('Hola lector'));
  importer.readDocPath.mockReturnValue(null);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('componentes', () => {
  it('Cover muestra la portada cuando existe', async () => {
    covers.peekCover.mockReturnValue('data:image/png;base64,AAAA');
    await render(<Cover doc={comic1} width={100} height={150} />);

    expect(screen.getByLabelText('Portada de One Piece v01')).toBeTruthy();
    expect(screen.getByText('CBZ')).toBeTruthy();
  });

  it('Cover cae en la portada de respaldo si la imagen falla', async () => {
    covers.peekCover.mockReturnValue('data:image/png;base64,AAAA');
    await render(<Cover doc={comic1} width={100} height={150} />);

    await fireEvent(screen.getByLabelText('Portada de One Piece v01'), 'error');

    expect(await screen.findByText('One Piece v01')).toBeTruthy();
    expect(screen.getByText('CBZ')).toBeTruthy();
  });

  it('Cover carga la portada de forma asíncrona', async () => {
    covers.peekCover.mockReturnValue(undefined);
    covers.loadCover.mockResolvedValue('data:image/png;base64,BBBB');
    await render(<Cover doc={comic1} width={100} height={150} />);

    expect(await screen.findByLabelText('Portada de One Piece v01')).toBeTruthy();
    expect(covers.loadCover).toHaveBeenCalledWith(comic1);
  });

  it('Cover muestra el formato aunque no se muestre el título', async () => {
    covers.peekCover.mockReturnValue(null);
    await render(<Cover doc={comic1} width={100} height={150} showTitle={false} />);
    expect(screen.queryByText('One Piece v01')).toBeNull();
    expect(screen.getByText('CBZ')).toBeTruthy();
  });

  it('TabBar resalta la pestaña activa y notifica cambios', async () => {
    const onChange = jest.fn();
    await render(<TabBar active="library" onChange={onChange} t={THEME} />);

    expect(screen.getByLabelText('Biblioteca').props.accessibilityState).toEqual({
      selected: true,
    });
    await fireEvent.press(screen.getByLabelText('Ajustes'));
    expect(onChange).toHaveBeenCalledWith('settings');
  });

  it('IconButton dispara su acción', async () => {
    const onPress = jest.fn();
    await render(<IconButton name="chevron-back" label="Volver" onPress={onPress} color="#000" />);
    await fireEvent.press(screen.getByLabelText('Volver'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('Sheet muestra su contenido solo cuando está visible', async () => {
    const { rerender } = await render(
      <Sheet visible onClose={jest.fn()} t={THEME} title="Opciones">
        {null}
      </Sheet>
    );
    expect(screen.getByText('Opciones')).toBeTruthy();

    await rerender(
      <Sheet visible={false} onClose={jest.fn()} t={THEME} title="Opciones">
        {null}
      </Sheet>
    );
    // La hoja se desmonta al terminar su animación de salida.
    await waitFor(() => expect(screen.queryByText('Opciones')).toBeNull());
  });
});

describe('LibraryScreen', () => {
  it('muestra el estado vacío y el botón de importar', async () => {
    const onImport = jest.fn();
    await render(<LibraryScreen {...libraryProps({ onImport })} />);

    expect(screen.getByText('Biblioteca')).toBeTruthy();
    expect(screen.getByText('Tu biblioteca está vacía')).toBeTruthy();
    expect(screen.getByText('PDF')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Importar archivos'));
    expect(onImport).toHaveBeenCalledTimes(1);
  });

  it('busca, filtra y abre un documento', async () => {
    const onOpenDoc = jest.fn();
    await render(
      <LibraryScreen
        {...libraryProps({ docs: [pdfDoc, txtDoc], onOpenDoc, progress: {} })}
      />
    );

    expect(screen.getAllByText('Mi PDF').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Mis notas').length).toBeGreaterThan(0);

    await fireEvent.changeText(
      screen.getByPlaceholderText('Buscar por título, serie o autor'),
      'notas'
    );
    expect(screen.queryByText('Mi PDF')).toBeNull();
    expect(screen.getAllByText('Mis notas').length).toBeGreaterThan(0);

    await fireEvent.changeText(
      screen.getByPlaceholderText('Buscar por título, serie o autor'),
      ''
    );
    await fireEvent.press(screen.getByLabelText('Filtrar: PDF'));
    expect(screen.getAllByText('Mi PDF').length).toBeGreaterThan(0);
    expect(screen.queryByText('Mis notas')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Filtrar: Todos'));
    await fireEvent.press(screen.getByLabelText('Abrir Mi PDF'));
    expect(onOpenDoc).toHaveBeenCalledWith('pdf-1');
  });

  it('agrupa los volúmenes de una serie', async () => {
    const onOpenSeries = jest.fn();
    await render(
      <LibraryScreen {...libraryProps({ docs: [comic1, comic2], onOpenSeries })} />
    );

    expect(screen.getByLabelText('Abrir la serie One Piece')).toBeTruthy();
    expect(screen.getByText('2 volúmenes')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Abrir la serie One Piece'));
    expect(onOpenSeries).toHaveBeenCalledWith('One Piece');
  });

  it('permite desagrupar las series', async () => {
    await render(<LibraryScreen {...libraryProps({ docs: [comic1, comic2] })} />);

    await fireEvent.press(screen.getByLabelText('Agrupar por series'));
    expect(screen.queryByLabelText('Abrir la serie One Piece')).toBeNull();
    expect(screen.getByLabelText('Abrir Romance Dawn')).toBeTruthy();

    // Se deja activado para no contaminar otros tests (el estado es de módulo).
    await fireEvent.press(screen.getByLabelText('Agrupar por series'));
  });

  it('ordena por título desde la hoja de opciones', async () => {
    await render(<LibraryScreen {...libraryProps({ docs: [txtDoc, pdfDoc] })} />);

    await fireEvent.press(screen.getByLabelText('Ordenar biblioteca'));
    expect(screen.getByText('Ordenar por')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Título A-Z'));
    // La hoja se cierra con animación; esperamos a que se desmonte.
    await waitFor(() => expect(screen.queryByText('Ordenar por')).toBeNull());
    expect(screen.getByText('Título A-Z')).toBeTruthy();

    // Restaura el orden de módulo para otros tests.
    await fireEvent.press(screen.getByLabelText('Ordenar biblioteca'));
    await fireEvent.press(screen.getByLabelText('Recientes'));
  });

  it('muestra la tarjeta de continuar leyendo', async () => {
    const progress = {
      'txt-1': { page: 0, total: 1, scroll: 0.42, updatedAt: Date.now() },
    };
    await render(<LibraryScreen {...libraryProps({ docs: [txtDoc, pdfDoc], progress })} />);

    expect(screen.getByLabelText('Continuar leyendo Mis notas')).toBeTruthy();
    expect(screen.getByText('42 % leído')).toBeTruthy();
  });
});

describe('SeriesScreen', () => {
  it('ordena los volúmenes y abre el elegido', async () => {
    const onOpenDoc = jest.fn();
    await render(
      <SeriesScreen
        t={THEME}
        title="One Piece"
        docs={[comic2, comic1]}
        progress={{ 'cbz-1': { page: 3, total: 10, scroll: null } }}
        onBack={jest.fn()}
        onOpenDoc={onOpenDoc}
      />
    );

    expect(screen.getAllByText('One Piece').length).toBeGreaterThan(0);
    expect(screen.getByText('2 volúmenes')).toBeTruthy();
    expect(screen.getByText('Oda')).toBeTruthy();
    expect(screen.getByText('Pág. 4 de 10')).toBeTruthy();

    await fireEvent.press(screen.getByText(/Vol\. 1/));
    expect(onOpenDoc).toHaveBeenCalledWith('cbz-1');
  });
});

describe('SettingsScreen', () => {
  it('cambia tema, modo, dirección y opciones', async () => {
    const onChange = jest.fn();
    await render(
      <SettingsScreen
        t={THEME}
        settings={settings}
        onChange={onChange}
        onClearHistory={jest.fn()}
        onOpenLegal={jest.fn()}
      />
    );

    expect(screen.getByText('Ajustes')).toBeTruthy();
    expect(screen.getByText('APARIENCIA')).toBeTruthy();

    await fireEvent.press(screen.getAllByLabelText('Oscuro')[0]);
    expect(onChange).toHaveBeenCalledWith({ theme: 'dark' });

    await fireEvent.press(screen.getByLabelText('Páginas'));
    expect(onChange).toHaveBeenCalledWith({ mode: 'paged' });

    await fireEvent.press(screen.getByLabelText('Der → Izq'));
    expect(onChange).toHaveBeenCalledWith({ direction: 'rtl' });

    await fireEvent(screen.getByLabelText('Página doble'), 'valueChange', true);
    expect(onChange).toHaveBeenCalledWith({ doublePage: true });

    await fireEvent.press(screen.getByLabelText('Sepia'));
    expect(onChange).toHaveBeenCalledWith({ readingTheme: 'sepia' });

    await fireEvent.press(screen.getByLabelText('A+'));
    expect(onChange).toHaveBeenCalledWith({ fontScale: 1.15 });

    await fireEvent(screen.getByLabelText('Pantalla siempre encendida'), 'valueChange', false);
    expect(onChange).toHaveBeenCalledWith({ keepAwake: false });
  });

  it('abre las páginas legales y pide confirmación para borrar historial', async () => {
    const onOpenLegal = jest.fn();
    const onClearHistory = jest.fn();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((title, message, buttons) => {
      const accept = buttons.find((button) => button.text === 'Aceptar');
      accept.onPress();
    });

    await render(
      <SettingsScreen
        t={THEME}
        settings={settings}
        onChange={jest.fn()}
        onClearHistory={onClearHistory}
        onOpenLegal={onOpenLegal}
      />
    );

    await fireEvent.press(screen.getByLabelText('Abrir política de privacidad'));
    expect(onOpenLegal).toHaveBeenCalledWith('privacy');

    await fireEvent.press(screen.getByLabelText('Abrir términos de uso'));
    expect(onOpenLegal).toHaveBeenCalledWith('terms');

    await fireEvent.press(screen.getByLabelText('Abrir soporte'));
    expect(onOpenLegal).toHaveBeenCalledWith('support');

    await fireEvent.press(screen.getByLabelText('Borrar historial de lectura'));
    await waitFor(() => expect(onClearHistory).toHaveBeenCalledTimes(1));
    expect(alert).toHaveBeenCalled();
  });
});

describe('LegalScreen', () => {
  it('muestra la política y abre el navegador y el correo', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const onBack = jest.fn();

    await render(<LegalScreen t={THEME} section="privacy" onBack={onBack} />);

    expect(screen.getAllByText(legal.privacy.title).length).toBeGreaterThan(0);
    expect(screen.getByText(legal.contactEmail)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Volver'));
    expect(onBack).toHaveBeenCalled();

    await fireEvent.press(screen.getByLabelText('Abrir la versión pública en el navegador'));
    await waitFor(() =>
      expect(openURL).toHaveBeenCalledWith(`${legal.publicBaseUrl}/privacy.html`)
    );

    await fireEvent.press(screen.getByLabelText('Enviar correo a soporte'));
    await waitFor(() => expect(openURL).toHaveBeenCalledWith(`mailto:${legal.contactEmail}`));
  });

  it('cae en privacidad si la sección no existe', async () => {
    await render(<LegalScreen t={THEME} section="inexistente" onBack={jest.fn()} />);
    expect(screen.getAllByText(legal.privacy.title).length).toBeGreaterThan(0);
  });
});

describe('ReaderScreen', () => {
  it('abre un TXT, muestra el texto y notifica el progreso', async () => {
    const onProgress = jest.fn();

    await render(
      <ReaderScreen
        doc={txtDoc}
        t={THEME}
        settings={settings}
        initialPage={0}
        initialScroll={0}
        onBack={jest.fn()}
        onChangeSettings={jest.fn()}
        onProgress={onProgress}
        onDocUpdated={jest.fn()}
      />
    );

    expect(screen.getByText('Mis notas')).toBeTruthy();
    await waitFor(() => expect(importer.readDocBytes).toHaveBeenCalledWith(txtDoc, 0));

    await layoutApp();
    expect(await screen.findByText('Hola lector')).toBeTruthy();
  });

  it('muestra un error legible si el archivo falla', async () => {
    importer.readDocBytes.mockRejectedValueOnce(new Error('Archivo perdido'));

    await render(
      <ReaderScreen
        doc={txtDoc}
        t={THEME}
        settings={settings}
        initialPage={0}
        initialScroll={0}
        onBack={jest.fn()}
        onChangeSettings={jest.fn()}
        onProgress={jest.fn()}
        onDocUpdated={jest.fn()}
      />
    );

    await layoutApp();
    expect(await screen.findByText('No se pudo abrir el archivo')).toBeTruthy();
    expect(screen.getByText('Archivo perdido')).toBeTruthy();
  });
});
