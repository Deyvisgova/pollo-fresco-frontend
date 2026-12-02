import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { PaginaPublicaServicio } from '../../../servicios/pagina-publica.servicio';
import { ImagenResponsiveDirective } from '../../../compartido/imagen-responsive/imagen-responsive.directive';


@Component({
  selector: 'app-productos',
  standalone: true,
  imports: [IconoLucideComponent, ImagenResponsiveDirective, MatButtonModule, MatIconModule],
  templateUrl: './productos.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './productos.css'
})
export class Productos {
  readonly contenido;
  constructor(servicio: PaginaPublicaServicio) { this.contenido = servicio.contenido; }
  get catalogo() {
    const publicados = this.contenido().productos_catalogo || [];
    return publicados.map(p => ({
      id: p.cms_catalogo_publico_id,
      nombre: p.nombre || 'Producto',
      grupo: p.categoria || 'Otros productos',
      descripcion: p.descripcion || 'Consulta la presentación y disponibilidad del día.',
      precio: p.precio_referencia != null ? `S/ ${Number(p.precio_referencia).toFixed(2)}` : 'Consultar precio',
      imagen_url: p.imagen_url || ''
    }));
  }
  get lineas() {
    const grupos = new Map<string, typeof this.catalogo>();
    for (const producto of this.catalogo) {
      const categoria = producto.grupo.trim() || 'Otros productos';
      const clave = categoria.toLocaleLowerCase();
      const lista = grupos.get(clave) || [];
      lista.push(producto);
      grupos.set(clave, lista);
    }
    return Array.from(grupos.entries()).map(([clave, productos], indice) => {
      const grupo = productos[0].grupo.trim() || 'Otros productos';
      const normalizado = grupo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
      const clase = normalizado.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'productos';
      const icono = normalizado.includes('huevo') ? 'egg' : normalizado.includes('congel') ? 'snowflake' : normalizado.includes('pollo') ? 'drumstick' : 'shopping-basket';
      const descripcion = productos.map(p => p.descripcion).find(Boolean) || `${productos.length} producto${productos.length === 1 ? '' : 's'} publicado${productos.length === 1 ? '' : 's'} en esta categoría.`;
      return { grupo: clave, clase, icono, etiqueta: `${String(indice + 1).padStart(2, '0')} / ${grupo}`, nombre: grupo, descripcion, destacado: `${productos.length} producto${productos.length === 1 ? '' : 's'}`, imagen: productos.find(p => p.imagen_url)?.imagen_url || '', ejemplos: productos.map(p => p.nombre) };
    });
  }
  pedir(nombre: string): void { window.open(`https://wa.me/${this.contenido().whatsapp.replace(/\D/g,'')}?text=${encodeURIComponent('Hola, deseo consultar por '+nombre)}`,'_blank'); }
}
