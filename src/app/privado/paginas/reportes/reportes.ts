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
  imports: [CommonModule, FormsModule, HttpClientModule, FechaCalendarioComponent, IconoLucideComponent],
  templateUrl: './reportes.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './reportes.css'
})
export class PrivadoReportes implements OnInit {
  vistaActiva: VistaReporte = 'resumen';
  fechaDesde = this.inicioMesActual();
  fechaHasta = this.finMesActual();
  cargando = false;
  descargandoPdf = false;
  mensajeError = '';

  resumen: Record<string, number> = {};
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

    this.cargando = true;
    this.mensajeError = '';
    const params = new HttpParams().set('fecha_desde', this.fechaDesde).set('fecha_hasta', this.fechaHasta);

    this.http.get<ReporteApi>('/api/reportes/resumen', { headers: this.obtenerHeaders(), params }).subscribe({
      next: (respuesta) => {
        this.resumen = respuesta.resumen ?? {};
        this.ventas = respuesta.ventas ?? [];
        this.stock = respuesta.stock ?? [];
        this.cuentasCobrar = respuesta.cuentas_cobrar ?? [];
        this.proveedores = respuesta.proveedores ?? [];
        this.delivery = respuesta.delivery ?? [];
        this.gastos = respuesta.gastos ?? [];
        this.auditoria = respuesta.auditoria ?? [];
        this.cargando = false;
      },
      error: (error) => {
        this.mensajeError = error?.error?.message || 'No se pudo cargar el reporte.';
        this.cargando = false;
      }
    });
  }

  cambiarVista(vista: VistaReporte): void {
    this.vistaActiva = vista;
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
      .set('fecha_desde', this.fechaDesde)
      .set('fecha_hasta', this.fechaHasta)
      .set('vista', this.vistaActiva);

    this.http.get('/api/reportes/pdf', { headers: this.obtenerHeaders(), params, responseType: 'blob' }).subscribe({
      next: (archivo) => {
        const enlace = document.createElement('a');
        enlace.href = URL.createObjectURL(archivo);
        enlace.download = `reporte-${this.vistaActiva}-${this.fechaDesde}-${this.fechaHasta}.pdf`;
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
