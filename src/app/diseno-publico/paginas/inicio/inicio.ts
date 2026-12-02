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
  styleUrls: ['./inicio.css', './inicio-catalogo.css']
})
export class Inicio implements AfterViewInit, OnDestroy {
  private readonly elemento = inject(ElementRef<HTMLElement>);
  private observador?: IntersectionObserver;
  readonly contenido;

  constructor(servicio: PaginaPublicaServicio) { this.contenido = servicio.contenido; }

  get catalogoLineas() {
    const productos = this.contenido().productos_catalogo || [];
    const grupos = new Map<string, typeof productos>();
    for (const producto of productos) {
      const categoria = producto.categoria?.trim() || 'Otros productos';
      const clave = categoria.toLocaleLowerCase();
      grupos.set(clave, [...(grupos.get(clave) || []), producto]);
    }
    return Array.from(grupos.entries()).map(([clave, items], indice) => {
      const titulo = items[0].categoria?.trim() || 'Otros productos';
      const normalizado = titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
      const clase = normalizado.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'productos';
      const icono = normalizado.includes('huevo') ? 'egg' : normalizado.includes('congel') ? 'snowflake' : normalizado.includes('pollo') ? 'drumstick' : 'shopping-basket';
      const nombres = items.map(item => item.nombre).filter(Boolean).join(', ');
      const descripcion = items.map(item => item.descripcion).find(Boolean) || `${items.length} producto${items.length === 1 ? '' : 's'} para consultar por WhatsApp.`;
      return {
        grupo: clave,
        clase,
        etiqueta: `${String(indice + 1).padStart(2, '0')} / ${titulo}`,
        titulo,
        descripcion: nombres ? `${descripcion} Productos: ${nombres}.` : descripcion,
        icono,
        imagen: items.find(item => item.imagen_url)?.imagen_url || ''
      };
    });
  }

  get tituloCatalogo(): string {
    const titulo = this.contenido().inicio_bloques.catalogo.titulo;
    return titulo === 'Tres líneas, una compra más simple' && this.catalogoLineas.length !== 3
      ? 'Productos para una compra más simple'
      : titulo;
  }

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

