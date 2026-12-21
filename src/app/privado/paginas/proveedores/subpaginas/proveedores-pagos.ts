import { PaginacionListaComponent } from '../../../../compartido/paginacion-lista/paginacion-lista';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpClientModule, HttpHeaders } from '@angular/common/http';
import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SesionServicio } from '../../../../servicios/sesion.servicio';
import { IconoLucideComponent } from '../../../../compartido/icono-lucide/icono-lucide';
import { FechaCalendarioComponent } from '../../../../compartido/fecha-calendario/fecha-calendario';
import { SelectBonitoDirective } from '../../../../compartido/directivas/select-bonito.directive';

interface PagoProveedor {
  pago_id: number;
  total: number;
  monto_transferencia: number;
  monto_efectivo: number;
  saldo: number;
  estado: string;
  cantidad_entregas: number;
  proveedor_id?: number | null;
  proveedor?: { nombres: string; apellidos: string | null; nombre_empresa?: string | null } | null;
  proveedor_pagado: string | null;
  fecha_desde: string | null;
  fecha_hasta: string | null;
  creado_en: string;
}

@Component({
  selector: 'app-privado-proveedores-pagos',
  standalone: true,
  imports: [PaginacionListaComponent, CommonModule, FormsModule, HttpClientModule, IconoLucideComponent, FechaCalendarioComponent, SelectBonitoDirective],
  templateUrl: './proveedores-pagos.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './proveedores-pagos.css'
})
export class PrivadoProveedoresPagos implements OnInit, OnDestroy {
  private temporizadorBusqueda: ReturnType<typeof setTimeout> | null = null;
  busqueda = '';
  filtroFechaDesde = '';
  filtroFechaHasta = '';
  filtroEstado = '';
  pagos: PagoProveedor[] = [];
  cargando = false;
  error = '';

  constructor(private readonly http: HttpClient, private readonly sesionServicio: SesionServicio) {}

  get totalPagado(): number {
    return this.pagos.reduce((total, pago) => total + Number(pago.total || 0), 0);
  }

  get pagosCompletos(): number {
    return this.pagos.filter((pago) => this.estadoEsPagado(pago.estado)).length;
  }

  get pagosPendientes(): number {
    return this.pagos.length - this.pagosCompletos;
  }

  ngOnInit(): void {
    this.cargarPagos();
  }

  ngOnDestroy(): void {
    if (this.temporizadorBusqueda) {
      clearTimeout(this.temporizadorBusqueda);
    }
  }

  buscarEnTiempoReal(): void {
    if (this.temporizadorBusqueda) {
      clearTimeout(this.temporizadorBusqueda);
    }

    this.temporizadorBusqueda = setTimeout(() => this.cargarPagos(), 250);
  }

  limpiarFiltros(): void {
    if (this.temporizadorBusqueda) {
      clearTimeout(this.temporizadorBusqueda);
      this.temporizadorBusqueda = null;
    }

    this.busqueda = '';
    this.filtroFechaDesde = '';
    this.filtroFechaHasta = '';
    this.filtroEstado = '';
    this.cargarPagos();
  }

  cargarPagos(): void {
    this.cargando = true;
    this.error = '';
    const headers = this.obtenerHeaders();
    const params = this.construirQuery();

    this.http.get<PagoProveedor[]>(`/api/pagos-proveedor${params}`, { headers }).subscribe({
      next: (pagos) => {
        this.pagos = pagos;
      },
      error: () => {
        this.error = 'No se pudo cargar el historial de pagos.';
        this.cargando = false;
      },
      complete: () => {
        this.cargando = false;
      }
    });
  }

  descargarPdfFiltrado(): void {
    const headers = this.obtenerHeaders();
    const params = this.construirQuery();

    this.http.get(`/api/pagos-proveedor/pdf${params}`, { headers, responseType: 'blob' }).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = 'historial-pagos-proveedor.pdf';
        enlace.click();
        URL.revokeObjectURL(url);
      },
      error: () => {
        this.error = 'No se pudo descargar el PDF de pagos.';
      }
    });
  }

  proveedorPagadoTexto(pago: PagoProveedor): string {
    const desdeCampo = String(pago.proveedor_pagado ?? '').trim().replace(/^["']+|["']+$/g, '');
    if (desdeCampo) {
      return desdeCampo;
    }

    const nombreProveedor = `${pago.proveedor?.nombres ?? ''} ${pago.proveedor?.apellidos ?? ''}`.trim()
      || String(pago.proveedor?.nombre_empresa ?? '').trim();
    if (nombreProveedor) {
      return nombreProveedor;
    }

    if (pago.proveedor_id) {
      return `Proveedor #${pago.proveedor_id}`;
    }

    return '-';
  }

  formatearRangoFechas(fechaDesde: string | null, fechaHasta: string | null): string {
    if (!fechaDesde && !fechaHasta) {
      return '-';
    }

    const desde = this.formatearFechaCorta(fechaDesde);
    const hasta = this.formatearFechaCorta(fechaHasta);

    if (desde && hasta) {
      return `${desde} a ${hasta}`;
    }

    return desde || hasta || '-';
  }

  estadoEsPagado(estado: string): boolean {
    return String(estado ?? '').trim().toUpperCase() === 'PAGADO';
  }

  private construirQuery(): string {
    const params = new URLSearchParams();

    const search = this.busqueda.trim();
    if (search) {
      params.set('search', search);
    }

    if (this.filtroFechaDesde) {
      params.set('fecha_desde', this.filtroFechaDesde);
    }

    if (this.filtroFechaHasta) {
      params.set('fecha_hasta', this.filtroFechaHasta);
    }

    if (this.filtroEstado) {
      params.set('estado', this.filtroEstado);
    }

    const query = params.toString();
    return query ? `?${query}` : '';
  }

  private formatearFechaCorta(fecha: string | null): string {
    if (!fecha) {
      return '';
    }

    const valor = new Date(fecha);
    if (Number.isNaN(valor.getTime())) {
      return '';
    }

    return new Intl.DateTimeFormat('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(valor);
  }

  private obtenerHeaders(): HttpHeaders {
    const token = this.sesionServicio.obtenerToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
