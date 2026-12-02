import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';
import { Carrusel } from '../../estructura/carrusel/carrusel';
import { PaginaPublicaServicio } from '../../../servicios/pagina-publica.servicio';
import { ImagenResponsiveDirective } from '../../../compartido/imagen-responsive/imagen-responsive.directive';

@Component({
  selector: 'app-inicio',
  standalone: true,
  imports: [IconoLucideComponent, ImagenResponsiveDirective, Carrusel, RouterLink],
  templateUrl: './inicio.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './inicio.css'
})
export class Inicio implements AfterViewInit, OnDestroy {
  private readonly elemento = inject(ElementRef<HTMLElement>);
  private observador?: IntersectionObserver;
  readonly contenido;

  constructor(servicio: PaginaPublicaServicio) { this.contenido = servicio.contenido; }

  ngAfterViewInit(): void {
    const raiz = this.elemento.nativeElement as HTMLElement;
    const elementos = new Set<HTMLElement>();
    const franja = raiz.querySelector<HTMLElement>('.inicio__trust');
    if (franja) elementos.add(franja);

    raiz.querySelectorAll<HTMLElement>('[data-reveal]').forEach(elemento => elementos.add(elemento));
    raiz.querySelectorAll<HTMLElement>('[data-reveal-group]').forEach(grupo => {
      grupo.querySelectorAll<HTMLElement>('[data-reveal-item]').forEach((elemento, indice) => {
        elemento.style.setProperty('--reveal-delay', `${indice * 90}ms`);
        elementos.add(elemento);
      });
    });

    const reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    elementos.forEach(elemento => elemento.classList.add('reveal-motion'));

    if (reducirMovimiento || !('IntersectionObserver' in window)) {
      elementos.forEach(elemento => elemento.classList.add('is-visible'));
      return;
    }

    this.observador = new IntersectionObserver(entradas => {
      entradas.forEach(entrada => {
        if (!entrada.isIntersecting) return;
        const elemento = entrada.target as HTMLElement;
        elemento.classList.add('is-visible');
        this.observador?.unobserve(elemento);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -10% 0px' });

    elementos.forEach(elemento => this.observador?.observe(elemento));
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
  }

  abrirWhatsApp(): void {
    const numero = this.contenido().whatsapp.replace(/\D/g, '');
    window.open(`https://wa.me/${numero}`, '_blank', 'noopener,noreferrer');
  }
}

