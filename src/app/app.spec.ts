import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { ConfiguracionEmpresaServicio } from './servicios/configuracion-empresa.servicio';
import { PAGINA_PUBLICA_BASE, PaginaPublicaServicio } from './servicios/pagina-publica.servicio';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: PaginaPublicaServicio, useValue: { contenido: signal(structuredClone(PAGINA_PUBLICA_BASE)) } },
        { provide: ConfiguracionEmpresaServicio, useValue: {
          configuracion: signal({ nombreEmpresa: 'Pollo Fresco', logoUrl: '' }), cargada: signal(true)
        } }
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('muestra el contenido público y el área de navegación', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('main router-outlet')).toBeTruthy();
    expect(compiled.querySelector('app-barra-navegacion')).toBeTruthy();
    expect(compiled.querySelector('app-pie-pagina')).toBeTruthy();
  });
});
