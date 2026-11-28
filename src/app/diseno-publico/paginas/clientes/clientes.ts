import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { PaginaPublicaServicio } from '../../../servicios/pagina-publica.servicio';


@Component({
  selector: 'app-clientes',
  standalone: true,
  imports: [IconoLucideComponent, MatCardModule, MatIconModule],
  templateUrl: './clientes.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './clientes.css'
})
export class Clientes {
  readonly contenido;
  constructor(servicio: PaginaPublicaServicio) { this.contenido = servicio.contenido; }
  usarBannerFallback(evento: Event): void {
    const imagen = evento.target as HTMLImageElement;
    imagen.onerror = null;
    imagen.src = 'assets/images/banners-paginas/clientes.svg';
  }
}
