import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';
import { Component, ChangeDetectionStrategy } from '@angular/core';

import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { PaginaPublicaServicio } from '../../../servicios/pagina-publica.servicio';
import { ImagenResponsiveDirective } from '../../../compartido/imagen-responsive/imagen-responsive.directive';

@Component({
  selector: 'app-ofertas',
  standalone: true,
  imports: [IconoLucideComponent, ImagenResponsiveDirective, MatButtonModule, MatIconModule],
  templateUrl: './ofertas.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './ofertas.css'
})
export class Ofertas {
  readonly contenido;

  constructor(servicio: PaginaPublicaServicio) {
    this.contenido = servicio.contenido;
  }

  get whatsappDisponible(): boolean {
    return Boolean((this.contenido().whatsapp || '').replace(/\D/g, ''));
  }

  consultarPorWhatsApp(): void {
    const numero = (this.contenido().whatsapp || '').replace(/\D/g, '');
    if (!numero) return;
    const mensaje = 'Hola, quisiera recibir información sobre las próximas ofertas y combos.';
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`, '_blank');
  }
  consultarOferta(titulo: string): void {
    const numero = (this.contenido().whatsapp || '').replace(/\D/g, '');
    if (!numero) return;
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent('Hola, deseo consultar por la oferta: ' + titulo)}`, '_blank');
  }
}
