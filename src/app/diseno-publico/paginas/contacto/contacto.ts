import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';
import { Component, ChangeDetectionStrategy } from '@angular/core';

import { PaginaPublicaServicio } from '../../../servicios/pagina-publica.servicio';
import { ImagenResponsiveDirective } from '../../../compartido/imagen-responsive/imagen-responsive.directive';

@Component({
  selector: 'app-contacto',
  standalone: true,
  imports: [IconoLucideComponent, ImagenResponsiveDirective],
  templateUrl: './contacto.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './contacto.css'
})
export class Contacto {
  readonly contenido;
  constructor(servicio: PaginaPublicaServicio) { this.contenido = servicio.contenido; }
  abrirWhatsApp(): void { window.open(`https://wa.me/${this.contenido().whatsapp.replace(/\D/g, '')}`, '_blank', 'noopener,noreferrer'); }
}
