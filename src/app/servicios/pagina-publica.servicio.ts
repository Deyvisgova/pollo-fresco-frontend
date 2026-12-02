import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { SesionServicio } from './sesion.servicio';

export interface InicioBloquesContenido {
  confianza: Array<{ titulo: string; detalle: string }>;
  presentacion: { etiqueta: string; texto_apoyo: string; nota_superior: string; nota_principal: string };
  catalogo: { etiqueta: string; titulo: string; descripcion: string; lineas: Array<{ etiqueta: string; titulo: string; descripcion: string }> };
  proceso: { etiqueta: string; titulo: string; descripcion: string; pasos: Array<{ titulo: string; descripcion: string }> };
  razones: { etiqueta: string; titulo: string; items: Array<{ titulo: string; descripcion: string }> };
  cierre: { etiqueta: string; titulo: string };
}

export interface PaginaPublicaContenido {
  titulo_portada: string; descripcion_portada: string;
  imagen_inicio_url: string;
  inicio_bloques: InicioBloquesContenido;
  slides: Array<{ titulo: string; resumen: string; detalle: string; imagen_url: string }>;
  banner_nosotros_url: string; banner_productos_url: string; banner_ofertas_url: string; banner_clientes_url: string; banner_contacto_url: string;
  titulo_nosotros: string; descripcion_nosotros: string; mision: string; vision: string; valores: string;
  titulo_productos: string; descripcion_productos: string; titulo_clientes: string; descripcion_clientes: string;
  testimonios: Array<{ autor: string; texto: string }>;
  logos_clientes: Array<{ nombre: string; imagen_url: string; enlace: string }>;
  titulo_contacto: string; descripcion_contacto: string; descripcion_footer: string;
  direccion: string; horario: string; telefono: string; whatsapp: string; correo: string;
  facebook_url: string; instagram_url: string; tiktok_url: string;
  mostrar_nosotros: boolean; mostrar_contacto: boolean;
  ofertas?: CmsOfertaPublica[];
  productos_catalogo?: CmsCatalogoProducto[];
}

export interface CmsMultimedia { cms_multimedia_id: number; tipo: 'imagen'|'video'; categoria: string; nombre_original: string; texto_alternativo?: string; url: string; tamano?: number; ancho?: number|null; alto?: number|null; mime?: string; }
export interface CmsOferta { cms_oferta_id?: number; producto_id?: number|null; titulo: string; descripcion?: string; precio_normal?: number|null; precio_promocional?: number|null; cms_multimedia_id?: number|null; inicia_en?: string|null; finaliza_en?: string|null; activa: boolean; orden?: number; }
export interface CmsOfertaPublica extends CmsOferta { imagen_url?: string|null; }
export interface CmsProducto { producto_id: number; nombre: string; activo: boolean|number; grupo_venta: string; }
export interface CmsCatalogoProducto { cms_catalogo_publico_id: number; nombre: string; categoria: string; precio_referencia: number|null; descripcion: string|null; cms_multimedia_id: number|null; visible: boolean|number; orden: number; imagen_url?: string|null; }
export interface CmsVersion { cms_version_id: number; numero: number; publicado_en: string; }
export interface CmsEstado { borrador: PaginaPublicaContenido; publicado: PaginaPublicaContenido; tiene_cambios: boolean; publicado_en?: string|null; versiones: CmsVersion[]; multimedia: CmsMultimedia[]; ofertas: CmsOferta[]; productos: CmsProducto[]; catalogo_publico: CmsCatalogoProducto[]; }

export const PAGINA_PUBLICA_BASE: PaginaPublicaContenido = {
  titulo_portada: 'Pollo fresco, directo del mercado a tu cocina',
  imagen_inicio_url: '',
  descripcion_portada: 'Seleccionamos cada producto para asegurar calidad, sabor y atencion confiable.',
  inicio_bloques: {
    confianza: [
      { titulo: 'Atención diaria', detalle: 'Lunes a Domingo' },
      { titulo: 'Selección cuidada', detalle: 'Productos revisados' },
      { titulo: 'Entrega coordinada', detalle: 'Hogar y negocio' },
      { titulo: 'Respuesta directa', detalle: 'Consulta por WhatsApp' }
    ],
    presentacion: {
      etiqueta: 'Comprar bien empieza aquí',
      texto_apoyo: 'Te ayudamos a elegir la presentación y cantidad adecuada, con información clara antes de confirmar tu pedido.',
      nota_superior: 'Compra con confianza',
      nota_principal: 'Atención clara y cercana'
    },
    catalogo: {
      etiqueta: 'Nuestro catálogo',
      titulo: 'Tres líneas, una compra más simple',
      descripcion: 'Encuentra rápidamente lo que necesitas y consulta la disponibilidad del día.',
      lineas: [
        { etiqueta: '01 / Frescos', titulo: 'Pollo y gallina', descripcion: 'Cortes y presentaciones para la cocina diaria o el abastecimiento de tu negocio.' },
        { etiqueta: '02 / Prácticos', titulo: 'Congelados', descripcion: 'Opciones seleccionadas y listas para organizar mejor cada preparación.' },
        { etiqueta: '03 / Esenciales', titulo: 'Huevos', descripcion: 'Presentaciones para hogares, tiendas y negocios según tu necesidad.' }
      ]
    },
    proceso: {
      etiqueta: 'A tu ritmo', titulo: 'Menos vueltas. Más claridad.',
      descripcion: 'Pregunta, elige y coordina. Nuestro proceso está pensado para que sepas qué sigue en cada momento.',
      pasos: [
        { titulo: 'Explora', descripcion: 'Revisa las líneas disponibles sin perderte entre opciones.' },
        { titulo: 'Confirma', descripcion: 'Consulta precio, cantidad y presentación por un canal directo.' },
        { titulo: 'Coordina', descripcion: 'Define el recojo o la entrega de manera sencilla.' }
      ]
    },
    razones: {
      etiqueta: 'Servicio que acompaña', titulo: 'Lo importante no es solo qué compras, sino cómo te atendemos.',
      items: [
        { titulo: 'Selección diaria', descripcion: 'Cuidamos la presentación de los productos antes de preparar tu pedido.' },
        { titulo: 'Cantidades claras', descripcion: 'Coordinamos contigo la presentación adecuada para evitar confusiones.' },
        { titulo: 'Atención cercana', descripcion: 'Resolvemos tus dudas antes de que tomes una decisión.' }
      ]
    },
    cierre: { etiqueta: '¿Listo para elegir?', titulo: 'Tu próximo pedido empieza con un mensaje.' }
  },
  titulo_nosotros: 'Tradicion de Pollo Fresco en el mercado Ayaymama',
  slides: [
    { titulo: 'Pollo entero', resumen: 'Frescura diaria lista para tu cocina.', detalle: 'Seleccionado para hogares y negocios.', imagen_url: '' },
    { titulo: 'Cortes premium', resumen: 'Cortes limpios y listos para preparar.', detalle: 'Presentaciones para cada necesidad.', imagen_url: '' },
    { titulo: 'Atencion mayorista', resumen: 'Abastecimiento coordinado para tu negocio.', detalle: 'Pedidos y entregas planificadas.', imagen_url: '' }
  ],
  banner_nosotros_url: '', banner_productos_url: '',
  banner_ofertas_url: '',
  banner_clientes_url: '', banner_contacto_url: '',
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
  logos_clientes: [
    { nombre: 'Polleria Don Lucho', imagen_url: '', enlace: '' },
    { nombre: 'Restaurante La Parra', imagen_url: '', enlace: '' }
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
    this.http.get<PaginaPublicaContenido>('/api/pagina-publica').subscribe({
      next: r => this.contenido.set(r)
    });
  }
  obtener(): Observable<PaginaPublicaContenido> { return this.http.get<PaginaPublicaContenido>('/api/pagina-publica').pipe(tap(r => this.contenido.set(r))); }
  obtenerCms(): Observable<CmsEstado> { return this.http.get<CmsEstado>('/api/cms/pagina-publica', { headers: this.headers() }); }
  guardarBorrador(datos: PaginaPublicaContenido): Observable<any> { return this.http.put('/api/cms/pagina-publica/borrador', datos, { headers: this.headers() }); }
  publicar(): Observable<any> { return this.http.post('/api/cms/pagina-publica/publicar', {}, { headers: this.headers() }).pipe(tap(() => this.cargar())); }
  restaurar(versionId: number): Observable<any> { return this.http.post(`/api/cms/pagina-publica/versiones/${versionId}/restaurar`, {}, { headers: this.headers() }); }
  subirMultimedia(archivo: File, categoria = 'general', textoAlternativo = '', perfil = 'general'): Observable<any> { const f = new FormData(); f.append('archivo', archivo); f.append('categoria', categoria); f.append('texto_alternativo', textoAlternativo); f.append('perfil', perfil); return this.http.post('/api/cms/multimedia', f, { headers: this.headers() }); }
  eliminarMultimedia(id: number): Observable<any> { return this.http.delete(`/api/cms/multimedia/${id}`, { headers: this.headers() }); }
  guardarOferta(oferta: CmsOferta): Observable<any> { const id = oferta.cms_oferta_id; return id ? this.http.put(`/api/cms/ofertas/${id}`, oferta, { headers: this.headers() }) : this.http.post('/api/cms/ofertas', oferta, { headers: this.headers() }); }
  eliminarOferta(id: number): Observable<any> { return this.http.delete(`/api/cms/ofertas/${id}`, { headers: this.headers() }); }
  listarProductosCatalogo(): Observable<CmsCatalogoProducto[]> { return this.http.get<CmsCatalogoProducto[]>('/api/cms/catalogo-publico', { headers: this.headers() }); }
  crearProductoCatalogo(datos: Omit<CmsCatalogoProducto, 'cms_catalogo_publico_id'|'imagen_url'>): Observable<{ message: string; producto: CmsCatalogoProducto }> { return this.http.post<{ message: string; producto: CmsCatalogoProducto }>('/api/cms/catalogo-publico', datos, { headers: this.headers() }); }
  guardarProductoCatalogo(id: number, datos: Omit<CmsCatalogoProducto, 'cms_catalogo_publico_id'|'imagen_url'>): Observable<{ message: string; producto: CmsCatalogoProducto }> { return this.http.put<{ message: string; producto: CmsCatalogoProducto }>(`/api/cms/catalogo-publico/${id}`, datos, { headers: this.headers() }); }
  eliminarProductoCatalogo(id: number): Observable<{ message: string }> { return this.http.delete<{ message: string }>(`/api/cms/catalogo-publico/${id}`, { headers: this.headers() }); }
  private headers(): HttpHeaders { const t = this.sesion.obtenerToken(); return new HttpHeaders(t ? { Authorization: `Bearer ${t}` } : {}); }
}
