import { PaginacionListaComponent } from '../../../../compartido/paginacion-lista/paginacion-lista';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpClientModule, HttpHeaders, HttpParams } from '@angular/common/http';
import { Component, OnInit, ChangeDetectionStrategy, HostListener } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SesionServicio } from '../../../../servicios/sesion.servicio';
import { SelectBonitoDirective } from '../../../../compartido/directivas/select-bonito.directive';
import { IconoLucideComponent } from '../../../../compartido/icono-lucide/icono-lucide';
import { ConfirmacionServicio } from '../../../../servicios/confirmacion.servicio';
import { forkJoin } from 'rxjs';

interface VentaGuardada {
  comprobante_venta_id: number;
  tipo_comprobante: string;
  serie: string;
  numero: string;
  fecha_emision: string;
  cliente_nombre: string;
  total: number;
  moneda: string;
  estado_sunat: string;
}

interface ResumenSunat {
  resumen_id: number;
  fecha_documentos: string;
  nombre_archivo: string;
  ticket: string | null;
  estado: string;
  cantidad_boletas: number;
  respuesta_descripcion: string | null;
}

interface ResumenPendiente {
  fecha_documentos: string;
  cantidad_boletas: number;
  monto_total: number;
  estado: 'PENDIENTE';
}

interface ComunicacionBaja {
  comunicacion_baja_id: number;
  comprobante_venta_id: number;
  serie: string;
  numero: string;
  cliente_nombre: string | null;
  motivo: string;
  ticket: string | null;
  estado: string;
}

@Component({
  selector: 'app-privado-venta-registros',
  standalone: true,
  imports: [PaginacionListaComponent, CommonModule, FormsModule, HttpClientModule, SelectBonitoDirective, IconoLucideComponent],
  templateUrl: './venta-registros.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './venta-registros.css'
})
export class PrivadoVentaRegistros implements OnInit {
  paginaServidor = 1;
  tamanoServidor = 15;
  totalServidor = 0;
  conteosServidor: Record<string, number> = {};
  private solicitudVentas = 0;
  ventasRegistradas: VentaGuardada[] = [];
  ventasRegistradasBase: VentaGuardada[] = [];
  cargando = false;
  error = '';
  buscando = '';
  fechaDesde = '';
  fechaHasta = '';
  tipoFiltro = '';
  estadoSunatFiltro = '';
  calendarioFiltroAbierto: 'desde' | 'hasta' | null = null;
  calendarioFiltroVista = new Date();
  formatoVoucher: 'a4' | 'ticket-80' | 'ticket-57' = 'a4';
  ventaDocumento: VentaGuardada | null = null;
  fechaResumen = '';
  resumenesPendientes: ResumenPendiente[] = [];
  resumenes: ResumenSunat[] = [];
  operandoSunat = false;
  ventaNota: VentaGuardada | null = null;
  motivoNotaCodigo = '01';
  motivoNotaDescripcion = 'ANULACION DE LA OPERACION';
  ventaNotaDebito: VentaGuardada | null = null;
  motivoDebitoCodigo = '01';
  motivoDebitoDescripcion = 'INTERESES POR MORA';
  conceptoDebito = 'INTERESES POR MORA';
  montoDebito: number | null = null;
  bajas: ComunicacionBaja[] = [];
  ventaBaja: VentaGuardada | null = null;
  motivoBaja = 'ERROR EN LA EMISION DEL COMPROBANTE';

  constructor(
    private readonly http: HttpClient,
    private readonly sesionServicio: SesionServicio,
    private readonly confirmacion: ConfirmacionServicio
  ) {}

  ngOnInit(): void {
    this.cargarVentas();
    this.cargarResumenes();
    this.cargarResumenesPendientes();
    this.cargarBajas();
  }

  cambiarPaginaVentas(evento: { pagina: number; tamano: number }): void {
    this.paginaServidor = evento.pagina;
    this.tamanoServidor = evento.tamano;
    this.cargarVentas(false);
  }

  cargarVentas(reiniciar = true): void {
    if (reiniciar) this.paginaServidor = 1;
    const solicitud = ++this.solicitudVentas;
    this.error = '';
    this.cargando = true;

    let params = new HttpParams();
    if (this.buscando.trim()) {
      params = params.set('buscar', this.buscando.trim());
    }
    if (this.fechaDesde) {
      params = params.set('fecha_desde', this.fechaDesde);
    }
    if (this.fechaHasta) {
      params = params.set('fecha_hasta', this.fechaHasta);
    }
    if (this.tipoFiltro) {
      params = params.set('tipo_comprobante', this.tipoFiltro);
    }

    params = params.set('pagina', this.paginaServidor).set('por_pagina', this.tamanoServidor);
    if (this.estadoSunatFiltro) params = params.set('estado_grupo', this.estadoSunatFiltro);
    this.http.get<{ data: VentaGuardada[]; total: number; pagina: number; por_pagina: number; conteos: Record<string, number> }>('/api/ventas', { headers: this.obtenerHeaders(), params }).subscribe({
      next: (ventas) => {
        if (solicitud !== this.solicitudVentas) return;
        this.paginaServidor = ventas.pagina;
        this.tamanoServidor = ventas.por_pagina;
        this.totalServidor = ventas.total;
        this.conteosServidor = ventas.conteos;
        this.ventasRegistradasBase = ventas.data;
        this.aplicarFiltrosLocales();
        this.cargando = false;
      },
      error: (err) => {
        if (solicitud !== this.solicitudVentas) return;
        this.totalServidor = 0;
        this.conteosServidor = {};
        this.ventasRegistradas = [];
        this.ventasRegistradasBase = [];
        this.error = err?.error?.message ?? 'No se pudieron cargar las ventas.';
        this.cargando = false;
      }
    });
  }

  limpiarFiltros(): void {
    this.buscando = '';
    this.fechaDesde = '';
    this.fechaHasta = '';
    this.tipoFiltro = '';
    this.estadoSunatFiltro = '';
    this.cargarVentas();
  }

  aplicarFiltroTipo(): void {
    this.cargarVentas();
  }

  seleccionarEstadoSunat(estado: string): void {
    this.estadoSunatFiltro = this.estadoSunatFiltro === estado ? '' : estado;
    this.cargarVentas();
  }

  conteoEstadoSunat(estadoFiltro: string): number {
    return this.conteosServidor[estadoFiltro] ?? 0;
  }

  get calendarioFiltroTitulo(): string {
    return new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric' }).format(this.calendarioFiltroVista);
  }

  get diasCalendarioFiltro(): Array<{ fecha: string; numero: number; mesActual: boolean }> {
    const year = this.calendarioFiltroVista.getFullYear();
    const month = this.calendarioFiltroVista.getMonth();
    const first = new Date(year, month, 1, 12);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(year, month, 1 - offset, 12);

    return Array.from({ length: 42 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      const fecha = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
      return { fecha, numero: day.getDate(), mesActual: day.getMonth() === month };
    });
  }

  abrirCalendarioFiltro(tipo: 'desde' | 'hasta'): void {
    const fecha = tipo === 'desde' ? this.fechaDesde : this.fechaHasta;
    this.calendarioFiltroVista = fecha ? new Date(`${fecha}T12:00:00`) : new Date();
    this.calendarioFiltroAbierto = this.calendarioFiltroAbierto === tipo ? null : tipo;
  }

  cambiarMesCalendarioFiltro(delta: number): void {
    this.calendarioFiltroVista = new Date(this.calendarioFiltroVista.getFullYear(), this.calendarioFiltroVista.getMonth() + delta, 1, 12);
  }

  seleccionarFechaFiltro(fecha: string): void {
    if (this.calendarioFiltroAbierto === 'desde') this.fechaDesde = fecha;
    if (this.calendarioFiltroAbierto === 'hasta') this.fechaHasta = fecha;
    this.calendarioFiltroAbierto = null;
  }

  @HostListener('document:click', ['$event'])
  cerrarCalendarioFiltroFuera(event: MouseEvent): void {
    if (!(event.target as HTMLElement | null)?.closest('.fecha-filtro-personalizada')) {
      this.calendarioFiltroAbierto = null;
    }
  }

  aplicarFiltrosLocales(): void {
    this.ventasRegistradas = this.ventasRegistradasBase.filter((venta) => {
      const coincideTipo = !this.tipoFiltro || venta.tipo_comprobante === this.tipoFiltro;
      const estado = (venta.estado_sunat || 'NO_ENVIADO').toUpperCase();
      let coincideEstado = true;

      if (this.estadoSunatFiltro === 'PENDIENTE') {
        coincideEstado = ['NO_ENVIADO', 'PENDIENTE', 'EN_PROCESO'].includes(estado);
      } else if (this.estadoSunatFiltro === 'ACEPTADO') {
        coincideEstado = estado === 'ACEPTADO';
      } else if (this.estadoSunatFiltro === 'OBSERVADO') {
        coincideEstado = estado === 'ACEPTADO_CON_OBSERVACIONES';
      } else if (this.estadoSunatFiltro === 'RECHAZADO') {
        coincideEstado = ['RECHAZADO', 'ERROR_ENVIO', 'ANULADO'].includes(estado);
      } else if (this.estadoSunatFiltro === 'NO_APLICA') {
        coincideEstado = estado === 'NO_APLICA';
      }

      return coincideTipo && coincideEstado;
    });
  }

  imprimir(venta: VentaGuardada): void {
    this.obtenerPdfBlob(venta.comprobante_venta_id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const ventana = window.open(url, '_blank');
        if (ventana) {
          ventana.onload = () => ventana.print();
        }
      },
      error: () => {
        this.error = 'No se pudo generar el PDF para imprimir.';
      }
    });
  }

  abrirDocumento(venta: VentaGuardada): void {
    this.ventaDocumento = venta;
    this.formatoVoucher = 'a4';
  }

  cerrarDocumento(): void {
    this.ventaDocumento = null;
  }

  imprimirDocumento(): void {
    if (!this.ventaDocumento) return;
    this.imprimir(this.ventaDocumento);
  }

  descargarDocumento(): void {
    if (!this.ventaDocumento) return;
    this.descargar(this.ventaDocumento);
  }

  compartirDocumento(): void {
    if (!this.ventaDocumento) return;
    this.compartir(this.ventaDocumento);
  }

  puedeEntregarDocumento(): boolean {
    return !!this.ventaDocumento && this.puedeEntregar(this.ventaDocumento);
  }

  descargar(venta: VentaGuardada): void {
    this.obtenerPdfBlob(venta.comprobante_venta_id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = `comprobante-${venta.serie}-${venta.numero}.pdf`;
        enlace.click();
      },
      error: () => {
        this.error = 'No se pudo descargar el PDF.';
      }
    });
  }

  compartir(venta: VentaGuardada): void {
    if (!this.puedeEntregar(venta)) return;
    if (venta.tipo_comprobante === 'boleta' || venta.tipo_comprobante === 'nota-venta') {
      this.obtenerPdfBlob(venta.comprobante_venta_id, this.formatoVoucher).subscribe({
        next: async (pdf) => {
          const archivo = new File([pdf], `${venta.serie}-${venta.numero}.pdf`, { type: 'application/pdf' });
          if (navigator.share && navigator.canShare?.({ files: [archivo] })) {
            await navigator.share({
              title: `Comprobante ${venta.serie}-${venta.numero}`,
              text: `Comprobante ${venta.serie}-${venta.numero}.`,
              files: [archivo]
            });
            return;
          }
          this.descargarBlob(pdf, `${venta.serie}-${venta.numero}.pdf`);
          this.error = 'El navegador no permite compartir el archivo; se descargó el PDF.';
        },
        error: () => this.error = 'No se pudo preparar el PDF para compartir.'
      });
      return;
    }
    forkJoin({
      pdf: this.obtenerPdfBlob(venta.comprobante_venta_id, this.formatoVoucher),
      xml: this.obtenerXmlBlob(venta.comprobante_venta_id)
    }).subscribe({
      next: async ({ pdf, xml }) => {
        const archivos = [
          new File([pdf], `${venta.serie}-${venta.numero}.pdf`, { type: 'application/pdf' }),
          new File([xml], `${venta.serie}-${venta.numero}.xml`, { type: 'application/xml' })
        ];
        if (navigator.share && navigator.canShare?.({ files: archivos })) {
          await navigator.share({
            title: `Comprobante ${venta.serie}-${venta.numero}`,
            text: 'Adjunto el comprobante en PDF y su archivo electrónico XML.',
            files: archivos
          });
          return;
        }
        this.descargarBlob(pdf, `${venta.serie}-${venta.numero}.pdf`);
        this.descargarBlob(xml, `${venta.serie}-${venta.numero}.xml`);
        this.error = 'El navegador no permite compartir ambos archivos; se descargaron PDF y XML.';
      },
      error: () => {
        this.error = 'No se pudo preparar el archivo para compartir.';
      }
    });
  }

  descargarXml(venta: VentaGuardada): void {
    this.http
      .get(`/api/ventas/${venta.comprobante_venta_id}/xml`, {
        headers: this.obtenerHeaders(),
        responseType: 'blob'
      })
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const enlace = document.createElement('a');
          enlace.href = url;
          enlace.download = `comprobante-${venta.serie}-${venta.numero}.xml`;
          enlace.click();
        },
        error: () => {
          this.error = 'No se pudo descargar el XML.';
        }
      });
  }

  descargarCdr(venta: VentaGuardada): void {
    this.http.get(`/api/ventas/${venta.comprobante_venta_id}/cdr`, {
      headers: this.obtenerHeaders(),
      responseType: 'blob'
    }).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = `R-${venta.serie}-${venta.numero}.zip`;
        enlace.click();
      },
      error: () => {
        this.error = 'Este comprobante todavia no tiene un CDR disponible.';
      }
    });
  }

  tieneCdr(venta: VentaGuardada): boolean {
    return ['ACEPTADO', 'ACEPTADO_CON_OBSERVACIONES', 'RECHAZADO', 'ANULADO'].includes(venta.estado_sunat);
  }

  puedeEntregar(venta: VentaGuardada): boolean {
    return venta.tipo_comprobante === 'nota-venta'
      || ['ACEPTADO', 'ACEPTADO_CON_OBSERVACIONES'].includes(venta.estado_sunat);
  }

  enviarSunat(venta: VentaGuardada): void {
    this.error = '';
    this.http.post<{ estado_sunat: string; descripcion: string }>(
      `/api/ventas/${venta.comprobante_venta_id}/enviar-sunat`,
      {},
      { headers: this.obtenerHeaders() }
    ).subscribe({
      next: (respuesta) => {
        venta.estado_sunat = respuesta.estado_sunat;
      },
      error: (error) => {
        this.error = error?.error?.message ?? 'No se pudo enviar el comprobante a SUNAT.';
      }
    });
  }

  puedeEnviarSunat(venta: VentaGuardada): boolean {
    return ['factura', 'nota-credito', 'nota-debito'].includes(venta.tipo_comprobante)
      && !['ACEPTADO', 'ACEPTADO_CON_OBSERVACIONES'].includes(venta.estado_sunat);
  }

  puedeCrearNota(venta: VentaGuardada): boolean {
    return venta.tipo_comprobante === 'factura'
      && ['ACEPTADO', 'ACEPTADO_CON_OBSERVACIONES'].includes(venta.estado_sunat);
  }

  puedeCrearNotaDebito(venta: VentaGuardada): boolean {
    return venta.tipo_comprobante === 'factura'
      && ['ACEPTADO', 'ACEPTADO_CON_OBSERVACIONES'].includes(venta.estado_sunat);
  }

  puedeDarBaja(venta: VentaGuardada): boolean {
    return venta.tipo_comprobante === 'factura'
      && ['ACEPTADO', 'ACEPTADO_CON_OBSERVACIONES'].includes(venta.estado_sunat)
      && !this.bajas.some(baja => baja.comprobante_venta_id === venta.comprobante_venta_id
        && !['RECHAZADO', 'ERROR_ENVIO'].includes(baja.estado));
  }

  puedeAnularInterno(venta: VentaGuardada): boolean {
    return ['factura', 'boleta', 'nota-venta'].includes(venta.tipo_comprobante)
      && !['ACEPTADO', 'ACEPTADO_CON_OBSERVACIONES', 'BAJA_EN_PROCESO', 'ANULADO'].includes(venta.estado_sunat);
  }

  async anularInterno(venta: VentaGuardada): Promise<void> {
    const aceptar = await this.confirmacion.confirmar({
      titulo: 'Anular comprobante',
      mensaje: `¿Deseas anular ${venta.serie}-${venta.numero}?`,
      detalle: 'Si el día ya fue cerrado, el stock volverá exactamente a los lotes usados. El registro quedará visible como anulado.',
      textoConfirmar: 'Sí, anular',
      textoCancelar: 'Conservar',
      tipo: 'peligro'
    });
    if (!aceptar) return;
    this.operandoSunat = true;
    this.error = '';
    this.http.post(`/api/ventas/${venta.comprobante_venta_id}/anular`, {
      motivo: 'ANULACIÓN ANTES DEL ENVÍO A SUNAT'
    }, { headers: this.obtenerHeaders() }).subscribe({
      next: () => {
        this.operandoSunat = false;
        this.cargarVentas();
      },
      error: (error) => {
        this.operandoSunat = false;
        this.error = error?.error?.message ?? 'No se pudo anular el comprobante.';
      }
    });
  }

  abrirNota(venta: VentaGuardada): void {
    this.ventaNota = venta;
    this.motivoNotaCodigo = '01';
    this.actualizarDescripcionNota();
  }

  cerrarNota(): void {
    this.ventaNota = null;
  }

  actualizarDescripcionNota(): void {
    this.motivoNotaDescripcion = this.motivoNotaCodigo === '06'
      ? 'DEVOLUCION TOTAL'
      : 'ANULACION DE LA OPERACION';
  }

  crearNotaCredito(): void {
    if (!this.ventaNota) return;
    this.operandoSunat = true;
    this.http.post<VentaGuardada>(`/api/ventas/${this.ventaNota.comprobante_venta_id}/nota-credito`, {
      motivo_codigo: this.motivoNotaCodigo,
      motivo_descripcion: this.motivoNotaDescripcion
    }, { headers: this.obtenerHeaders() }).subscribe({
      next: () => {
        this.operandoSunat = false;
        this.cerrarNota();
        this.cargarVentas();
      },
      error: (error) => {
        this.operandoSunat = false;
        this.error = error?.error?.message ?? 'No se pudo crear la nota de credito.';
      }
    });
  }

  abrirNotaDebito(venta: VentaGuardada): void {
    this.ventaNotaDebito = venta;
    this.motivoDebitoCodigo = '01';
    this.actualizarDescripcionDebito();
    this.montoDebito = null;
  }

  cerrarNotaDebito(): void {
    this.ventaNotaDebito = null;
  }

  actualizarDescripcionDebito(): void {
    const descripciones: Record<string, string> = {
      '01': 'INTERESES POR MORA',
      '02': 'AUMENTO EN EL VALOR',
      '03': 'PENALIDADES U OTROS CONCEPTOS'
    };
    this.motivoDebitoDescripcion = descripciones[this.motivoDebitoCodigo];
    this.conceptoDebito = this.motivoDebitoDescripcion;
  }

  crearNotaDebito(): void {
    if (!this.ventaNotaDebito || !this.montoDebito || this.montoDebito <= 0) return;
    this.operandoSunat = true;
    this.error = '';
    this.http.post<VentaGuardada>(`/api/ventas/${this.ventaNotaDebito.comprobante_venta_id}/nota-debito`, {
      motivo_codigo: this.motivoDebitoCodigo,
      motivo_descripcion: this.motivoDebitoDescripcion,
      concepto: this.conceptoDebito,
      monto: this.montoDebito
    }, { headers: this.obtenerHeaders() }).subscribe({
      next: () => {
        this.operandoSunat = false;
        this.cerrarNotaDebito();
        this.cargarVentas();
      },
      error: (error) => {
        this.operandoSunat = false;
        this.error = error?.error?.message ?? 'No se pudo crear la nota de debito.';
      }
    });
  }

  cargarResumenes(): void {
    this.http.get<ResumenSunat[]>('/api/sunat/resumenes', { headers: this.obtenerHeaders() }).subscribe({
      next: (resumenes) => this.resumenes = resumenes,
      error: () => this.resumenes = []
    });
  }

  cargarResumenesPendientes(): void {
    this.http.get<ResumenPendiente[]>('/api/sunat/resumenes-pendientes', {
      headers: this.obtenerHeaders()
    }).subscribe({
      next: (pendientes) => {
        this.resumenesPendientes = pendientes;
        if (!pendientes.some(item => item.fecha_documentos === this.fechaResumen)) {
          this.fechaResumen = pendientes[0]?.fecha_documentos ?? '';
        }
      },
      error: () => {
        this.resumenesPendientes = [];
        this.fechaResumen = '';
      }
    });
  }

  seleccionarResumenPendiente(pendiente: ResumenPendiente): void {
    this.fechaResumen = pendiente.fecha_documentos;
  }

  enviarResumen(): void {
    if (!this.fechaResumen || !this.resumenesPendientes.some(item => item.fecha_documentos === this.fechaResumen)) {
      this.error = 'Selecciona un día que tenga boletas pendientes.';
      return;
    }
    this.operandoSunat = true;
    this.error = '';
    this.http.post('/api/sunat/resumenes', { fecha: this.fechaResumen }, { headers: this.obtenerHeaders() }).subscribe({
      next: () => {
        this.operandoSunat = false;
        this.cargarResumenes();
        this.cargarResumenesPendientes();
        this.cargarVentas();
      },
      error: (error) => {
        this.operandoSunat = false;
        this.error = error?.error?.message ?? 'No se pudo enviar el resumen diario.';
      }
    });
  }

  consultarResumen(resumen: ResumenSunat): void {
    this.operandoSunat = true;
    this.http.post(`/api/sunat/resumenes/${resumen.resumen_id}/consultar`, {}, {
      headers: this.obtenerHeaders()
    }).subscribe({
      next: () => {
        this.operandoSunat = false;
        this.cargarResumenes();
        this.cargarVentas();
      },
      error: (error) => {
        this.operandoSunat = false;
        this.error = error?.error?.message ?? 'No se pudo consultar el ticket.';
      }
    });
  }

  cargarBajas(): void {
    this.http.get<ComunicacionBaja[]>('/api/sunat/bajas', { headers: this.obtenerHeaders() }).subscribe({
      next: (bajas) => this.bajas = bajas,
      error: () => this.bajas = []
    });
  }

  abrirBaja(venta: VentaGuardada): void {
    this.ventaBaja = venta;
    this.motivoBaja = 'ERROR EN LA EMISION DEL COMPROBANTE';
  }

  cerrarBaja(): void {
    this.ventaBaja = null;
  }

  enviarBaja(): void {
    if (!this.ventaBaja || !this.motivoBaja.trim()) return;
    this.operandoSunat = true;
    this.error = '';
    this.http.post(`/api/sunat/bajas/ventas/${this.ventaBaja.comprobante_venta_id}`, {
      motivo: this.motivoBaja.trim()
    }, { headers: this.obtenerHeaders() }).subscribe({
      next: () => {
        this.operandoSunat = false;
        this.cerrarBaja();
        this.cargarBajas();
        this.cargarVentas();
      },
      error: (error) => {
        this.operandoSunat = false;
        this.error = error?.error?.message ?? 'No se pudo comunicar la baja.';
      }
    });
  }

  consultarBaja(baja: ComunicacionBaja): void {
    this.operandoSunat = true;
    this.http.post(`/api/sunat/bajas/${baja.comunicacion_baja_id}/consultar`, {}, {
      headers: this.obtenerHeaders()
    }).subscribe({
      next: () => {
        this.operandoSunat = false;
        this.cargarBajas();
        this.cargarVentas();
      },
      error: (error) => {
        this.operandoSunat = false;
        this.error = error?.error?.message ?? 'No se pudo consultar la comunicacion de baja.';
      }
    });
  }

  private obtenerPdfBlob(ventaId: number, formato = this.formatoVoucher) {
    return this.http.get(`/api/ventas/${ventaId}/pdf?formato=${formato}`, {
      headers: this.obtenerHeaders(),
      responseType: 'blob'
    });
  }

  private obtenerXmlBlob(ventaId: number) {
    return this.http.get(`/api/ventas/${ventaId}/xml`, {
      headers: this.obtenerHeaders(),
      responseType: 'blob'
    });
  }

  private descargarBlob(blob: Blob, nombre: string): void {
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private obtenerHeaders(): HttpHeaders {
    const token = this.sesionServicio.obtenerToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
