import { PaginacionListaComponent } from '../../../compartido/paginacion-lista/paginacion-lista';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpClientModule, HttpHeaders, HttpParams } from '@angular/common/http';
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SesionServicio } from '../../../servicios/sesion.servicio';
import { FechaCalendarioComponent } from '../../../compartido/fecha-calendario/fecha-calendario';
import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';

type VistaReporte = 'resumen' | 'ventas' | 'stock' | 'cobrar' | 'proveedores' | 'delivery' | 'gastos' | 'auditoria';

interface OpcionReporte {
  codigo: VistaReporte;
  nombre: string;
  descripcion: string;
  icono: string;
}

interface ReporteApi {
  fecha_desde: string;
  fecha_hasta: string;
  resumen: Record<string, number>;
  ganancias_periodos?: Record<string, { dia: number; mes: number; anio: number }>;
  lineas_negocio?: Array<{ codigo: string; nombre: string; ventas: number; costos: number; ganancia: number; gastos: number }>;
  ventas: any[];
  stock: any[];
  cuentas_cobrar: any[];
  proveedores: any[];
  delivery: any[];
  gastos: any[];
  auditoria: any[];
}

@Component({
  selector: 'app-privado-reportes',
  standalone: true,
  imports: [PaginacionListaComponent, CommonModule, FormsModule, HttpClientModule, FechaCalendarioComponent, IconoLucideComponent],
  templateUrl: './reportes.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './reportes.css'
})
export class PrivadoReportes implements OnInit {
  nombreActividad(codigo: string | null | undefined): string {
    const nombres: Record<string, string> = {
      POLLO_GALLINA: 'Pollo + Gallina', HUEVOS: 'Huevos', CONGELADO: 'Congelados',
      CONGELADOS_HUEVOS: 'Congelados + Huevos', GENERAL: 'General'
    };
    return codigo ? (nombres[codigo] ?? codigo) : 'General';
  }

  vistaActiva: VistaReporte = 'resumen';
  fechaDesde = this.inicioMesActual();
  fechaHasta = this.finMesActual();
  cargando = false;
  descargandoPdf = false;
  cargandoDetalle = false;
  paginaDetalle = 1;
  tamanoDetalle = 15;
  totalDetalle = 0;
  private solicitudDetalle = 0;
  private solicitudResumen = 0;
  mensajeError = '';

  resumen: Record<string, number> = {};
  gananciasPeriodos: NonNullable<ReporteApi['ganancias_periodos']> = {};
  lineas: NonNullable<ReporteApi['lineas_negocio']> = [];
  periodoAplicado = { desde: '', hasta: '' };
  ventas: any[] = [];
  stock: any[] = [];
  cuentasCobrar: any[] = [];
  proveedores: any[] = [];
  delivery: any[] = [];
  gastos: any[] = [];
  auditoria: any[] = [];

  readonly gruposVistas: Array<{ nombre: string; opciones: OpcionReporte[] }> = [
    { nombre: 'General', opciones: [
      { codigo: 'resumen', nombre: 'Resumen ejecutivo', descripcion: 'Situación general del negocio', icono: 'layout-dashboard' }
    ]},
    { nombre: 'Ventas y clientes', opciones: [
      { codigo: 'ventas', nombre: 'Ventas y ganancias', descripcion: 'Ingresos, costos y rentabilidad', icono: 'chart-no-axes-combined' },
      { codigo: 'cobrar', nombre: 'Cuentas por cobrar', descripcion: 'Saldos pendientes de clientes', icono: 'hand-coins' },
      { codigo: 'delivery', nombre: 'Rendimiento delivery', descripcion: 'Entregas y efectividad', icono: 'truck' }
    ]},
    { nombre: 'Operaciones', opciones: [
      { codigo: 'stock', nombre: 'Stock y lotes', descripcion: 'Existencias y valorización', icono: 'package-search' },
      { codigo: 'proveedores', nombre: 'Proveedores', descripcion: 'Compras y obligaciones', icono: 'warehouse' },
      { codigo: 'gastos', nombre: 'Gastos', descripcion: 'Salidas registradas', icono: 'receipt-text' }
    ]},
    { nombre: 'Control', opciones: [
      { codigo: 'auditoria', nombre: 'Auditoría', descripcion: 'Historial de acciones sensibles', icono: 'history' }
    ]}
  ];

  constructor(
    private readonly http: HttpClient,
    private readonly sesionServicio: SesionServicio
  ) {}

  ngOnInit(): void {
    this.cargarReporte();
  }

  cargarReporte(): void {
    if (!this.fechaDesde || !this.fechaHasta || this.fechaDesde > this.fechaHasta) {
      this.mensajeError = 'Revisa el periodo: la fecha inicial no puede ser posterior a la fecha final.';
      return;
    }

    const solicitud = ++this.solicitudResumen;
    ++this.solicitudDetalle;
    this.cargandoDetalle = false;
    this.cargando = true;
    this.mensajeError = '';
    const params = new HttpParams().set('fecha_desde', this.fechaDesde).set('fecha_hasta', this.fechaHasta).set('solo_resumen', '1').set('ganancias_periodos', '1');

    this.http.get<ReporteApi>('/api/reportes/resumen', { headers: this.obtenerHeaders(), params }).subscribe({
      next: (respuesta) => {
        if (solicitud !== this.solicitudResumen) return;
        this.resumen = respuesta.resumen ?? {};
        this.gananciasPeriodos = respuesta.ganancias_periodos ?? {};
        this.lineas = respuesta.lineas_negocio ?? [];
        this.periodoAplicado = { desde: respuesta.fecha_desde, hasta: respuesta.fecha_hasta };
        this.ventas = respuesta.ventas ?? [];
        this.stock = respuesta.stock ?? [];
        this.cuentasCobrar = respuesta.cuentas_cobrar ?? [];
        this.proveedores = respuesta.proveedores ?? [];
        this.delivery = respuesta.delivery ?? [];
        this.gastos = respuesta.gastos ?? [];
        this.auditoria = respuesta.auditoria ?? [];
        this.cargando = false;
        this.paginaDetalle = 1;
        if (this.vistaActiva !== 'resumen') this.cargarDetalle();
      },
      error: (error) => {
        if (solicitud !== this.solicitudResumen) return;
        this.mensajeError = error?.error?.message || 'No se pudo cargar el reporte.';
        this.cargando = false;
      }
    });
  }

  cambiarVista(vista: VistaReporte): void {
    if (vista === this.vistaActiva) return;
    this.vistaActiva = vista;
    ++this.solicitudDetalle;
    this.cargandoDetalle = false;
    this.paginaDetalle = 1;
    this.tamanoDetalle = 15;
    this.totalDetalle = 0;
    if (vista !== 'resumen' && this.periodoAplicado.desde && !this.cargando) this.cargarDetalle();
  }

  cambiarPaginaDetalle(evento: { pagina: number; tamano: number }): void {
    this.paginaDetalle = evento.pagina;
    this.tamanoDetalle = evento.tamano;
    this.cargarDetalle();
  }

  private cargarDetalle(): void {
    const vista = this.vistaActiva;
    if (vista === 'resumen') return;
    const solicitud = ++this.solicitudDetalle;
    this.cargandoDetalle = true;
    this.mensajeError = '';
    const params = new HttpParams()
      .set('fecha_desde', this.periodoAplicado.desde)
      .set('fecha_hasta', this.periodoAplicado.hasta)
      .set('vista', vista)
      .set('pagina', this.paginaDetalle)
      .set('por_pagina', this.tamanoDetalle);
    this.http.get<{ data: any[]; total: number; pagina: number; por_pagina: number }>('/api/reportes/detalle', { headers: this.obtenerHeaders(), params }).subscribe({
      next: (respuesta) => {
        if (solicitud !== this.solicitudDetalle) return;
        this.paginaDetalle = respuesta.pagina;
        this.tamanoDetalle = respuesta.por_pagina;
        this.totalDetalle = respuesta.total;
        switch (vista) {
          case 'ventas': this.ventas = respuesta.data; break;
          case 'stock': this.stock = respuesta.data; break;
          case 'cobrar': this.cuentasCobrar = respuesta.data; break;
          case 'proveedores': this.proveedores = respuesta.data; break;
          case 'delivery': this.delivery = respuesta.data; break;
          case 'gastos': this.gastos = respuesta.data; break;
          case 'auditoria': this.auditoria = respuesta.data; break;
        }
        this.cargandoDetalle = false;
      },
      error: () => {
        if (solicitud !== this.solicitudDetalle) return;
        this.totalDetalle = 0;
        this.cargandoDetalle = false;
        this.mensajeError = 'No se pudo cargar el detalle del reporte.';
      }
    });
  }

  aplicarMesActual(): void {
    this.fechaDesde = this.inicioMesActual();
    this.fechaHasta = this.finMesActual();
    this.cargarReporte();
  }

  imprimir(): void {
    window.print();
  }

  descargarPdf(): void {
    if (this.descargandoPdf) return;
    this.descargandoPdf = true;
    this.mensajeError = '';
    const params = new HttpParams()
      .set('fecha_desde', this.periodoAplicado.desde)
      .set('fecha_hasta', this.periodoAplicado.hasta)
      .set('vista', this.vistaActiva);

    this.http.get('/api/reportes/pdf', { headers: this.obtenerHeaders(), params, responseType: 'blob' }).subscribe({
      next: (archivo) => {
        const enlace = document.createElement('a');
        enlace.href = URL.createObjectURL(archivo);
        enlace.download = `reporte-${this.vistaActiva}-${this.periodoAplicado.desde}-${this.periodoAplicado.hasta}.pdf`;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
        this.descargandoPdf = false;
      },
      error: () => {
        this.descargandoPdf = false;
        this.mensajeError = 'No se pudo generar el PDF.';
      }
    });
  }

  fechaVisible(fecha: string): string {
    const [anio, mes, dia] = (fecha || '').split('-');
    return dia && mes ? dia + '/' + mes + '/' + anio : '—';
  }

  get hayPeriodoPendiente(): boolean {
    return this.fechaDesde !== this.periodoAplicado.desde || this.fechaHasta !== this.periodoAplicado.hasta;
  }

  dinero(valor: unknown): number {
    return Number(valor ?? 0);
  }

  vistaActual(): OpcionReporte {
    return this.gruposVistas.flatMap((grupo) => grupo.opciones)
      .find((vista) => vista.codigo === this.vistaActiva) ?? this.gruposVistas[0].opciones[0];
  }

  cantidadVista(): number {
    const datos: Record<VistaReporte, number> = {
      resumen: 0,
      ventas: this.ventas.length,
      stock: this.stock.length,
      cobrar: this.cuentasCobrar.length,
      proveedores: this.proveedores.length,
      delivery: this.delivery.length,
      gastos: this.gastos.length,
      auditoria: this.auditoria.length
    };
    return datos[this.vistaActiva];
  }

  porcentajeCobrado(): number {
    const ventas = this.dinero(this.resumen['ventas_generadas']);
    const cobrado = this.dinero(this.resumen['dinero_cobrado'] || this.resumen['cobrado_periodo']);
    return ventas > 0 ? Math.max(0, Math.min(100, (cobrado / ventas) * 100)) : 0;
  }

  margenBruto(): number {
    const ventas = this.dinero(this.resumen['ventas_generadas']);
    const ganancia = this.dinero(this.resumen['ganancia_bruta']);
    return ventas > 0 ? (ganancia / ventas) * 100 : 0;
  }

  porcentajeVentas(valor: unknown): number {
    const total = this.dinero(this.resumen['ventas_generadas']);
    return total > 0 ? Math.max(0, Math.min(100, (this.dinero(valor) / total) * 100)) : 0;
  }

  private obtenerHeaders(): HttpHeaders {
    const token = this.sesionServicio.obtenerToken();
    return new HttpHeaders(token ? { Authorization: `Bearer ${token}` } : {});
  }

  private inicioMesActual(): string {
    return `${this.fechaHoyLima().slice(0, 8)}01`;
  }

  private finMesActual(): string {
    const [anio, mes] = this.fechaHoyLima().split('-').map(Number);
    const ultimo = new Date(anio, mes, 0, 12);
    return `${anio}-${String(mes).padStart(2, '0')}-${String(ultimo.getDate()).padStart(2, '0')}`;
  }

  private fechaHoyLima(): string {
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const valor = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((parte) => parte.type === tipo)?.value ?? '';
    return `${valor('year')}-${valor('month')}-${valor('day')}`;
  }
}
