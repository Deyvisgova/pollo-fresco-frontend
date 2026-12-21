import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { TemaPrivadoServicio } from './tema-privado.servicio';

describe('TemaPrivadoServicio', () => {
  let eventos: Subject<unknown>;
  let router: Router;
  let urlActual: string;
  let servicio: TemaPrivadoServicio;

  beforeEach(() => {
    localStorage.removeItem('pollo-fresco-private-theme');
    document.body.classList.remove('tema-privado-oscuro');
    urlActual = '/privado/inicio';
    eventos = new Subject<unknown>();
    router = { get url() { return urlActual; }, events: eventos } as unknown as Router;
    servicio = new TemaPrivadoServicio(router);
    servicio.inicializar();
  });

  it('aplica el tema oscuro solo dentro de privado y lo restaura al volver', () => {
    servicio.alternar();
    expect(servicio.tema()).toBe('oscuro');
    expect(localStorage.getItem('pollo-fresco-private-theme')).toBe('oscuro');
    expect(document.body.classList.contains('tema-privado-oscuro')).toBe(true);

    urlActual = '/inicio';
    eventos.next(new NavigationEnd(1, '/inicio', '/inicio'));
    expect(servicio.tema()).toBe('claro');
    expect(document.body.classList.contains('tema-privado-oscuro')).toBe(false);

    urlActual = '/privado/clientes';
    eventos.next(new NavigationEnd(2, '/privado/clientes', '/privado/clientes'));
    expect(servicio.tema()).toBe('oscuro');
    expect(document.body.classList.contains('tema-privado-oscuro')).toBe(true);
  });
});
