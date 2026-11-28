import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';

import { Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { PaginaPublicaServicio } from '../../../servicios/pagina-publica.servicio';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-carrusel',
  standalone: true,
  imports: [IconoLucideComponent, MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './carrusel.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './carrusel.css'
})
export class Carrusel implements OnInit, OnDestroy {
  @ViewChild('viewport') private viewport?: ElementRef<HTMLElement>;

  activeIndex = 0;
  isPaused = false;
  private readonly autoSlideIntervalMs = 6000;
  private autoSlideTimer?: ReturnType<typeof setInterval>;

  constructor(private pagina: PaginaPublicaServicio) {}

  get slides() {
    return this.pagina.contenido().slides.map(s => ({
      title: s.titulo,
      summary: s.resumen,
      detail: s.detalle,
      image: s.imagen_url
    }));
  }

  get activeSlide() {
    return this.slides[this.activeIndex] || this.slides[0];
  }

  ngOnInit(): void {
    this.startAutoSlide();
  }

  ngOnDestroy(): void {
    this.stopAutoSlide();
  }

  nextSlide(): void {
    if (!this.slides.length) return;
    this.goToSlide((this.activeIndex + 1) % this.slides.length);
  }

  previousSlide(): void {
    if (!this.slides.length) return;
    this.goToSlide((this.activeIndex - 1 + this.slides.length) % this.slides.length);
  }

  goToSlide(index: number): void {
    this.activeIndex = index;
    this.scrollToActiveSlide();
    this.restartAutoSlide();
  }

  onScroll(): void {
    const element = this.viewport?.nativeElement;
    if (!element?.clientWidth) return;
    this.activeIndex = Math.round(element.scrollLeft / element.clientWidth);
  }

  pauseAutoSlide(): void {
    this.isPaused = true;
  }

  resumeAutoSlide(): void {
    this.isPaused = false;
  }

  @HostListener('window:keydown', ['$event'])
  handleKeyDown(event: KeyboardEvent): void {
    if (event.key === 'ArrowRight') {
      this.nextSlide();
      this.restartAutoSlide();
    } else if (event.key === 'ArrowLeft') {
      this.previousSlide();
      this.restartAutoSlide();
    }
  }

  @HostListener('window:resize')
  onResize(): void {
    this.scrollToActiveSlide('auto');
  }

  abrirWhatsApp(): void {
    const numero = (this.pagina.contenido().whatsapp || '').replace(/\D/g, '');
    const mensaje = `Hola, quiero consultar por ${this.activeSlide?.title || 'productos'}.`;
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`, '_blank');
  }

  usarSlideFallback(evento: Event): void {
    const imagen = evento.target as HTMLImageElement;
    imagen.onerror = null;
    imagen.src = 'assets/images/carusel/carousel-2.svg';
  }

  private startAutoSlide(): void {
    this.stopAutoSlide();
    this.autoSlideTimer = setInterval(() => {
      if (!this.isPaused) this.nextSlide();
    }, this.autoSlideIntervalMs);
  }

  private stopAutoSlide(): void {
    if (this.autoSlideTimer) {
      clearInterval(this.autoSlideTimer);
      this.autoSlideTimer = undefined;
    }
  }

  private scrollToActiveSlide(behavior: ScrollBehavior = 'smooth'): void {
    const element = this.viewport?.nativeElement;
    if (!element) return;
    element.scrollTo({ left: this.activeIndex * element.clientWidth, behavior });
  }

  private restartAutoSlide(): void {
    this.startAutoSlide();
  }
}
