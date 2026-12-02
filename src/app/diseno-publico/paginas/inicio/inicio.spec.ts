import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Inicio } from './inicio';
import { PAGINA_PUBLICA_BASE, PaginaPublicaServicio } from '../../../servicios/pagina-publica.servicio';

describe('Inicio image from CMS', () => {
  const contenido = signal(structuredClone(PAGINA_PUBLICA_BASE));

  beforeEach(async () => {
    contenido.set(structuredClone(PAGINA_PUBLICA_BASE));
    await TestBed.configureTestingModule({
      imports: [Inicio],
      providers: [
        provideRouter([]),
        { provide: PaginaPublicaServicio, useValue: { contenido } }
      ]
    }).compileComponents();
  });

  it('starts empty without rendering the removed local illustration', () => {
    const fixture = TestBed.createComponent(Inicio);
    fixture.nativeElement.style.width = '1440px';
    fixture.detectChanges();

    expect(contenido().imagen_inicio_url).toBe('');
    expect(fixture.nativeElement.querySelector('.inicio__image-main img')).toBeNull();
    expect(fixture.nativeElement.querySelector('img[src*="pollo-gallina.svg"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('.inicio__story-visual').getBoundingClientRect().height).toBeGreaterThan(0);
    expect(fixture.nativeElement.querySelector('.section-copy h2')?.textContent).toContain(PAGINA_PUBLICA_BASE.titulo_portada);
    expect(fixture.nativeElement.querySelector('.section-copy .actions a')?.textContent).toContain('Explorar catálogo');
    expect(fixture.nativeElement.querySelector('.section-copy .actions button')?.textContent).toContain('Consultar disponibilidad');

    fixture.destroy();
  });

  it('hides a failed CMS image without replacing it with a fallback', () => {
    contenido.set({ ...structuredClone(PAGINA_PUBLICA_BASE), imagen_inicio_url: '/api/pagina-publica/multimedia/123' });
    const fixture = TestBed.createComponent(Inicio);
    fixture.detectChanges();
    const imagen: HTMLImageElement = fixture.nativeElement.querySelector('.inicio__image-main img');

    expect(imagen).toBeTruthy();
    imagen.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(imagen.hidden).toBeTrue();
    expect(imagen.getAttribute('src')).toBeNull();
    expect(imagen.getAttribute('srcset')).toBeNull();

    fixture.destroy();
  });
});
