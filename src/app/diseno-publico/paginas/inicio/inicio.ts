import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';
import { AfterViewInit, Component, ElementRef, OnDestroy, inject, ChangeDetectionStrategy } from '@angular/core';

import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { Carrusel } from '../../estructura/carrusel/carrusel';
import { PaginaPublicaServicio } from '../../../servicios/pagina-publica.servicio';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [IconoLucideComponent, Carrusel, MatButtonModule, MatCardModule, MatIconModule, RouterLink],
  templateUrl: './inicio.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './inicio.css'
})
export class Inicio implements AfterViewInit, OnDestroy {
  private readonly elemento = inject(ElementRef<HTMLElement>);
  private animaciones?: { revert(): void };
  private destruido = false;
  readonly contenido;

  constructor(servicio: PaginaPublicaServicio) { this.contenido = servicio.contenido; }

  ngAfterViewInit(): void {
    void Promise.all([
      import('gsap'),
      import('gsap/ScrollTrigger')
    ]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (this.destruido) return;

      gsap.registerPlugin(ScrollTrigger);
      const animaciones = gsap.matchMedia();
      this.animaciones = animaciones;
      animaciones.add(
        { reducirMovimiento: '(prefers-reduced-motion: reduce)' },
        (contexto) => {
          if (contexto.conditions?.['reducirMovimiento']) return;

          gsap.from('app-carrusel', {
            autoAlpha: 0,
            y: -36,
            scale: 0.97,
            duration: 1,
            ease: 'back.out(1.35)'
          });

          gsap.from('.inicio__encabezado > *', {
            autoAlpha: 0,
            y: 24,
            duration: 0.65,
            stagger: 0.1,
            ease: 'power2.out'
          });

          gsap.from('.inicio__metricas article', {
            autoAlpha: 0,
            x: 32,
            duration: 0.65,
            stagger: 0.12,
            ease: 'power2.out'
          });

          const secciones = gsap.utils.toArray<HTMLElement>('[data-reveal]');
          secciones.forEach((seccion) => {
            const tarjetas = seccion.querySelectorAll<HTMLElement>('[data-reveal-card]');

            gsap.from(seccion, {
              autoAlpha: 0,
              y: 34,
              duration: 0.75,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: seccion,
                start: 'top 86%',
                once: true
              }
            });

            if (tarjetas.length) {
              gsap.from(tarjetas, {
                autoAlpha: 0,
                y: 28,
                duration: 0.65,
                stagger: 0.1,
                ease: 'power2.out',
                scrollTrigger: {
                  trigger: seccion,
                  start: 'top 78%',
                  once: true
                }
              });
            }
          });

          ScrollTrigger.refresh();
        },
        this.elemento.nativeElement
      );
    });
  }

  ngOnDestroy(): void {
    this.destruido = true;
    this.animaciones?.revert();
  }

  abrirWhatsApp(): void { window.open(`https://wa.me/${this.contenido().whatsapp.replace(/\D/g, '')}`, '_blank'); }
}
