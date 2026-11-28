import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { PaginaPublicaServicio } from '../../../servicios/pagina-publica.servicio';

@Component({
  selector: 'app-pre-cabecera',
  standalone: true,
  imports: [IconoLucideComponent, MatIconModule],
  templateUrl: './pre-cabecera.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './pre-cabecera.css'
})
export class PreCabecera {
  readonly contenido;
  constructor(servicio: PaginaPublicaServicio) { this.contenido = servicio.contenido; }
}
