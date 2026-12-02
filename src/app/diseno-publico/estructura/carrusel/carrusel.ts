import { ChangeDetectionStrategy, Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';
import { ImagenResponsiveDirective } from '../../../compartido/imagen-responsive/imagen-responsive.directive';
import { PaginaPublicaServicio } from '../../../servicios/pagina-publica.servicio';

@Component({
  selector: 'app-carrusel',
  standalone: true,
  imports: [IconoLucideComponent, ImagenResponsiveDirective, RouterLink],
  templateUrl: './carrusel.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './carrusel.css'
})
export class Carrusel implements OnInit, OnDestroy {
  activeIndex = 0;
  isPaused = false;
  private touchStartX = 0;
  private readonly autoSlideIntervalMs = 6500;
  private autoSlideTimer?: ReturnType<typeof setInterval>;

  constructor(private readonly pagina: PaginaPublicaServicio) {}

  get slides() {
    return this.pagina.contenido().slides.map(slide => ({
      title: slide.titulo, summary: slide.resumen, detail: slide.detalle, image: slide.imagen_url
    }));
  }

  get activeSlide() { return this.slides[this.activeIndex] || this.slides[0]; }

  ngOnInit(): void { this.startAutoSlide(); }
  ngOnDestroy(): void { this.stopAutoSlide(); }

  nextSlide(): void {
    if (this.slides.length) this.goToSlide((this.activeIndex + 1) % this.slides.length);
  }

  previousSlide(): void {
    if (this.slides.length) this.goToSlide((this.activeIndex - 1 + this.slides.length) % this.slides.length);
  }

  goToSlide(index: number): void {
    if (index < 0 || index >= this.slides.length || index === this.activeIndex) return;
    this.activeIndex = index;
    this.restartAutoSlide();
  }

  pauseAutoSlide(): void { this.isPaused = true; }
  resumeAutoSlide(): void { this.isPaused = false; }

  onTouchStart(event: TouchEvent): void { this.touchStartX = event.changedTouches[0]?.clientX ?? 0; }
  onTouchEnd(event: TouchEvent): void {
    const distance = (event.changedTouches[0]?.clientX ?? 0) - this.touchStartX;
    if (Math.abs(distance) < 45) return;
    distance < 0 ? this.nextSlide() : this.previousSlide();
  }

  @HostListener('window:keydown', ['$event'])
  handleKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target?.matches('input, textarea, select, [contenteditable="true"]')) return;
    if (event.key === 'ArrowRight') this.nextSlide();
    if (event.key === 'ArrowLeft') this.previousSlide();
  }

  abrirWhatsApp(): void {
    const numero = (this.pagina.contenido().whatsapp || '').replace(/\D/g, '');
    const mensaje = `Hola, quiero consultar por ${this.activeSlide?.title || 'sus productos'}.`;
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`, '_blank', 'noopener,noreferrer');
  }

  usarSlideFallback(evento: Event): void {
    const imagen = evento.target as HTMLImageElement;
    imagen.onerror = null;
    imagen.removeAttribute('srcset');
    imagen.src = 'assets/images/carusel/carousel-2.svg';
  }

  private startAutoSlide(): void {
    this.stopAutoSlide();
    this.autoSlideTimer = setInterval(() => {
      if (!this.isPaused && this.slides.length > 1) this.activeIndex = (this.activeIndex + 1) % this.slides.length;
    }, this.autoSlideIntervalMs);
  }

  private stopAutoSlide(): void {
    if (this.autoSlideTimer) clearInterval(this.autoSlideTimer);
    this.autoSlideTimer = undefined;
  }

  private restartAutoSlide(): void { this.startAutoSlide(); }
}

