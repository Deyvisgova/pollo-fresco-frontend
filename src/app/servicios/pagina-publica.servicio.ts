import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { SesionServicio } from './sesion.servicio';

export interface PaginaPublicaContenido {
  titulo_portada: string; descripcion_portada: string;
  slides: Array<{ titulo: string; resumen: string; detalle: string; imagen_url: string }>;
  banner_nosotros_url: string; banner_productos_url: string; banner_clientes_url: string; banner_contacto_url: string;
  titulo_nosotros: string; descripcion_nosotros: string; mision: string; vision: string; valores: string;
  titulo_productos: string; descripcion_productos: string; titulo_clientes: string; descripcion_clientes: string;
  testimonios: Array<{ autor: string; texto: string }>;
  titulo_contacto: string; descripcion_contacto: string; descripcion_footer: string;
  direccion: string; horario: string; telefono: string; whatsapp: string; correo: string;
  facebook_url: string; instagram_url: string; tiktok_url: string;
  mostrar_nosotros: boolean; mostrar_contacto: boolean;
  ofertas?: CmsOfertaPublica[];
  productos_catalogo?: CmsProductoPublico[];
}

export interface CmsMultimedia { cms_multimedia_id: number; tipo: 'imagen'|'video'; categoria: string; nombre_original: string; texto_alternativo?: string; url: string; }
export interface CmsOferta { cms_oferta_id?: number; producto_id?: number|null; titulo: string; descripcion?: string; precio_normal?: number|null; precio_promocional?: number|null; cms_multimedia_id?: number|null; inicia_en?: string|null; finaliza_en?: string|null; activa: boolean; orden?: number; }
export interface CmsOfertaPublica extends CmsOferta { imagen_url?: string|null; }
export interface CmsProducto { producto_id: number; nombre: string; activo: boolean|number; grupo_venta: string; }
export interface CmsProductoPublico { producto_id: number; titulo_publico?: string|null; nombre?: string; descripcion?: string|null; precio_referencia?: number|null; cms_multimedia_id?: number|null; visible: boolean|number; orden?: number; imagen_url?: string|null; }
export interface CmsVersion { cms_version_id: number; numero: number; publicado_en: string; }
export interface CmsEstado { borrador: PaginaPublicaContenido; publicado: PaginaPublicaContenido; tiene_cambios: boolean; publicado_en?: string|null; versiones: CmsVersion[]; multimedia: CmsMultimedia[]; ofertas: CmsOferta[]; productos: CmsProducto[]; productos_publicos: CmsProductoPublico[]; }

export const PAGINA_PUBLICA_BASE: PaginaPublicaContenido = {
  titulo_portada: 'Pollo fresco, directo del mercado a tu cocina',
  descripcion_portada: 'Seleccionamos cada producto para asegurar calidad, sabor y atencion confiable.',
  titulo_nosotros: 'Tradicion de Pollo Fresco en el mercado Ayaymama',
  slides: [
    { titulo: 'Pollo entero', resumen: 'Frescura diaria lista para tu cocina.', detalle: 'Seleccionado para hogares y negocios.', imagen_url: 'assets/images/carusel/carousel-2.svg' },
    { titulo: 'Cortes premium', resumen: 'Cortes limpios y listos para preparar.', detalle: 'Presentaciones para cada necesidad.', imagen_url: 'assets/images/carusel/carousel-1.svg' },
    { titulo: 'Atencion mayorista', resumen: 'Abastecimiento coordinado para tu negocio.', detalle: 'Pedidos y entregas planificadas.', imagen_url: 'assets/images/carusel/carousel-3.svg' }
  ],
  banner_nosotros_url: 'assets/images/banners-paginas/nosotros.svg', banner_productos_url: 'assets/images/banners-paginas/productos.svg',
  banner_clientes_url: 'assets/images/banners-paginas/clientes.svg', banner_contacto_url: 'assets/images/banners-paginas/contacto.svg',
  descripcion_nosotros: 'Somos un equipo familiar que abastece hogares y negocios con productos frescos.',
  mision: 'Ofrecer productos de confianza con atencion cercana.', vision: 'Ser la opcion favorita por nuestra calidad diaria.',
  valores: 'Honestidad, higiene, puntualidad y compromiso.', direccion: 'Mercado Ayaymama - Pollo Fresco',
  titulo_productos: 'Productos frescos y listos para vender', descripcion_productos: 'Seleccionamos y preparamos cada pedido con cuidado.',
  titulo_clientes: 'Clientes que confian en nosotros', descripcion_clientes: 'Negocios y familias que valoran nuestra calidad.',
  testimonios: [
    { autor: 'Polleria Don Lucho', texto: 'Siempre encuentro productos frescos y el pedido llega puntual.' },
    { autor: 'Restaurante La Parra', texto: 'Buena atencion y precios claros.' },
    { autor: 'Familia Ramos', texto: 'Compramos cada semana y recibimos una excelente atencion.' }
  ],
  titulo_contacto: 'Contactanos en el mercado Ayaymama', descripcion_contacto: 'Coordinemos tu pedido diario o mayorista.',
  descripcion_footer: 'Productos frescos con atencion diaria y entregas coordinadas.',
  horario: 'Lunes a Domingo 6:00 - 19:00', telefono: '+51 965 432 100', whatsapp: '51965432100',
  correo: 'ventas@pollofresco.pe', facebook_url: '', instagram_url: '', tiktok_url: '',
  mostrar_nosotros: true, mostrar_contacto: true
};

@Injectable({ providedIn: 'root' })
export class PaginaPublicaServicio {
  readonly contenido = signal<PaginaPublicaContenido>(PAGINA_PUBLICA_BASE);
  constructor(private http: HttpClient, private sesion: SesionServicio) { this.cargar(); }
  cargar(): void {
    this.precargarBanners(PAGINA_PUBLICA_BASE);
    this.http.get<PaginaPublicaContenido>('/api/pagina-publica').subscribe({
      next: r => {
        this.precargarBanners(r).finally(() => this.contenido.set(r));
      }
    });
  }
  obtener(): Observable<PaginaPublicaContenido> { return this.http.get<PaginaPublicaContenido>('/api/pagina-publica').pipe(tap(r => this.contenido.set(r))); }
  obtenerCms(): Observable<CmsEstado> { return this.http.get<CmsEstado>('/api/cms/pagina-publica', { headers: this.headers() }); }
  guardarBorrador(datos: PaginaPublicaContenido): Observable<any> { return this.http.put('/api/cms/pagina-publica/borrador', datos, { headers: this.headers() }); }
  publicar(): Observable<any> { return this.http.post('/api/cms/pagina-publica/publicar', {}, { headers: this.headers() }).pipe(tap(() => this.cargar())); }
  restaurar(versionId: number): Observable<any> { return this.http.post(`/api/cms/pagina-publica/versiones/${versionId}/restaurar`, {}, { headers: this.headers() }); }
  subirMultimedia(archivo: File, categoria = 'general', textoAlternativo = ''): Observable<any> { const f = new FormData(); f.append('archivo', archivo); f.append('categoria', categoria); f.append('texto_alternativo', textoAlternativo); return this.http.post('/api/cms/multimedia', f, { headers: this.headers() }); }
  eliminarMultimedia(id: number): Observable<any> { return this.http.delete(`/api/cms/multimedia/${id}`, { headers: this.headers() }); }
  guardarOferta(oferta: CmsOferta): Observable<any> { const id = oferta.cms_oferta_id; return id ? this.http.put(`/api/cms/ofertas/${id}`, oferta, { headers: this.headers() }) : this.http.post('/api/cms/ofertas', oferta, { headers: this.headers() }); }
  eliminarOferta(id: number): Observable<any> { return this.http.delete(`/api/cms/ofertas/${id}`, { headers: this.headers() }); }
  guardarProductoPublico(productoId: number, datos: CmsProductoPublico): Observable<any> { return this.http.put(`/api/cms/productos/${productoId}`, datos, { headers: this.headers() }); }
  private headers(): HttpHeaders { const t = this.sesion.obtenerToken(); return new HttpHeaders(t ? { Authorization: `Bearer ${t}` } : {}); }
  private precargarBanners(datos: PaginaPublicaContenido): Promise<unknown[]> {
    const urls = [
      datos.banner_nosotros_url,
      datos.banner_productos_url,
      datos.banner_clientes_url,
      datos.banner_contacto_url,
      ...datos.slides.map(slide => slide.imagen_url),
    ].filter(Boolean);

    return Promise.allSettled(urls.map(url => new Promise<void>(resolve => {
      const imagen = new Image();
      imagen.onload = () => resolve();
      imagen.onerror = () => resolve();
      imagen.src = url;
    })));
  }
}
