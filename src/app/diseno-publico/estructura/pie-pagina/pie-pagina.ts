import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';
import { Component, ChangeDetectionStrategy } from '@angular/core';

import { PaginaPublicaServicio } from '../../../servicios/pagina-publica.servicio';
import { ConfiguracionEmpresaServicio } from '../../../servicios/configuracion-empresa.servicio';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-pie-pagina',
  standalone: true,
  imports: [IconoLucideComponent, RouterLink],
  templateUrl: './pie-pagina.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './pie-pagina.css'
})
export class PiePagina {
  readonly currentYear = new Date().getFullYear();
  readonly contenido;
  readonly configuracionEmpresa;

  constructor(
    servicio: PaginaPublicaServicio,
    configuracionEmpresaServicio: ConfiguracionEmpresaServicio
  ) {
    this.contenido = servicio.contenido;
    this.configuracionEmpresa = configuracionEmpresaServicio.configuracion;
  }

  enlaceRed(url: string): string {
    const valor = (url || '').trim();
    if (!valor) return '#';
    return /^https?:\/\//i.test(valor) ? valor : `https://${valor}`;
  }
}
