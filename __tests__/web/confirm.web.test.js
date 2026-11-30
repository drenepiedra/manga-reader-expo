import { confirmAction, notify } from '../../src/confirm.web';

describe('confirm.web', () => {
  it('confirmAction devuelve la respuesta del navegador', async () => {
    const confirm = jest.spyOn(window, 'confirm').mockReturnValueOnce(true);
    await expect(confirmAction('¿Borrar?', 'No se puede deshacer')).resolves.toBe(true);
    expect(confirm).toHaveBeenCalledWith('¿Borrar?\n\nNo se puede deshacer');

    confirm.mockReturnValueOnce(false);
    await expect(confirmAction('¿Borrar?')).resolves.toBe(false);
    expect(confirm).toHaveBeenLastCalledWith('¿Borrar?');
  });

  it('notify usa window.alert con título y mensaje', () => {
    const alert = jest.spyOn(window, 'alert').mockImplementation(() => {});
    notify('Aviso', 'Detalle');
    expect(alert).toHaveBeenCalledWith('Aviso\n\nDetalle');

    notify('Solo título');
    expect(alert).toHaveBeenLastCalledWith('Solo título');
  });
});
