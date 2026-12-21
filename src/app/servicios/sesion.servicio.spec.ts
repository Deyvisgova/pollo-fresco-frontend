import { vi } from 'vitest';
import { SesionServicio } from './sesion.servicio';

describe('SesionServicio', () => {
  const usuario = { id: 1, name: 'Prueba', email: 'qa@example.test', role: 'vendor' };
  let sesion: SesionServicio;

  beforeEach(() => {
    sesion = new SesionServicio();
    sesion.limpiarSesion();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    sesion.limpiarSesion();
  });

  it('guarda el rol en la pestaña actual', () => {
    sesion.guardarSesion(usuario, 'prueba');
    expect(sesion.usuarioEsRol('vendedor')).toBe(true);
    expect(sesion.usuarioEsRol('admin')).toBe(false);
    expect(localStorage.getItem('token_api')).toBeNull();
  });

  it('borra usuario y token al cerrar la sesión', () => {
    sesion.guardarSesion(usuario, 'prueba');
    sesion.limpiarSesion();
    expect(sesion.obtenerUsuario()).toBeNull();
    expect(sesion.obtenerToken()).toBeNull();
  });

  it('vence al cumplir ocho horas', () => {
    const inicio = Date.now();
    const reloj = vi.spyOn(Date, 'now').mockReturnValue(inicio);
    sesion.guardarSesion(usuario, 'prueba');
    reloj.mockReturnValue(inicio + 8 * 3600000 - 1);
    expect(sesion.obtenerToken()).toBe('prueba');
    reloj.mockReturnValue(inicio + 8 * 3600000);
    expect(sesion.obtenerToken()).toBeNull();
    expect(sesion.obtenerUsuario()).toBeNull();
  });
});
