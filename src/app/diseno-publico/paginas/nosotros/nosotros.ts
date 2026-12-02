import { Component, ChangeDetectionStrategy } from '@angular/core';
import { MatCardModule } from '@angular/material/card';

import { PaginaPublicaServicio } from '../../../servicios/pagina-publica.servicio';
import { ImagenResponsiveDirective } from '../../../compartido/imagen-responsive/imagen-responsive.directive';

@Component({
  selector: 'app-nosotros',
  standalone: true,
  imports: [ImagenResponsiveDirective, MatCardModule],
  templateUrl: './nosotros.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './nosotros.css'
})
export class Nosotros {
  readonly contenido;
  constructor(servicio: PaginaPublicaServicio) { this.contenido = servicio.contenido; }
}
