import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, HostListener } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { PaginaPublicaServicio } from '../../../servicios/pagina-publica.servicio';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-carrusel',
  standalone: true,
  imports: [CommonModule, MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './carrusel.html',
  styleUrl: './carrusel.css'
})
export class Carrusel implements OnInit, OnDestroy {
  activeIndex = 0;
  isPaused = false;
  progressPercent = 0;
  
  private readonly autoSlideIntervalMs = 6000;
  private progressIntervalTimer?: ReturnType<typeof setInterval>;

  private touchStartX = 0;
  private touchEndX = 0;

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
    this.activeIndex = (this.activeIndex + 1) % this.slides.length;
    this.resetProgress();
  }

  previousSlide(): void {
    if (!this.slides.length) return;
    this.activeIndex = (this.activeIndex - 1 + this.slides.length) % this.slides.length;
    this.resetProgress();
  }

  goToSlide(index: number): void {
    if (index === this.activeIndex) return;
    this.activeIndex = index;
    this.restartAutoSlide();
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

  onTouchStart(event: TouchEvent): void {
    this.touchStartX = event.changedTouches[0].screenX;
  }

  onTouchEnd(event: TouchEvent): void {
    this.touchEndX = event.changedTouches[0].screenX;
    this.handleSwipe();
  }

  private handleSwipe(): void {
    const swipeThreshold = 40;
    if (this.touchEndX < this.touchStartX - swipeThreshold) {
      this.nextSlide();
      this.restartAutoSlide();
    } else if (this.touchEndX > this.touchStartX + swipeThreshold) {
      this.previousSlide();
      this.restartAutoSlide();
    }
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
    this.progressPercent = 0;
    
    const stepMs = 50;
    const totalSteps = this.autoSlideIntervalMs / stepMs;
    
    this.progressIntervalTimer = setInterval(() => {
      if (!this.isPaused) {
        this.progressPercent += (100 / totalSteps);
        if (this.progressPercent >= 100) {
          this.nextSlide();
        }
      }
    }, stepMs);
  }

  private stopAutoSlide(): void {
    if (this.progressIntervalTimer) {
      clearInterval(this.progressIntervalTimer);
      this.progressIntervalTimer = undefined;
    }
  }

  private resetProgress(): void {
    this.progressPercent = 0;
  }

  private restartAutoSlide(): void {
    this.startAutoSlide();
  }
}
