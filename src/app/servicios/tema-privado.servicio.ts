import { Injectable, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';

export type TemaPrivado = 'claro' | 'oscuro';

const CLAVE_TEMA_PRIVADO = 'pollo-fresco-private-theme';
const CLASE_TEMA_OSCURO = 'tema-privado-oscuro';

@Injectable({ providedIn: 'root' })
export class TemaPrivadoServicio {
  readonly tema = signal<TemaPrivado>('claro');
  private iniciado = false;
  private rutaPrivadaActiva = false;

  constructor(private readonly router: Router) {}

  inicializar(): void {
    if (this.iniciado) return;
    this.iniciado = true;
    this.sincronizarRuta(this.router.url);
    this.router.events
      .pipe(filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd))
      .subscribe(evento => this.sincronizarRuta(evento.urlAfterRedirects));
  }

  alternar(): void {
    if (!this.rutaPrivadaActiva) return;
    this.aplicarTema(this.tema() === 'oscuro' ? 'claro' : 'oscuro', true);
  }

  private sincronizarRuta(url: string): void {
    const ruta = url.split(/[?#]/, 1)[0];
    this.rutaPrivadaActiva = ruta === '/privado' || ruta.startsWith('/privado/');
    if (!this.rutaPrivadaActiva) {
      this.tema.set('claro');
      document.body.classList.remove(CLASE_TEMA_OSCURO);
      return;
    }

    const guardado = localStorage.getItem(CLAVE_TEMA_PRIVADO);
    this.aplicarTema(guardado === 'oscuro' ? 'oscuro' : 'claro', false);
  }

  private aplicarTema(tema: TemaPrivado, guardar: boolean): void {
    this.tema.set(tema);
    document.body.classList.toggle(CLASE_TEMA_OSCURO, tema === 'oscuro');
    if (guardar) localStorage.setItem(CLAVE_TEMA_PRIVADO, tema);
  }
}
