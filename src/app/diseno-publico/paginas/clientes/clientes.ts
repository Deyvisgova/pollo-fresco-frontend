import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { PaginaPublicaServicio } from '../../../servicios/pagina-publica.servicio';
import { ImagenResponsiveDirective } from '../../../compartido/imagen-responsive/imagen-responsive.directive';


@Component({
  selector: 'app-clientes',
  standalone: true,
  imports: [IconoLucideComponent, ImagenResponsiveDirective, MatCardModule, MatIconModule],
  templateUrl: './clientes.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './clientes.css'
})
export class Clientes {
  readonly contenido;
  constructor(servicio: PaginaPublicaServicio) { this.contenido = servicio.contenido; }
}
