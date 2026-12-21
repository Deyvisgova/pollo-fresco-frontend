import { PaginacionListaComponent } from '../../../compartido/paginacion-lista/paginacion-lista';
import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';
import { ConfirmacionServicio } from '../../../servicios/confirmacion.servicio';
import { SoloDigitosDirective } from '../../../compartido/directivas/solo-digitos.directive';
import { CommonModule } from '@angular/common';
import { A11yModule } from '@angular/cdk/a11y';
import {
  HttpClient,
  HttpClientModule,
  HttpHeaders,
  HttpParams,
} from '@angular/common/http';
import {
  AfterViewChecked,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import type * as Leaflet from 'leaflet';
import { SesionServicio } from '../../../servicios/sesion.servicio';
import { SelectBonitoDirective } from '../../../compartido/directivas/select-bonito.directive';
import { FechaCalendarioComponent } from '../../../compartido/fecha-calendario/fecha-calendario';

interface PedidoCliente {
  cliente_id: number;
  dni: string | null;
  ruc: string | null;
  nombres: string;
  apellidos: string | null;
  nombre_empresa: string | null;
  celular: string | null;
  direccion: string | null;
  direccion_fiscal: string | null;
  referencias: string | null;
  latitud?: number | null;
  longitud?: number | null;
  foto_frontis_url?: string | null;
  ubicacion_actualizada_en?: string | null;
}

type TipoOperacionPedido = 'VENTA' | 'ENCARGO';
type TipoItemPedido = 'PROPIO' | 'ENCARGO';

interface PedidoDetalleApi {
  pedido_detalle_id: number;
  cantidad: number;
  cantidad_entregada?: number | null;
  unidad: string;
  descripcion: string;
  precio_unitario: number;
  subtotal: number;
  tipo_item?: TipoItemPedido | null;
}

interface PedidoPago {
  pedido_pago_id: number;
  estado_pago: 'COMPLETO' | 'PENDIENTE' | 'PARCIAL';
  pago_parcial: number | null;
  vuelto: number;
  vuelto_entregado_en?: string | null;
  vuelto_entregado_por?: number | null;
  fecha_hora: string | null;
}

interface PedidoDelivery {
  pedido_id: number;
  estado_id: 1 | 2 | 3 | 5 | 6;
  tipo_pedido: 'MESA' | 'DELIVERY' | null;
  tipo_operacion: TipoOperacionPedido | null;
  mesa: string | null;
  fecha_hora_creacion: string;
  motivo_cancelacion: string | null;
  latitud: number | null;
  longitud: number | null;
  foto_frontis_url: string | null;
  total: number;
  total_entregado?: number | null;
  total_cobro?: number;
  monto_pagado?: number;
  saldo_pendiente?: number;
  estado_pago_calculado?: 'COMPLETO' | 'PENDIENTE' | 'PARCIAL' | 'NO_APLICA';
  cliente: PedidoCliente;
  detalles: PedidoDetalleApi[];
  pagos: PedidoPago[];
  delivery_usuario_id?: number | null;
  comprobante?: {
    comprobante_venta_id: number;
    tipo_comprobante: string;
    serie: string;
    numero: string;
    estado_sunat: string;
  } | null;
}

interface PuntoRutaDelivery {
  pedido: PedidoDelivery;
  latitud: number;
  longitud: number;
  orden: number;
  distanciaKm: number | null;
}

interface CuentaPagoHistorial {
  pedido_pago_id: number;
  pedido_id: number;
  fecha_hora: string | null;
  dia_nombre: string | null;
  monto: number;
  estado_pago: 'COMPLETO' | 'PENDIENTE' | 'PARCIAL';
  tipo_pedido: 'MESA' | 'DELIVERY' | null;
  mesa: string | null;
  registrado_por: string;
}

interface CuentaCliente {
  cliente: PedidoCliente;
  total_deuda: number;
  monto_pagado: number;
  saldo_pendiente: number;
  cantidad_pedidos_pendientes: number;
  fecha_deuda_mas_antigua: string | null;
  ultimo_pago: CuentaPagoHistorial | null;
  pedidos: PedidoDelivery[];
  historial_pagos: CuentaPagoHistorial[];
}

type ModoCobroAtrasado = 'automatico' | 'pedido';

interface AplicacionCobroAtrasado {
  pedido_id: number;
  monto_aplicado: number;
  estado_pago: 'COMPLETO' | 'PARCIAL';
  saldo_pendiente: number;
}

interface DetalleFormulario {
  cantidad: number;
  unidad: 'KG' | 'UND';
  descripcion: string;
  precioUnitario: number | null;
  tipoItem: TipoItemPedido;
  productoId?: number | null;
  grupoVenta?: 'HUEVOS' | 'CONGELADO' | 'OTROS' | null;
  clasificacionHuevoId?: number | null;
  clasificacionHuevoNombre?: string | null;
  presentacionVenta?: PresentacionHuevo;
}

interface ClienteFormulario {
  cliente_id: number | null;
  dni: string;
  ruc: string;
  nombres: string;
  apellidos: string;
  nombreEmpresa: string;
  celular: string;
  direccion: string;
  direccionFiscal: string;
  referencias: string;
}

interface ProductoApi {
  id: number;
  nombre: string;
  grupo_venta: 'HUEVOS' | 'CONGELADO' | 'OTROS';
  precio_venta_kg?: number | null;
}

interface ClasificacionHuevo {
  id: number;
  codigo: string;
  nombre: string;
  precio_venta?: number | null;
  precios_presentacion?: Record<string, number | string | null>;
}

type PresentacionHuevo =
  | 'UNIDAD'
  | 'CUARTO_JAVA'
  | 'MEDIO_CASILLERO'
  | 'CASILLERO'
  | 'MEDIA_JAVA'
  | 'JAVA';

interface LoteApi {
  producto_id: number;
  cantidad: number;
  estado: 'ABIERTO' | 'CERRADO';
}

interface EstadoVentaDiariaPedidoApi {
  filas: Array<{
    venta_op_diaria_id: number;
    producto_id: number;
    cantidad: number;
    precio: number;
    fecha_hora: string;
    cerrado_en: string | null;
    pedido_id?: number | null;
    origen?: string | null;
    presentacion_venta?: PresentacionHuevo | null;
    cantidad_presentacion?: number | null;
  }>;
}

@Component({
  selector: 'app-privado-pedidos',
  standalone: true,
  imports: [PaginacionListaComponent, IconoLucideComponent, CommonModule, A11yModule, FormsModule, HttpClientModule, SelectBonitoDirective, SoloDigitosDirective, FechaCalendarioComponent],
  templateUrl: './pedidos.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: [
    './pedidos.css',
    './pedidos-registro.css',
    './pedidos-delivery.css',
    './pedidos-gestion.css',
    './pedidos-detalle.css',
    './pedidos-cliente-modal.css',
    './pedidos-registros.css',
    './pedidos-cuenta.css',
  ],
})
export class PrivadoPedidos implements OnInit, OnDestroy, AfterViewChecked {

  subpaginaActiva: 'registrar' | 'registros' | 'delivery' =
    'registrar';
  vistaDeliveryActiva: 'hoy' | 'cobros' = 'hoy';
  filtroEstadoDelivery: 'pendientes' | 'entregados' | 'parciales' | 'no-entregados' =
    'pendientes';
  private solicitudPedidosId = 0;

  pedidos: PedidoDelivery[] = [];
  pedidosFiltrados: PedidoDelivery[] = [];
  cobrosAtrasadosDelivery: CuentaCliente[] = [];
  pedidoSeleccionado: PedidoDelivery | null = null;
  pedidoDetalleModal: PedidoDelivery | null = null;
  pedidoPagoPendiente: PedidoDelivery | null = null;
  clienteCuenta: PedidoCliente | null = null;
  cuentaClienteSeleccionada: CuentaCliente | null = null;
  cuentaPagoPendiente: CuentaCliente | null = null;
  cuentaCobroAtrasado: CuentaCliente | null = null;
  modoCobroAtrasado: ModoCobroAtrasado = 'automatico';
  pedidoCobroAtrasadoId: number | null = null;
  montoPagoCuenta: number | null = null;
  errorCuenta = '';
  errorPagoCuenta = '';
  avisoPagoCuenta = '';

  terminoCliente = '';
  clientesSugeridos: PedidoCliente[] = [];
  clienteSeleccionado: PedidoCliente | null = null;
  buscandoClientes = false;
  private busquedaClienteTimer: ReturnType<typeof setTimeout> | null = null;
  private busquedaClienteSuscripcion: Subscription | null = null;
  private busquedaClienteId = 0;

  fechaHoraCreacion = '';
  fechaHoraPagoActual = '';
  tipoPedidoFormulario: 'MESA' | 'DELIVERY' = 'DELIVERY';
  detalles: DetalleFormulario[] = [this.crearDetalleVacio()];
  productoSeleccionado = '';
  productosDisponibles: ProductoApi[] = [];
  clasificacionesHuevo: ClasificacionHuevo[] = [];
  productosFiltrados: string[] = [];
  stockDisponiblePorProducto = new Map<number, number>();
  indiceFilaPreferida: number | null = 0;

  mostrarModalCliente = false;
  consultaDocumento = '';
  consultaCargando = false;
  guardandoCliente = false;
  formularioCliente: ClienteFormulario = this.crearFormularioCliente();
  erroresFormularioCliente: Partial<Record<keyof ClienteFormulario, string>> = {};
  mensajeCliente = '';
  documentoClienteVerificado: 'DNI' | 'RUC' | null = null;
  registroManualCliente = false;

  estadoDestino: 2 | 5 | 6 = 2;
  motivoCancelacion = '';
  montoRecibido: number | null = null;
  cantidadesEntregaParcial: Partial<Record<number, number | null>> = {};
  latitud: number | null = null;
  longitud: number | null = null;
  fotoFrontisUrl = '';
  referenciasUbicacion = '';
  fotoFrontisArchivo: File | null = null;
  fotoFrontisInfo = '';
  comprimiendoFotoFrontis = false;
  fotoFrontisLightboxUrl = '';
  evidenciaEdicionHabilitada = false;
  evidenciaTieneCoordenadas = false;
  evidenciaTieneFoto = false;

  cargando = false;
  guardandoPedido = false;
  guardandoEstado = false;
  registrandoPago = false;
  guardandoGestion = false;
  guardandoUbicacion = false;
  private _mensajeError = '';

  get mensajeError(): string {
    return this._mensajeError;
  }

  set mensajeError(mensaje: string) {
    if (mensaje && this.subpaginaActiva === 'delivery') {
      this._mensajeError = '';
      this.mostrarAvisoDelivery(mensaje, 'error');
      return;
    }
    this._mensajeError = mensaje;
  }
  filtroCobrosAtrasados = '';
  filtroClienteRegistros = '';
  filtroFechaDesdeRegistros = '';
  filtroFechaHastaRegistros = '';
  filtroTipoPedidoRegistros = '';
  filtroEstadoRegistros = '';
  filtroEstadoPagoRegistros = '';
  filtroDelivery = '';
  presentacionesHuevo = [
    { id: 'UNIDAD' as PresentacionHuevo, etiqueta: 'Unidad', factor: 1 },
    {
      id: 'MEDIO_CASILLERO' as PresentacionHuevo,
      etiqueta: 'Medio casillero',
      factor: 15,
    },
    { id: 'CASILLERO' as PresentacionHuevo, etiqueta: 'Casillero', factor: 30 },
    {
      id: 'CUARTO_JAVA' as PresentacionHuevo,
      etiqueta: 'Cuarto de java',
      factor: 90,
    },
    {
      id: 'MEDIA_JAVA' as PresentacionHuevo,
      etiqueta: 'Media java',
      factor: 180,
    },
    { id: 'JAVA' as PresentacionHuevo, etiqueta: 'Java', factor: 360 },
  ];
  private reinicioVistaDeliveryTimer: ReturnType<typeof setTimeout> | null =
    null;
  private relojPedidoTimer: ReturnType<typeof setInterval> | null = null;
  private cuentasActualizacionTimer: ReturnType<typeof setInterval> | null = null;
  private consultaCuenta?: Subscription;
  @ViewChild('mapaDeliveryContenedor')
  private mapaDeliveryContenedor?: ElementRef<HTMLDivElement>;
  mostrarMapaDelivery = false;
  puntosRutaDelivery: PuntoRutaDelivery[] = [];
  pedidosSinUbicacionRuta: PedidoDelivery[] = [];
  ubicacionActualDelivery: { latitud: number; longitud: number } | null = null;
  cargandoUbicacionRuta = false;
  private leafletLib: typeof Leaflet | null = null;
  private mapaDelivery: Leaflet.Map | null = null;
  private capaMarcadoresDelivery: Leaflet.LayerGroup | null = null;
  private necesitaRenderMapaDelivery = false;

  constructor(
    private readonly http: HttpClient,
    private readonly sesionServicio: SesionServicio,
    private readonly router: Router,
    private readonly confirmacionServicio: ConfirmacionServicio,
  ) {}

  ngOnInit(): void {
    this.fechaHoraCreacion = this.fechaActualIsoLocal();
    this.fechaHoraPagoActual = this.formatearFechaHoraLimaActual();
    this.relojPedidoTimer = setInterval(() => {
      this.fechaHoraPagoActual = this.formatearFechaHoraLimaActual();
      if (this.subpaginaActiva === 'registrar' && !this.guardandoPedido) {
        this.fechaHoraCreacion = this.fechaActualIsoLocal();
      }
    }, 1000);
    this.programarReinicioVistaDelivery();

    if (this.usuarioEsDelivery()) {
      this.subpaginaActiva = 'delivery';
      this.cargarPedidos('delivery');
      this.cargarCobrosAtrasadosDelivery();
      return;
    }

    if (!this.usuarioEsVendedor()) {
      this.cargarPedidos('vendedor');
    }
    this.cargarProductos();
    this.cargarClasificacionesHuevo();
    this.cargarStockDisponible();
  }

  ngOnDestroy(): void {
    this.detenerActualizacionCuenta();
    this.liberarFotoFrontisTemporal();

    if (this.busquedaClienteTimer !== null) {
      clearTimeout(this.busquedaClienteTimer);
      this.busquedaClienteTimer = null;
    }
    this.busquedaClienteSuscripcion?.unsubscribe();

    if (this.relojPedidoTimer !== null) {
      clearInterval(this.relojPedidoTimer);
      this.relojPedidoTimer = null;
    }

    if (this.reinicioVistaDeliveryTimer !== null) {
      clearTimeout(this.reinicioVistaDeliveryTimer);
      this.reinicioVistaDeliveryTimer = null;
    }
    this.destruirMapaDelivery();
  }

  ngAfterViewChecked(): void {
    if (this.necesitaRenderMapaDelivery && this.mapaDeliveryContenedor) {
      this.necesitaRenderMapaDelivery = false;
      this.renderizarMapaDelivery();
    }
  }

  cambiarSubpagina(
    subpagina: 'registrar' | 'registros' | 'delivery',
  ): void {
    if (this.usuarioEsDelivery()) {
      this.subpaginaActiva = 'delivery';
      this.cargarPedidos('delivery');
      this.cargarCobrosAtrasadosDelivery();
      return;
    }

    if (this.usuarioEsVendedor() && subpagina !== 'registrar') {
      return;
    }

    this.subpaginaActiva = subpagina;
    this.pedidoSeleccionado = null;
    this.pedidoDetalleModal = null;
    this.pedidoPagoPendiente = null;
    this.cerrarCuentaCliente();
    this.cerrarRegistroPagoCuenta();

    if (subpagina === 'registros') {
      this.cargarPedidos('vendedor');
      return;
    }

    if (subpagina === 'delivery') {
      this.vistaDeliveryActiva = 'hoy';
      this.cargarPedidos('supervision');
    }
  }

  cargarPedidos(rol: 'vendedor' | 'delivery' | 'supervision'): void {
    if (this.usuarioEsVendedor()) {
      return;
    }

    const solicitudActual = ++this.solicitudPedidosId;
    this.cargando = true;
    this.http
      .get<
        PedidoDelivery[]
      >(`/api/pedidos-delivery?rol=${rol}`, { headers: this.obtenerHeaders() })
      .subscribe({
        next: (pedidos) => {
          if (solicitudActual !== this.solicitudPedidosId) {
            return;
          }
          this.pedidos = pedidos;
          if (this.pedidoDetalleModal?.tipo_pedido === 'MESA') {
            const pedidoId = this.pedidoDetalleModal.pedido_id;
            this.pedidoDetalleModal = pedidos.find((pedido) => pedido.pedido_id === pedidoId) ?? null;
          }
          this.aplicarFiltro();
          this.cargando = false;
        },
        error: (error) => {
          if (solicitudActual !== this.solicitudPedidosId) {
            return;
          }
          this.pedidos = [];
          this.pedidosFiltrados = [];
          this.cargando = false;
          this.mensajeError = this.extraerError(
            error,
            'No se pudo cargar pedidos.',
          );
        },
      });
  }

  cargarCobrosAtrasadosDelivery(): void {
    if (!this.usuarioEsDelivery()) {
      return;
    }

    this.http
      .get<
        CuentaCliente[]
      >('/api/pedidos-delivery/cobros-atrasados', { headers: this.obtenerHeaders() })
      .subscribe({
        next: (cuentas) => {
          this.cobrosAtrasadosDelivery = cuentas;
        },
        error: (error) => {
          this.cobrosAtrasadosDelivery = [];
          this.mensajeError = this.extraerError(
            error,
            'No se pudo cargar cobros atrasados.',
          );
        },
      });
  }

  cambiarVistaDelivery(vista: 'hoy' | 'cobros'): void {
    if (!this.usuarioEsDelivery()) {
      return;
    }

    this.vistaDeliveryActiva = vista;
    this.pedidoSeleccionado = null;
    this.pedidoDetalleModal = null;
    this.pedidoPagoPendiente = null;
    this.cuentaClienteSeleccionada = null;
    this.cuentaPagoPendiente = null;
    this.cuentaCobroAtrasado = null;

    if (vista === 'hoy') {
      this.cargarPedidos('delivery');
      return;
    }

    this.cargarCobrosAtrasadosDelivery();
  }

  aplicarFiltro(): void {
    const usarFiltrosRegistros = this.subpaginaActiva === 'registros';
    const texto = (usarFiltrosRegistros ? this.filtroClienteRegistros : this.filtroDelivery)
      .trim()
      .toLowerCase();
    const fechaDesde = this.filtroFechaDesdeRegistros
      ? new Date(`${this.filtroFechaDesdeRegistros}T00:00:00`)
      : null;
    const fechaHasta = this.filtroFechaHastaRegistros
      ? new Date(`${this.filtroFechaHastaRegistros}T23:59:59`)
      : null;

    this.pedidosFiltrados = this.ordenarPedidosMasRecientes(this.pedidos.filter((pedido) => {
      // Fuente principal del nombre mostrado en la tabla y tarjetas del pedido.
      const nombreCliente =
        `${pedido.cliente?.nombres ?? ''} ${pedido.cliente?.apellidos ?? ''}`
          .trim()
          .toLowerCase();
      // Fuente secundaria para busquedas rapidas por documento.
      const documento = `${pedido.cliente?.dni ?? ''} ${pedido.cliente?.ruc ?? ''}`.toLowerCase();
      const referenciaCliente = (pedido.cliente?.referencias ?? '').toLowerCase();
      // Fecha real registrada al crear el pedido, usada para los filtros de rango.
      const fechaPedido = pedido.fecha_hora_creacion
        ? new Date(pedido.fecha_hora_creacion)
        : null;
      const numeroVisual = `${this.obtenerNumeroVisualPedido(pedido)}`;
      const coincideCliente =
        !texto ||
        nombreCliente.includes(texto) ||
        documento.includes(texto) ||
        referenciaCliente.includes(texto) ||
        String(pedido.pedido_id).includes(texto) ||
        numeroVisual.includes(texto);
      const coincideEstado =
        !usarFiltrosRegistros ||
        !this.filtroEstadoRegistros ||
        this.obtenerEtiquetaEstadoPedido(pedido) ===
          this.filtroEstadoRegistros;
      const coincideTipoPedido =
        !usarFiltrosRegistros ||
        !this.filtroTipoPedidoRegistros ||
        (pedido.tipo_pedido ?? 'DELIVERY') ===
          this.filtroTipoPedidoRegistros;
      const coincideEstadoPago =
        !usarFiltrosRegistros ||
        !this.filtroEstadoPagoRegistros ||
        this.coincideFiltroEstadoPago(pedido);
      const coincideFechaDesde =
        !usarFiltrosRegistros ||
        !fechaDesde ||
        !fechaPedido ||
        fechaPedido >= fechaDesde;
      const coincideFechaHasta =
        !usarFiltrosRegistros ||
        !fechaHasta ||
        !fechaPedido ||
        fechaPedido <= fechaHasta;

      return (
        coincideCliente &&
        coincideTipoPedido &&
        coincideEstado &&
        coincideEstadoPago &&
        coincideFechaDesde &&
        coincideFechaHasta
      );
    }));
  }

  private coincideFiltroEstadoPago(pedido: PedidoDelivery): boolean {
    switch (this.filtroEstadoPagoRegistros) {
      case 'POR_COBRAR':
        return this.pedidoPorCobrar(pedido);
      case 'VUELTO_PENDIENTE':
        return this.mostrarAccionPagarVuelto(pedido);
      case 'VUELTO_ENTREGADO':
        return this.estaVueltoPagado(pedido);
      default:
        return this.obtenerEtiquetaEstadoPago(pedido) === this.filtroEstadoPagoRegistros;
    }
  }

  private ordenarPedidosMasRecientes(pedidos: PedidoDelivery[]): PedidoDelivery[] {
    return [...pedidos].sort((a, b) => {
      const fechaA = a.fecha_hora_creacion ? new Date(a.fecha_hora_creacion).getTime() : 0;
      const fechaB = b.fecha_hora_creacion ? new Date(b.fecha_hora_creacion).getTime() : 0;

      if (fechaA !== fechaB) {
        return fechaB - fechaA;
      }

      return Number(b.pedido_id ?? 0) - Number(a.pedido_id ?? 0);
    });
  }

  limpiarFiltrosRegistros(): void {
    this.filtroClienteRegistros = '';
    this.filtroFechaDesdeRegistros = '';
    this.filtroFechaHastaRegistros = '';
    this.filtroTipoPedidoRegistros = '';
    this.filtroEstadoRegistros = '';
    this.filtroEstadoPagoRegistros = '';
    this.aplicarFiltro();
  }

  buscarClientes(): void {
    this.productosFiltrados = [];
    document.dispatchEvent(new CustomEvent('select-bonito-cerrar'));
    const termino = this.terminoCliente.trim();

    if (this.busquedaClienteTimer !== null) {
      clearTimeout(this.busquedaClienteTimer);
      this.busquedaClienteTimer = null;
    }
    this.busquedaClienteSuscripcion?.unsubscribe();
    this.busquedaClienteSuscripcion = null;
    this.buscandoClientes = false;

    if (termino.length < 2) {
      this.clientesSugeridos = [];
      return;
    }

    const busquedaId = ++this.busquedaClienteId;
    this.busquedaClienteTimer = setTimeout(() => {
      this.busquedaClienteTimer = null;
      this.buscandoClientes = true;
      const params = new HttpParams().set('search', termino).set('limit', '8');

      this.busquedaClienteSuscripcion = this.http
        .get<PedidoCliente[]>('/api/clientes', {
          headers: this.obtenerHeaders(),
          params,
        })
        .subscribe({
          next: (clientes) => {
            if (busquedaId !== this.busquedaClienteId || this.terminoCliente.trim() !== termino) {
              return;
            }
            this.clientesSugeridos = clientes;
            this.buscandoClientes = false;
          },
          error: () => {
            if (busquedaId === this.busquedaClienteId) {
              this.clientesSugeridos = [];
              this.buscandoClientes = false;
            }
          },
        });
    }, 300);
  }

  seleccionarCliente(cliente: PedidoCliente): void {
    this.busquedaClienteId++;
    this.busquedaClienteSuscripcion?.unsubscribe();
    this.busquedaClienteSuscripcion = null;
    this.buscandoClientes = false;
    this.clienteSeleccionado = cliente;
    this.terminoCliente =
      `${cliente.nombres} ${cliente.apellidos ?? ''}`.trim();
    this.clientesSugeridos = [];
  }

  abrirModalCliente(): void {
    this.documentoClienteVerificado = null;
    this.registroManualCliente = false;
    this.formularioCliente = this.crearFormularioCliente();
    this.consultaDocumento = '';
    this.erroresFormularioCliente = {};
    this.mensajeCliente = '';
    this.mostrarModalCliente = true;
  }

  cerrarModalCliente(): void {
    this.mostrarModalCliente = false;
    this.consultaCargando = false;
    this.guardandoCliente = false;
    this.erroresFormularioCliente = {};
    this.mensajeCliente = '';
  }

  consultarDocumentoApi(): void {
    this.mensajeCliente = '';
    const documento = this.consultaDocumento.trim();

    if (!/^\d+$/.test(documento)) {
      this.mensajeCliente = 'El documento solo debe contener dígitos.';
      return;
    }

    if (documento.length === 8) {
      this.consultarApi(
        `dni/${documento}`,
        this.autocompletarDesdeDni.bind(this),
      );
      return;
    }

    if (documento.length === 11) {
      this.consultarApi(
        `ruc/${documento}`,
        this.autocompletarDesdeRuc.bind(this),
      );
      return;
    }

    this.mensajeCliente = 'El documento debe tener 8 dígitos (DNI) u 11 dígitos (RUC).';
  }

  guardarClienteDesdeModal(): void {
    if (!this.validarFormularioCliente()) {
      this.mensajeCliente = 'Revisa los campos señalados antes de guardar.';
      return;
    }
    this.guardandoCliente = true;
    this.mensajeCliente = '';

    const payload = {
      dni: this.formularioCliente.dni.trim() || null,
      ruc: this.formularioCliente.ruc.trim() || null,
      nombres: this.formularioCliente.nombres.trim(),
      apellidos: this.formularioCliente.apellidos.trim(),
      nombre_empresa: this.formularioCliente.nombreEmpresa.trim() || null,
      celular: this.formularioCliente.celular.trim() || null,
      direccion: this.formularioCliente.direccion.trim() || null,
      direccion_fiscal: this.formularioCliente.direccionFiscal.trim() || null,
      referencias: this.formularioCliente.referencias.trim() || null,
    };

    this.http
      .post<PedidoCliente>('/api/clientes', payload, {
        headers: this.obtenerHeaders(),
      })
      .subscribe({
        next: (cliente) => {
          this.guardandoCliente = false;
          this.seleccionarCliente(cliente);
          this.cerrarModalCliente();
        },
        error: (error) => {
          this.guardandoCliente = false;
          this.mensajeCliente = this.extraerError(
            error,
            'No se pudo guardar el cliente.',
          );
        },
      });
  }

  limpiarFormularioCliente(): void {
    this.documentoClienteVerificado = null;
    this.registroManualCliente = false;
    this.consultaDocumento = '';
    this.formularioCliente = this.crearFormularioCliente();
    this.erroresFormularioCliente = {};
    this.mensajeCliente = '';
  }

  habilitarRegistroManualCliente(): void {
    this.registroManualCliente = true;
    this.documentoClienteVerificado = null;
    this.mensajeCliente = '';
  }

  private validarFormularioCliente(): boolean {
    const errores: Partial<Record<keyof ClienteFormulario, string>> = {};
    const dni = this.formularioCliente.dni.trim();
    const ruc = this.formularioCliente.ruc.trim();
    const nombres = this.formularioCliente.nombres.trim();
    const empresa = this.formularioCliente.nombreEmpresa.trim();
    const celular = this.formularioCliente.celular.trim();
    if (!dni && !ruc) { errores.dni = 'Ingresa un DNI o un RUC.'; errores.ruc = 'Ingresa un DNI o un RUC.'; }
    if (dni && !/^\d{8}$/.test(dni)) errores.dni = 'El DNI debe tener exactamente 8 dígitos.';
    if (ruc && !/^\d{11}$/.test(ruc)) errores.ruc = 'El RUC debe tener exactamente 11 dígitos.';
    if (dni && !nombres) errores.nombres = 'Ingresa el nombre de la persona asociada al DNI.';
    if (ruc && !empresa) errores.nombreEmpresa = 'Ingresa la razón social asociada al RUC.';
    if (celular && !/^\d{9}$/.test(celular)) errores.celular = 'El celular debe tener 9 dígitos.';
    if (this.formularioCliente.apellidos.trim().length > 80) errores.apellidos = 'Máximo 80 caracteres.';
    if (nombres.length > 80) errores.nombres = 'Máximo 80 caracteres.';
    if (empresa.length > 100) errores.nombreEmpresa = 'Máximo 100 caracteres.';
    this.erroresFormularioCliente = errores;
    return Object.keys(errores).length === 0;
  }

  actualizarBusquedaProductos(): void {
    this.cerrarSugerenciasClientes();
    document.dispatchEvent(new CustomEvent('select-bonito-cerrar'));
    const termino = this.productoSeleccionado.trim().toLowerCase();
    if (!termino) {
      this.productosFiltrados = [];
      return;
    }

    this.productosFiltrados = this.productosDisponibles
      .map((producto) => producto.nombre)
      .filter((nombre) => nombre.toLowerCase().includes(termino));
  }

  activarBusquedaCliente(): void {
    this.productosFiltrados = [];
    document.dispatchEvent(new CustomEvent('select-bonito-cerrar'));
  }

  activarBusquedaProducto(): void {
    this.cerrarSugerenciasClientes();
    document.dispatchEvent(new CustomEvent('select-bonito-cerrar'));
  }

  @HostListener('document:select-bonito-abierto')
  cerrarBusquedasAlAbrirSelect(): void {
    this.productosFiltrados = [];
    this.cerrarSugerenciasClientes();
  }

  private cerrarSugerenciasClientes(): void {
    this.busquedaClienteId++;
    if (this.busquedaClienteTimer !== null) {
      clearTimeout(this.busquedaClienteTimer);
      this.busquedaClienteTimer = null;
    }
    this.busquedaClienteSuscripcion?.unsubscribe();
    this.busquedaClienteSuscripcion = null;
    this.buscandoClientes = false;
    this.clientesSugeridos = [];
  }

  seleccionarProductoDesdeBuscador(): void {
    const nombre = this.productoSeleccionado.trim();
    if (!nombre) {
      return;
    }

    const producto = this.productosDisponibles.find(
      (item) => item.nombre.toLowerCase() === nombre.toLowerCase(),
    );
    if (!producto) {
      return;
    }

    const stockDisponible =
      this.stockDisponiblePorProducto.get(producto.id) ?? 0;
    if (stockDisponible <= 0) {
      this.mostrarAlertaStockSinDisponibilidad(producto.nombre);
      this.productoSeleccionado = '';
      this.productosFiltrados = [];
      return;
    }

    const indiceFilaObjetivo = this.resolverFilaObjetivoParaProducto();
    if (indiceFilaObjetivo >= 0) {
      this.detalles[indiceFilaObjetivo].tipoItem = 'PROPIO';
      this.detalles[indiceFilaObjetivo].descripcion = producto.nombre;
      this.detalles[indiceFilaObjetivo].productoId = producto.id;
      this.detalles[indiceFilaObjetivo].grupoVenta = producto.grupo_venta;
      this.detalles[indiceFilaObjetivo].precioUnitario = producto.grupo_venta === 'CONGELADO'
        ? (producto.precio_venta_kg === null || producto.precio_venta_kg === undefined ? null : Number(producto.precio_venta_kg))
        : null;
      this.detalles[indiceFilaObjetivo].clasificacionHuevoId = null;
      this.detalles[indiceFilaObjetivo].clasificacionHuevoNombre = null;
      this.detalles[indiceFilaObjetivo].unidad =
        producto.grupo_venta === 'HUEVOS'
          ? 'UND'
          : this.detalles[indiceFilaObjetivo].unidad;
      this.detalles[indiceFilaObjetivo].presentacionVenta = 'UNIDAD';
      this.indiceFilaPreferida = null;
    } else {
      this.agregarLineaDetalle(producto.nombre);
      const nuevaFila = this.detalles[this.detalles.length - 1];
      nuevaFila.tipoItem = 'PROPIO';
      nuevaFila.productoId = producto.id;
      nuevaFila.grupoVenta = producto.grupo_venta;
       nuevaFila.precioUnitario = producto.grupo_venta === 'CONGELADO'
         ? (producto.precio_venta_kg === null || producto.precio_venta_kg === undefined ? null : Number(producto.precio_venta_kg))
         : null;
      nuevaFila.clasificacionHuevoId = null;
      nuevaFila.clasificacionHuevoNombre = null;
      nuevaFila.unidad =
        producto.grupo_venta === 'HUEVOS' ? 'UND' : nuevaFila.unidad;
      nuevaFila.presentacionVenta = 'UNIDAD';
    }

    this.productoSeleccionado = '';
    this.productosFiltrados = [];
  }

  seleccionarProductoSugerido(nombre: string): void {
    this.productoSeleccionado = nombre;
    this.seleccionarProductoDesdeBuscador();
  }

  cambiarTipoItemDetalle(index: number): void {
    const detalle = this.detalles[index];
    if (!detalle || detalle.tipoItem !== 'ENCARGO') {
      return;
    }

    detalle.productoId = null;
    detalle.grupoVenta = null;
    detalle.clasificacionHuevoId = null;
    detalle.clasificacionHuevoNombre = null;
    detalle.presentacionVenta = 'UNIDAD';
    this.productoSeleccionado = '';
    this.productosFiltrados = [];
  }

  agregarLineaDetalle(descripcion = ''): void {
    this.detalles.push({
      cantidad: 1,
      unidad: 'KG',
      descripcion,
      precioUnitario: null,
      tipoItem: 'PROPIO',
      productoId: null,
      grupoVenta: null,
      presentacionVenta: 'UNIDAD',
    });

    if (!descripcion) {
      this.indiceFilaPreferida = this.detalles.length - 1;
    }
  }

  async eliminarLineaDetalle(index: number): Promise<void> {
    if (index < 0 || index >= this.detalles.length) {
      return;
    }

    const detalle = this.detalles[index];
    const confirmado = await this.confirmacionServicio.confirmar({
      titulo: 'Quitar producto',
      mensaje: `¿Deseas quitar ${detalle.descripcion || 'este producto'} del pedido?`,
      detalle: 'La cantidad y el importe de esta línea dejarán de formar parte del pedido.',
      textoConfirmar: 'Sí, quitar',
      tipo: 'peligro',
      icono: 'trash-2'
    });
    if (!confirmado) {
      return;
    }

    this.detalles.splice(index, 1);

    // Mantiene sincronizada la fila donde se insertará el siguiente producto.
    if (this.indiceFilaPreferida === index) {
      this.indiceFilaPreferida = null;
    } else if (this.indiceFilaPreferida !== null && this.indiceFilaPreferida > index) {
      this.indiceFilaPreferida--;
    }
  }

  private resolverFilaObjetivoParaProducto(): number {
    if (this.indiceFilaPreferida !== null && this.indiceFilaPreferida >= 0) {
      const filaPreferida = this.detalles[this.indiceFilaPreferida];
      if (filaPreferida && !filaPreferida.descripcion.trim()) {
        return this.indiceFilaPreferida;
      }
    }

    return this.detalles.findIndex((item) => !item.descripcion.trim());
  }

  validarCantidadPorStock(index: number): void {
    const fila = this.detalles[index];
    if (!fila || fila.tipoItem === 'ENCARGO' || !fila.productoId) {
      return;
    }

    const cantidad = this.cantidadBaseDetalle(fila);
    if (!Number.isFinite(cantidad) || cantidad <= 0) {
      return;
    }

    const producto = this.productosDisponibles.find(
      (item) =>
        item.nombre.trim().toLowerCase() ===
        fila.descripcion.trim().toLowerCase(),
    );

    if (!producto) {
      return;
    }

    const stockDisponible =
      this.stockDisponiblePorProducto.get(producto.id) ?? 0;
    if (cantidad > stockDisponible) {
      fila.cantidad = 0;
      this.mostrarAlertaCantidadMayorStock(producto.nombre, stockDisponible);
    }
  }

  totalDetalle(item: DetalleFormulario): number {
    if (this.esDetalleHuevos(item)) {
      return Number(((item.cantidad || 0) * (item.precioUnitario || 0)).toFixed(2));
    }
    return Number(
      ((item.cantidad || 0) * (item.precioUnitario || 0)).toFixed(2),
    );
  }

  esDetalleHuevos(item: DetalleFormulario): boolean {
    if (item.tipoItem === 'ENCARGO') {
      return false;
    }

    if (item.grupoVenta) {
      return item.grupoVenta === 'HUEVOS';
    }
    const producto = this.productosDisponibles.find(
      (prod) =>
        prod.nombre.trim().toLowerCase() ===
        item.descripcion.trim().toLowerCase(),
    );
    return producto?.grupo_venta === 'HUEVOS';
  }

  factorPresentacion(
    presentacion: PresentacionHuevo | null | undefined,
  ): number {
    return (
      this.presentacionesHuevo.find((item) => item.id === presentacion)
        ?.factor ?? 1
    );
  }

  etiquetaPresentacion(
    presentacion: PresentacionHuevo | null | undefined,
  ): string {
    return (
      this.presentacionesHuevo.find((item) => item.id === presentacion)
        ?.etiqueta ?? 'Unidad'
    );
  }

  cantidadBaseDetalle(item: DetalleFormulario): number {
    const cantidad = Number(item.cantidad ?? 0);
    return this.esDetalleHuevos(item)
      ? Number(
          (cantidad * this.factorPresentacion(item.presentacionVenta)).toFixed(
            2,
          ),
        )
      : cantidad;
  }

  precioUnitarioDetalle(item: DetalleFormulario): number {
    if (!this.esDetalleHuevos(item)) {
      return Number(item.precioUnitario ?? 0);
    }
    const base = this.cantidadBaseDetalle(item);
    const totalLinea = Number(item.cantidad || 0) * Number(item.precioUnitario || 0);
    return base > 0
      ? Number((totalLinea / base).toFixed(6))
      : 0;
  }

  descripcionDetallePedido(item: DetalleFormulario): string {
    if (!this.esDetalleHuevos(item)) {
      return item.descripcion.trim();
    }
    const tamano = item.clasificacionHuevoNombre ?? this.nombreClasificacionHuevo(item.clasificacionHuevoId);
    return `${item.descripcion.trim()} (${[tamano, this.etiquetaPresentacion(item.presentacionVenta)].filter(Boolean).join(', ')})`;
  }

  totalPedido(): number {
    return this.detalles.reduce(
      (acc, item) => acc + this.totalDetalle(item),
      0,
    );
  }

  guardarPedido(): void {
    if (!this.clienteSeleccionado) {
      this.mensajeError = 'Selecciona un cliente antes de registrar el pedido.';
      return;
    }

    const detallesValidos = this.detalles.filter(
      (item) =>
        item.descripcion.trim() &&
        item.cantidad > 0 &&
        Number(item.precioUnitario ?? 0) >= 0,
    );

    if (!detallesValidos.length) {
      this.mensajeError = 'Agrega al menos una linea valida en el detalle.';
      return;
    }
    if (detallesValidos.some((item) => this.esDetalleHuevos(item) && !item.clasificacionHuevoId)) {
      this.mensajeError = 'Selecciona el tamaño de cada huevo: Pequeño, Mediano o Extra.';
      return;
    }
    this.guardandoPedido = true;
    this.mensajeError = '';

    const payload = {
      cliente_id: this.clienteSeleccionado.cliente_id,
      tipo_pedido: this.tipoPedidoFormulario,
      tipo_operacion: 'VENTA',
      mesa: null,
      fecha_hora_creacion: this.fechaHoraCreacion,
      detalles: detallesValidos.map((item) => ({
        producto_id: item.tipoItem === 'ENCARGO' ? null : item.productoId,
        tipo_item: item.tipoItem,
        cantidad: this.cantidadBaseDetalle(item),
        unidad: this.esDetalleHuevos(item) ? 'UND' : item.unidad,
        descripcion: this.descripcionDetallePedido(item),
        precio_unitario: this.precioUnitarioDetalle(item),
        presentacion_venta: this.esDetalleHuevos(item) ? (item.presentacionVenta ?? 'UNIDAD') : null,
        cantidad_presentacion: this.esDetalleHuevos(item) ? Number(item.cantidad ?? 0) : null,
        factor_conversion: this.esDetalleHuevos(item) ? this.factorPresentacion(item.presentacionVenta) : null,
        clasificacion_huevo_id: this.esDetalleHuevos(item) ? item.clasificacionHuevoId ?? null : null,
      })),
    };

    this.http
      .post<PedidoDelivery>('/api/pedidos-delivery', payload, {
        headers: this.obtenerHeaders(),
      })
      .subscribe({
        next: (pedidoCreado) => {
          this.guardandoPedido = false;
          this.reiniciarFormularioPedido();
          this.cargarStockDisponible();
          if (pedidoCreado.tipo_pedido === 'MESA' && !this.usuarioEsVendedor()) {
            this.cambiarSubpagina('registros');
            this.abrirDetallePedido(pedidoCreado);
          } else if (!this.usuarioEsVendedor()) {
            this.cargarPedidos('vendedor');
          }
        },
        error: (error) => {
          this.guardandoPedido = false;
          this.mensajeError = this.extraerError(
            error,
            'No se pudo guardar el pedido.',
          );
        },
      });
  }

  seleccionarPedido(pedido: PedidoDelivery): void {
    if (!this.usuarioEsDelivery()) {
      this.abrirDetallePedido(pedido);
      return;
    }

    this.pedidoSeleccionado = pedido;
    this.estadoDestino = Number(pedido.estado_id) === 3 || Number(pedido.estado_id) === 4
      ? 5
      : [2, 5, 6].includes(pedido.estado_id)
        ? (pedido.estado_id as 2 | 5 | 6)
        : 2;
    this.motivoCancelacion = pedido.motivo_cancelacion ?? '';
    this.inicializarCantidadesEntregaParcial(pedido);
    this.montoRecibido = null;
    this.cargarEvidenciaPedido(pedido);
  }

  cerrarModalGestion(): void {
    this.pedidoSeleccionado = null;
    this.evidenciaEdicionHabilitada = false;
    this.cantidadesEntregaParcial = {};
  }

  private inicializarCantidadesEntregaParcial(pedido: PedidoDelivery): void {
    this.cantidadesEntregaParcial = {};
    for (const detalle of pedido.detalles ?? []) {
      const cantidad = pedido.estado_id === 6
        ? Number(detalle.cantidad_entregada ?? 0)
        : pedido.estado_id === 2
          ? Number(detalle.cantidad)
          : 0;
      if (cantidad > 0) {
        this.cantidadesEntregaParcial[detalle.pedido_detalle_id] = Math.min(
          Number(detalle.cantidad),
          cantidad,
        );
      }
    }
  }

  cantidadEntregaParcial(detalle: PedidoDetalleApi): number {
    return Number(this.cantidadesEntregaParcial[detalle.pedido_detalle_id] ?? 0);
  }

  detalleSeleccionadoParaEntregaParcial(detalle: PedidoDetalleApi): boolean {
    return detalle.pedido_detalle_id in this.cantidadesEntregaParcial;
  }

  cambiarSeleccionEntregaParcial(detalle: PedidoDetalleApi, seleccionado: boolean): void {
    if (seleccionado) {
      this.cantidadesEntregaParcial[detalle.pedido_detalle_id] = Number(detalle.cantidad);
    } else {
      delete this.cantidadesEntregaParcial[detalle.pedido_detalle_id];
    }
  }

  actualizarCantidadEntregaParcial(detalle: PedidoDetalleApi, campo: HTMLInputElement): void {
    const ingresada = campo.valueAsNumber;
    if (!Number.isFinite(ingresada)) {
      this.cantidadesEntregaParcial[detalle.pedido_detalle_id] = null;
      return;
    }

    const cantidad = Math.max(0, Math.min(Number(detalle.cantidad), Number(ingresada.toFixed(4))));
    this.cantidadesEntregaParcial[detalle.pedido_detalle_id] = cantidad;
    if (cantidad !== ingresada) {
      campo.value = String(cantidad);
    }
  }

  obtenerTotalEntregaParcial(): number {
    return Number((this.pedidoSeleccionado?.detalles ?? [])
      .reduce((total, detalle) => total + this.cantidadEntregaParcial(detalle) * Number(detalle.precio_unitario), 0)
      .toFixed(2));
  }

  obtenerDetalleEntregaParcial(): string {
    const faltantes = (this.pedidoSeleccionado?.detalles ?? [])
      .map((detalle) => {
        const solicitada = Number(detalle.cantidad);
        const entregada = this.cantidadEntregaParcial(detalle);
        if (entregada >= solicitada - 0.0001) {
          return '';
        }
        return entregada > 0
          ? `${detalle.descripcion}: entregado ${entregada} de ${solicitada} ${detalle.unidad}`
          : `${detalle.descripcion}: no entregado`;
      })
      .filter(Boolean);

    return `Entrega parcial. ${faltantes.join('; ')}`.slice(0, 250);
  }

  obtenerDetallesEntregaPayload(): Array<{ pedido_detalle_id: number; cantidad_entregada: number }> {
    return (this.pedidoSeleccionado?.detalles ?? []).map((detalle) => ({
      pedido_detalle_id: detalle.pedido_detalle_id,
      cantidad_entregada: this.cantidadEntregaParcial(detalle),
    }));
  }

  puedeEditarCoordenadas(): boolean {
    return !this.evidenciaTieneCoordenadas || this.evidenciaEdicionHabilitada;
  }

  puedeEditarFotoFrontis(): boolean {
    return !this.evidenciaTieneFoto || this.evidenciaEdicionHabilitada;
  }

  alternarActualizacionEvidencia(): void {
    this.evidenciaEdicionHabilitada = !this.evidenciaEdicionHabilitada;
    if (!this.evidenciaEdicionHabilitada && this.pedidoSeleccionado) {
      this.cargarEvidenciaPedido(this.pedidoSeleccionado);
    }
  }

  abrirDetallePedido(pedido: PedidoDelivery): void {
    this.pedidoDetalleModal = pedido;
  }

  cerrarModalDetallePedido(): void {
    this.pedidoDetalleModal = null;
  }

  cambiarFiltroEstadoDelivery(
    filtro: 'pendientes' | 'entregados' | 'parciales' | 'no-entregados',
  ): void {
    this.filtroEstadoDelivery = filtro;
  }

  contarPedidosPendientesDelivery(): number {
    return this.pedidos.filter((pedido) => pedido.estado_id === 1).length;
  }

  contarPedidosEntregadosDelivery(): number {
    return this.pedidos.filter((pedido) => pedido.estado_id === 2).length;
  }

  contarPedidosNoEntregadosDelivery(): number {
    return this.pedidos.filter(
      (pedido) => pedido.estado_id === 5 || pedido.estado_id === 3,
    ).length;
  }

  contarPedidosParcialesDelivery(): number {
    return this.pedidos.filter((pedido) => pedido.estado_id === 6).length;
  }

  pedidosPendientesDelivery(): PedidoDelivery[] {
    return this.pedidosFiltrados.filter((pedido) => pedido.estado_id === 1);
  }

  pedidosEnRutaDelivery(): PedidoDelivery[] {
    return [];
  }

  pedidosEntregadosDelivery(): PedidoDelivery[] {
    return this.pedidosFiltrados.filter((pedido) => pedido.estado_id === 2);
  }

  pedidosNoEntregadosDelivery(): PedidoDelivery[] {
    return this.pedidosFiltrados.filter(
      (pedido) => pedido.estado_id === 5 || pedido.estado_id === 3,
    );
  }

  pedidosParcialesDelivery(): PedidoDelivery[] {
    return this.pedidosFiltrados.filter((pedido) => pedido.estado_id === 6);
  }

  pedidosCategoriaActivaDelivery(): PedidoDelivery[] {
    if (this.filtroEstadoDelivery === 'entregados') {
      return this.pedidosEntregadosDelivery();
    }

    if (this.filtroEstadoDelivery === 'no-entregados') {
      return this.pedidosNoEntregadosDelivery();
    }

    if (this.filtroEstadoDelivery === 'parciales') {
      return this.pedidosParcialesDelivery();
    }

    return this.pedidosPendientesDelivery();
  }

  pedidosRutaDelivery(): PedidoDelivery[] {
    return this.pedidosFiltrados.filter((pedido) => pedido.estado_id === 1);
  }

  abrirMapaDelivery(): void {
    const pedidosRuta = this.pedidosRutaDelivery();
    const pedidosConUbicacion = pedidosRuta
      .map((pedido) => this.crearPuntoRuta(pedido))
      .filter((punto): punto is PuntoRutaDelivery => !!punto);

    this.pedidosSinUbicacionRuta = pedidosRuta.filter(
      (pedido) => !this.crearPuntoRuta(pedido),
    );

    if (!pedidosConUbicacion.length) {
      this.mensajeError =
        'No hay pedidos pendientes con coordenadas guardadas.';
      return;
    }

    this.mostrarMapaDelivery = true;
    this.puntosRutaDelivery = this.ordenarPuntosRuta(pedidosConUbicacion);
    this.necesitaRenderMapaDelivery = true;
  }

  cerrarMapaDelivery(): void {
    this.mostrarMapaDelivery = false;
    this.puntosRutaDelivery = [];
    this.pedidosSinUbicacionRuta = [];
    this.destruirMapaDelivery();
  }

  usarMiUbicacionRuta(): void {
    if (!navigator.geolocation) {
      this.mensajeError = 'Este dispositivo no permite capturar ubicacion.';
      return;
    }

    this.cargandoUbicacionRuta = true;
    navigator.geolocation.getCurrentPosition(
      (posicion) => {
        this.ubicacionActualDelivery = {
          latitud: Number(posicion.coords.latitude.toFixed(8)),
          longitud: Number(posicion.coords.longitude.toFixed(8)),
        };
        this.puntosRutaDelivery = this.ordenarPuntosRuta(
          this.puntosRutaDelivery.map((punto) => ({ ...punto })),
        );
        this.cargandoUbicacionRuta = false;
        this.necesitaRenderMapaDelivery = true;
        this.mostrarAvisoDelivery('Ubicación actualizada para ordenar la ruta.', 'success');
      },
      () => {
        this.cargandoUbicacionRuta = false;
        this.mensajeError = 'No se pudo capturar tu ubicacion actual.';
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  abrirRutaCompletaGoogleMaps(): void {
    if (!this.puntosRutaDelivery.length) {
      return;
    }

    const destino = this.puntosRutaDelivery[this.puntosRutaDelivery.length - 1];
    const intermedios = this.puntosRutaDelivery.slice(0, -1);
    const origen = this.ubicacionActualDelivery
      ? `&origin=${this.ubicacionActualDelivery.latitud},${this.ubicacionActualDelivery.longitud}`
      : '';
    const waypoints = intermedios.length
      ? `&waypoints=${encodeURIComponent(
          intermedios
            .map((punto) => `${punto.latitud},${punto.longitud}`)
            .join('|'),
        )}`
      : '';

    window.open(
      `https://www.google.com/maps/dir/?api=1${origen}&destination=${destino.latitud},${destino.longitud}${waypoints}&travelmode=driving`,
      '_blank',
    );
  }

  private crearPuntoRuta(pedido: PedidoDelivery): PuntoRutaDelivery | null {
    const latitud = Number(pedido.latitud ?? pedido.cliente?.latitud ?? 0);
    const longitud = Number(pedido.longitud ?? pedido.cliente?.longitud ?? 0);

    if (
      !Number.isFinite(latitud) ||
      !Number.isFinite(longitud) ||
      (latitud === 0 && longitud === 0)
    ) {
      return null;
    }

    return {
      pedido,
      latitud,
      longitud,
      orden: 0,
      distanciaKm: null,
    };
  }

  private ordenarPuntosRuta(puntos: PuntoRutaDelivery[]): PuntoRutaDelivery[] {
    const pendientes = [...puntos];
    const ordenados: PuntoRutaDelivery[] = [];
    let origen = this.ubicacionActualDelivery
      ? {
          latitud: this.ubicacionActualDelivery.latitud,
          longitud: this.ubicacionActualDelivery.longitud,
        }
      : { latitud: pendientes[0].latitud, longitud: pendientes[0].longitud };

    while (pendientes.length) {
      let mejorIndice = 0;
      let mejorDistancia = Number.POSITIVE_INFINITY;

      pendientes.forEach((punto, indice) => {
        const distancia = this.calcularDistanciaKm(
          origen.latitud,
          origen.longitud,
          punto.latitud,
          punto.longitud,
        );
        if (distancia < mejorDistancia) {
          mejorDistancia = distancia;
          mejorIndice = indice;
        }
      });

      const [siguiente] = pendientes.splice(mejorIndice, 1);
      ordenados.push({
        ...siguiente,
        orden: ordenados.length + 1,
        distanciaKm: Number.isFinite(mejorDistancia)
          ? Number(mejorDistancia.toFixed(2))
          : null,
      });
      origen = { latitud: siguiente.latitud, longitud: siguiente.longitud };
    }

    return ordenados;
  }

  private calcularDistanciaKm(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const radioTierraKm = 6371;
    const dLat = this.gradosARadianes(lat2 - lat1);
    const dLon = this.gradosARadianes(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.gradosARadianes(lat1)) *
        Math.cos(this.gradosARadianes(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    return radioTierraKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  private gradosARadianes(valor: number): number {
    return (valor * Math.PI) / 180;
  }

  private async renderizarMapaDelivery(): Promise<void> {
    const contenedor = this.mapaDeliveryContenedor?.nativeElement;
    if (!contenedor || !this.puntosRutaDelivery.length) {
      return;
    }

    const L = await this.obtenerLeaflet();
    this.destruirMapaDelivery();

    this.mapaDelivery = L.map(contenedor, {
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(this.mapaDelivery);

    this.capaMarcadoresDelivery = L.layerGroup().addTo(this.mapaDelivery);
    const coordenadas: Leaflet.LatLngExpression[] = [];

    if (this.ubicacionActualDelivery) {
      const ubicacion: Leaflet.LatLngExpression = [
        this.ubicacionActualDelivery.latitud,
        this.ubicacionActualDelivery.longitud,
      ];
      coordenadas.push(ubicacion);
      L.circleMarker(ubicacion, {
        radius: 8,
        color: '#0ea5e9',
        fillColor: '#38bdf8',
        fillOpacity: 0.9,
      })
        .bindPopup('Tu ubicacion actual')
        .addTo(this.capaMarcadoresDelivery);
    }

    this.puntosRutaDelivery.forEach((punto) => {
      const posicion: Leaflet.LatLngExpression = [punto.latitud, punto.longitud];
      coordenadas.push(posicion);
      L.marker(posicion, {
        icon: L.divIcon({
          className: 'delivery-map-marker',
          html: `<span>${punto.orden}</span>`,
          iconSize: [34, 34],
          iconAnchor: [17, 17],
        }),
      })
        .bindPopup(
          `<strong>Pedido ${this.obtenerNumeroVisualPedido(punto.pedido)}</strong><br>${this.obtenerNombreCliente(
            punto.pedido.cliente,
          )}<br>Debe S/ ${this.obtenerSaldoPendiente(punto.pedido).toFixed(2)}`,
        )
        .addTo(this.capaMarcadoresDelivery!);
    });

    if (this.puntosRutaDelivery.length > 1) {
      L.polyline(
        this.puntosRutaDelivery.map((punto) => [punto.latitud, punto.longitud]),
        { color: '#2563eb', weight: 4, opacity: 0.75 },
      ).addTo(this.capaMarcadoresDelivery);
    }

    this.mapaDelivery.fitBounds(L.latLngBounds(coordenadas), {
      padding: [28, 28],
      maxZoom: 16,
    });

    window.setTimeout(() => this.mapaDelivery?.invalidateSize(), 120);
  }

  private async obtenerLeaflet(): Promise<typeof Leaflet> {
    if (!this.leafletLib) {
      this.leafletLib = await import('leaflet');
    }

    return this.leafletLib;
  }

  private destruirMapaDelivery(): void {
    if (this.mapaDelivery) {
      this.mapaDelivery.remove();
      this.mapaDelivery = null;
      this.capaMarcadoresDelivery = null;
    }
  }

  cobrosAtrasadosFiltrados(): CuentaCliente[] {
    const termino = this.filtroCobrosAtrasados.trim().toLowerCase();
    if (!termino) {
      return this.cobrosAtrasadosDelivery;
    }

    return this.cobrosAtrasadosDelivery.filter((cuenta) => {
      const cliente = cuenta.cliente;
      const nombre = this.obtenerNombreCliente(cliente).toLowerCase();
      const documento =
        `${cliente?.dni ?? ''} ${cliente?.ruc ?? ''}`.toLowerCase();
      const referencia = (cliente?.referencias ?? '').toLowerCase();
      const pedidos = cuenta.pedidos ?? [];
      const coincidePedido = pedidos.some((pedido) =>
        `${pedido.pedido_id}`.includes(termino),
      );
      const coincideProducto = pedidos.some((pedido) =>
        (pedido.detalles ?? []).some((detalle) =>
          detalle.descripcion.toLowerCase().includes(termino),
        ),
      );
      return (
        nombre.includes(termino) ||
        documento.includes(termino) ||
        referencia.includes(termino) ||
        coincidePedido ||
        coincideProducto
      );
    });
  }

  obtenerMaximoCobroAtrasado(): number {
    if (!this.cuentaCobroAtrasado) {
      return 0;
    }

    if (this.modoCobroAtrasado === 'pedido') {
      const pedido = this.cuentaCobroAtrasado.pedidos.find(
        (item) => item.pedido_id === this.pedidoCobroAtrasadoId,
      );
      return pedido ? this.obtenerSaldoPendiente(pedido) : 0;
    }

    return Number(this.cuentaCobroAtrasado.saldo_pendiente ?? 0);
  }

  calcularDistribucionCobroAtrasado(): Array<{ pedido: PedidoDelivery; monto: number }> {
    if (!this.cuentaCobroAtrasado) {
      return [];
    }

    const monto = Number(this.montoPagoCuenta ?? 0);
    if (!Number.isFinite(monto) || monto <= 0) {
      return [];
    }

    const pedidos = this.modoCobroAtrasado === 'pedido'
      ? this.cuentaCobroAtrasado.pedidos.filter(
          (pedido) => pedido.pedido_id === this.pedidoCobroAtrasadoId,
        )
      : this.cuentaCobroAtrasado.pedidos;
    let restante = monto;

    return pedidos
      .map((pedido) => {
        const saldo = this.obtenerSaldoPendiente(pedido);
        const aplicado = Math.min(saldo, Math.max(0, restante));
        restante = Number((restante - aplicado).toFixed(2));
        return { pedido, monto: Number(aplicado.toFixed(2)) };
      })
      .filter((aplicacion) => aplicacion.monto > 0);
  }

  async cambiarEstadoDelivery(pedido: PedidoDelivery, estadoId: 2 | 5 | 6): Promise<void> {
    if (!this.pedidoDisponibleParaGestion(pedido)) {
      this.mensajeError = 'Este pedido está asignado a otro delivery.';
      return;
    }

    if (estadoId === 5 || estadoId === 6) {
      this.seleccionarPedido(pedido);
      this.estadoDestino = estadoId;
      if (estadoId === 5) {
        this.motivoCancelacion = '';
      }
      return;
    }

    this.guardandoGestion = true;
    this.mensajeError = '';

    this.http
      .patch(
        `/api/pedidos-delivery/${pedido.pedido_id}/gestion`,
        {
          estado_id: estadoId,
          motivo_cancelacion: null,
          estado_pago: 'PENDIENTE',
          monto_recibido: null,
          pago_parcial: null,
        },
        { headers: this.obtenerHeaders() },
      )
      .subscribe({
        next: () => {
          this.guardandoGestion = false;
          this.mostrarAvisoDelivery(
            estadoId === 2
              ? 'Pedido marcado como entregado.'
              : 'Pedido marcado como no entregado.',
            'success',
          );
          this.cargarStockDisponible();
          this.recargarVistaActual();
        },
        error: (error) => {
          this.guardandoGestion = false;
          this.mensajeError = this.extraerError(
            error,
            'No se pudo actualizar el estado del pedido.',
          );
        },
      });
  }

  async marcarVueltoPagado(pedido: PedidoDelivery): Promise<void> {
    const pago = this.obtenerPagoConVueltoPendiente(pedido);
    if (this.guardandoGestion || !pago) {
      return;
    }

    const montoVuelto = this.obtenerMontoVuelto(pedido);
    const confirmado = await this.confirmacionServicio.confirmar({
      titulo: 'Confirmar entrega de vuelto',
      mensaje: `¿Vas a entregar el vuelto de S/ ${montoVuelto.toFixed(2)} del pedido #${pedido.pedido_id}?`,
      detalle: 'Al confirmar, el sistema marcará el vuelto como entregado y guardará esta operación.',
      textoConfirmar: 'Sí, entregar vuelto',
      tipo: 'normal',
      icono: 'wallet',
    });
    if (!confirmado) {
      return;
    }

    this.guardandoGestion = true;
    this.http
      .patch<PedidoDelivery>(
        `/api/pedidos-delivery/${pedido.pedido_id}/pagos/${pago.pedido_pago_id}/vuelto-entregado`,
        {},
        { headers: this.obtenerHeaders() },
      )
      .subscribe({
        next: (actualizado) => {
          this.guardandoGestion = false;
          if (this.pedidoDetalleModal?.pedido_id === actualizado.pedido_id) {
            this.pedidoDetalleModal = actualizado;
          }
          this.mostrarAvisoDelivery('Vuelto entregado y guardado.', 'success');
          this.recargarVistaActual();
        },
        error: (error) => {
          this.guardandoGestion = false;
          this.mensajeError = this.extraerError(
            error,
            'No se pudo confirmar la entrega del vuelto.',
          );
        },
      });
  }

  pagarTodoPedido(pedido: PedidoDelivery): void {
    if (!this.mostrarAccionPagarTodo(pedido)) {
      return;
    }

    const saldo = this.obtenerSaldoPendiente(pedido);
    this.guardandoGestion = true;
    this.mensajeError = '';

    this.http
      .patch(
        `/api/pedidos-delivery/${pedido.pedido_id}/gestion`,
        {
          estado_id: pedido.estado_id,
          motivo_cancelacion:
            pedido.estado_id === 3 || pedido.estado_id === 6
              ? pedido.motivo_cancelacion
              : null,
          detalles_entrega: pedido.estado_id === 6
            ? pedido.detalles.map((detalle) => ({
                pedido_detalle_id: detalle.pedido_detalle_id,
                cantidad_entregada: Number(detalle.cantidad_entregada ?? 0),
              }))
            : null,
          estado_pago: 'COMPLETO',
          // Se usa el saldo, no el total original, para no duplicar pagos a cuenta previos.
          monto_recibido: saldo,
          pago_parcial: saldo,
        },
        { headers: this.obtenerHeaders() },
      )
      .subscribe({
        next: () => {
          this.guardandoGestion = false;
          this.mostrarAvisoDelivery('Pago completado correctamente.', 'success');
          this.recargarVistaActual();
        },
        error: (error) => {
          this.guardandoGestion = false;
          this.mensajeError = this.extraerError(
            error,
            'No se pudo completar el pago del pedido.',
          );
        },
      });
  }

  async pagarVueltoPedido(pedido: PedidoDelivery): Promise<void> {
    if (!this.mostrarAccionPagarVuelto(pedido)) {
      return;
    }

    await this.marcarVueltoPagado(pedido);
  }

  abrirRegistroPagoCuenta(pedido: PedidoDelivery): void {
    this.pedidoPagoPendiente = pedido;
    this.cuentaPagoPendiente = null;
    this.cuentaCobroAtrasado = null;
    this.montoPagoCuenta = null;
    this.errorPagoCuenta = '';
  }

  abrirCobroAtrasado(cuenta: CuentaCliente): void {
    this.cuentaCobroAtrasado = cuenta;
    this.pedidoPagoPendiente = null;
    this.cuentaPagoPendiente = null;
    this.modoCobroAtrasado = 'automatico';
    this.pedidoCobroAtrasadoId = cuenta.pedidos[0]?.pedido_id ?? null;
    this.montoPagoCuenta = null;
    this.errorPagoCuenta = '';
  }

  abrirCuentaCliente(pedido: PedidoDelivery): void {
    if (!this.mostrarAccionVerCuenta(pedido)) {
      return;
    }

    this.cerrarCuentaCliente();
    this.clienteCuenta = pedido.cliente;
    this.mensajeError = '';
    this.cargarCuentaCliente();
    this.cuentasActualizacionTimer = setInterval(() => this.cargarCuentaCliente(), 5000);
  }

  cerrarCuentaCliente(): void {
    this.clienteCuenta = null;
    this.cuentaClienteSeleccionada = null;
    this.errorCuenta = '';
    this.avisoPagoCuenta = '';
    this.detenerActualizacionCuenta();
  }

  cargarCuentaCliente(): void {
    if (!this.clienteCuenta || this.registrandoPago || this.consultaCuenta?.closed === false) {
      return;
    }

    this.errorCuenta = '';
    const clienteId = this.clienteCuenta.cliente_id;
    this.consultaCuenta = this.http
      .get<CuentaCliente>(`/api/cuentas-por-cobrar/clientes/${clienteId}`, {
        headers: this.obtenerHeaders(),
      })
      .subscribe({
        next: (cuenta) => {
          this.cuentaClienteSeleccionada = cuenta;
        },
        error: (error) => {
          this.errorCuenta = this.extraerError(error, 'No se pudo cargar la cuenta del cliente.');
        },
      });
  }

  private detenerActualizacionCuenta(): void {
    this.consultaCuenta?.unsubscribe();
    this.consultaCuenta = undefined;
    if (this.cuentasActualizacionTimer !== null) {
      clearInterval(this.cuentasActualizacionTimer);
      this.cuentasActualizacionTimer = null;
    }
  }

  abrirRegistroPagoCliente(cuenta: CuentaCliente): void {
    this.cuentaPagoPendiente = cuenta;
    this.pedidoPagoPendiente = null;
    this.cuentaCobroAtrasado = null;
    this.montoPagoCuenta = null;
    this.errorPagoCuenta = '';
  }

  cerrarRegistroPagoCuenta(): void {
    if (this.registrandoPago) {
      return;
    }

    this.pedidoPagoPendiente = null;
    this.cuentaPagoPendiente = null;
    this.cuentaCobroAtrasado = null;
    this.modoCobroAtrasado = 'automatico';
    this.pedidoCobroAtrasadoId = null;
    this.montoPagoCuenta = null;
    this.errorPagoCuenta = '';
  }

  registrarPagoCuenta(): void {
    if (this.registrandoPago || (!this.pedidoPagoPendiente && !this.cuentaPagoPendiente && !this.cuentaCobroAtrasado)) {
      return;
    }

    const monto = Number(this.montoPagoCuenta ?? 0);
    if (!Number.isFinite(monto) || monto <= 0) {
      this.errorPagoCuenta = 'Ingresa un monto mayor a 0.';
      return;
    }
    if (this.cuentaCobroAtrasado && monto > this.cuentaCobroAtrasado.saldo_pendiente) {
      this.errorPagoCuenta = 'El monto supera el saldo pendiente de la cuenta.';
      return;
    }
    if (this.cuentaCobroAtrasado && this.modoCobroAtrasado === 'pedido') {
      const pedido = this.cuentaCobroAtrasado.pedidos.find(
        (item) => item.pedido_id === this.pedidoCobroAtrasadoId,
      );
      if (!pedido) {
        this.errorPagoCuenta = 'Selecciona el pedido que indicó el cliente.';
        return;
      }
      if (monto > this.obtenerSaldoPendiente(pedido)) {
        this.errorPagoCuenta = 'El monto supera el saldo del pedido seleccionado.';
        return;
      }
    }
    if (this.cuentaPagoPendiente && monto > this.cuentaPagoPendiente.saldo_pendiente) {
      this.errorPagoCuenta = 'El monto supera el saldo pendiente de la cuenta.';
      return;
    }

    this.registrandoPago = true;
    this.errorPagoCuenta = '';
    this.consultaCuenta?.unsubscribe();

    const esCobroAtrasado = this.cuentaCobroAtrasado !== null;
    const url = esCobroAtrasado
      ? `/api/pedidos-delivery/cobros-atrasados/clientes/${this.cuentaCobroAtrasado?.cliente.cliente_id}/pagos`
      : this.cuentaPagoPendiente
        ? `/api/cuentas-por-cobrar/clientes/${this.cuentaPagoPendiente.cliente.cliente_id}/pagos`
        : `/api/pedidos-delivery/${this.pedidoPagoPendiente?.pedido_id}/pagos`;
    const body = esCobroAtrasado
      ? {
          monto,
          modo: this.modoCobroAtrasado,
          pedido_id: this.modoCobroAtrasado === 'pedido' ? this.pedidoCobroAtrasadoId : null,
        }
      : { monto };

    this.http
      .post<PedidoDelivery | CuentaCliente>(url, body, { headers: this.obtenerHeaders() })
      .subscribe({
        next: (respuesta) => {
          this.registrandoPago = false;
          if (this.clienteCuenta) {
            if (this.cuentaPagoPendiente) {
              this.cuentaClienteSeleccionada = respuesta as CuentaCliente;
            } else {
              this.cargarCuentaCliente();
            }
            this.avisoPagoCuenta = 'Pago registrado correctamente.';
          }
          const mensaje = esCobroAtrasado
            ? `Cobro de S/ ${monto.toFixed(2)} aplicado correctamente.`
            : 'Pago registrado correctamente.';
          this.cerrarRegistroPagoCuenta();
          this.mostrarAvisoDelivery(mensaje, 'success');
          this.recargarVistaActual();
        },
        error: (error) => {
          this.registrandoPago = false;
          this.errorPagoCuenta = this.extraerError(
            error,
            'No se pudo registrar el pago.',
          );
        },
      });
  }

  async guardarEstadoYPago(): Promise<void> {
    if (!this.pedidoSeleccionado) {
      return;
    }

    const monto = Number(this.montoRecibido ?? 0);
    if (!Number.isFinite(monto) || monto < 0) {
      this.mensajeError = 'Ingresa un monto recibido valido.';
      return;
    }

    const estadoSinCobro = this.estadoDestino === 5;
    const esEntregaParcial = this.estadoDestino === 6;
    if (estadoSinCobro && monto > 0) {
      this.mensajeError =
        'Un pedido no entregado no puede registrar un pago.';
      return;
    }

    const motivoEstado = this.motivoCancelacion.trim();
    if (estadoSinCobro && motivoEstado.length < 5) {
      this.mensajeError =
        'Escribe el detalle de lo ocurrido (mínimo 5 caracteres).';
      return;
    }

    this.motivoCancelacion = motivoEstado;

    if (esEntregaParcial) {
      const totalParcial = this.obtenerTotalEntregaParcial();
      const totalPedido = Number(this.pedidoSeleccionado.total ?? 0);
      if (totalParcial <= 0) {
        this.mensajeError = 'Selecciona al menos un producto para la entrega parcial.';
        return;
      }
      if (totalParcial >= totalPedido - 0.009) {
        this.mensajeError = 'Si el cliente recibe todo, selecciona ENTREGADO.';
        return;
      }

      const confirmado = await this.confirmacionServicio.confirmar({
        titulo: 'Confirmar entrega parcial',
        mensaje: `¿Confirmas entregar solo los productos seleccionados del pedido #${this.pedidoSeleccionado.pedido_id}?`,
        detalle: `Se cobrará únicamente S/ ${totalParcial.toFixed(2)} por lo entregado.`,
        textoConfirmar: 'Sí, registrar entrega parcial',
        tipo: 'normal',
        icono: 'package',
      });
      if (!confirmado) {
        return;
      }
    }

    if (estadoSinCobro) {
      const confirmado = await this.confirmacionServicio.confirmar({
        titulo: 'Marcar como no entregado',
        mensaje: `¿Deseas marcar como no entregado el pedido #${this.pedidoSeleccionado.pedido_id}?`,
        detalle: 'No se registrará ningún cobro y el detalle quedará guardado en el pedido para revisión.',
        textoConfirmar: 'Sí, marcar',
        tipo: 'advertencia',
        icono: 'circle-alert'
      });
      if (!confirmado) {
        return;
      }
    }

    const saldo = esEntregaParcial
      ? this.obtenerSaldoGestion()
      : this.obtenerSaldoPendiente(this.pedidoSeleccionado);
    const estadoPagoCalculado: 'COMPLETO' | 'PENDIENTE' | 'PARCIAL' =
      estadoSinCobro || monto <= 0
        ? 'PENDIENTE'
        : monto >= saldo
          ? 'COMPLETO'
          : 'PARCIAL';
    const pagoAplicable = estadoSinCobro ? 0 : Math.min(saldo, monto);

    this.guardandoGestion = true;

    this.http
      .patch(
        `/api/pedidos-delivery/${this.pedidoSeleccionado.pedido_id}/gestion`,
        {
          estado_id: this.estadoDestino,
          motivo_cancelacion:
            estadoSinCobro
              ? motivoEstado
              : esEntregaParcial
                ? this.obtenerDetalleEntregaParcial()
                : null,
          detalles_entrega: esEntregaParcial
            ? this.obtenerDetallesEntregaPayload()
            : null,
          estado_pago: estadoPagoCalculado,
          monto_recibido: estadoSinCobro ? 0 : monto,
          pago_parcial: pagoAplicable,
        },
        { headers: this.obtenerHeaders() },
      )
      .subscribe({
        next: (pedidoActualizado) => {
          this.guardandoGestion = false;
          this.pedidoSeleccionado = pedidoActualizado as PedidoDelivery;
          this.montoRecibido = null;
          this.mostrarAvisoDelivery(
            estadoSinCobro ? 'Estado del pedido guardado.' : 'Estado y pago guardados.',
            'success',
          );
          this.recargarVistaActual();
        },
        error: (error) => {
          this.guardandoGestion = false;
          this.mensajeError = this.extraerError(
            error,
            'No se pudo guardar el estado y pago.',
          );
        },
      });
  }

  guardarUbicacionEvidencia(): void {
    if (!this.pedidoSeleccionado) {
      return;
    }

    if (this.comprimiendoFotoFrontis) {
      this.mensajeError = 'Espera a que termine de optimizar la foto.';
      return;
    }

    const tieneLatitud = this.latitud !== null && this.latitud !== undefined;
    const tieneLongitud = this.longitud !== null && this.longitud !== undefined;
    if (tieneLatitud !== tieneLongitud) {
      this.mensajeError = 'La latitud y la longitud deben guardarse juntas.';
      return;
    }

    this.guardandoUbicacion = true;
    const formData = new FormData();

    if (this.latitud !== null && this.latitud !== undefined) {
      formData.append('latitud', String(this.latitud));
    }

    if (this.longitud !== null && this.longitud !== undefined) {
      formData.append('longitud', String(this.longitud));
    }

    if (
      this.fotoFrontisUrl &&
      !this.fotoFrontisArchivo &&
      !this.esUrlFotoFrontisValida(this.fotoFrontisUrl)
    ) {
      this.guardandoUbicacion = false;
      this.mensajeError =
        'La URL de la foto no es valida. Toma una nueva foto o usa una URL completa.';
      return;
    }

    if (this.fotoFrontisUrl && !this.fotoFrontisArchivo) {
      formData.append(
        'foto_frontis_url',
        this.normalizarUrlFotoFrontis(this.fotoFrontisUrl),
      );
    }

    if (this.referenciasUbicacion) {
      formData.append('referencias', this.referenciasUbicacion);
    }

    if (this.fotoFrontisArchivo) {
      formData.append('frontis_foto', this.fotoFrontisArchivo);
    }

    this.http
      .post(
        `/api/pedidos-delivery/${this.pedidoSeleccionado.pedido_id}/ubicacion-evidencia`,
        formData,
        { headers: this.obtenerHeaders() },
      )
      .subscribe({
        next: (pedidoActualizado) => {
          const pedido = pedidoActualizado as PedidoDelivery;
          this.guardandoUbicacion = false;
          this.pedidoSeleccionado = pedido;
          this.cargarEvidenciaPedido(pedido);
          this.mostrarAvisoDelivery('Ficha de domicilio guardada.', 'success');
          this.recargarVistaActual();
        },
        error: (error) => {
          this.guardandoUbicacion = false;
          this.mensajeError = this.extraerError(
            error,
            'No se pudo guardar la evidencia.',
          );
        },
      });
  }

  capturarUbicacionActual(): void {
    if (!navigator.geolocation) {
      this.mensajeError = 'Este dispositivo no permite capturar ubicacion.';
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (posicion) => {
        this.latitud = Number(posicion.coords.latitude.toFixed(8));
        this.longitud = Number(posicion.coords.longitude.toFixed(8));
        this.mostrarAvisoDelivery('Ubicación GPS capturada.', 'success');
      },
      () => {
        this.mensajeError =
          'No se pudo obtener la ubicacion. Revisa permisos de GPS.';
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }

  manejarFotoFrontis(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0] ?? null;
    this.fotoFrontisArchivo = null;
    this.fotoFrontisInfo = '';

    if (!archivo) {
      return;
    }

    const tipoArchivo = archivo.type || '';
    const nombreArchivo = archivo.name.toLowerCase();
    const pareceImagen =
      tipoArchivo.startsWith('image/') ||
      /\.(jpg|jpeg|png|webp|heic|heif)$/i.test(nombreArchivo) ||
      tipoArchivo === '';

    if (!pareceImagen) {
      this.mensajeError = 'Selecciona una imagen valida para el frontis.';
      input.value = '';
      return;
    }

    this.comprimiendoFotoFrontis = true;
    this.mensajeError = '';
    this.fotoFrontisInfo = 'Preparando foto...';

    this.comprimirFotoFrontis(archivo)
      .then((fotoOptimizada) => {
        this.fotoFrontisArchivo = fotoOptimizada;
        this.fotoFrontisInfo = `Subiendo foto: ${this.formatearPesoArchivo(fotoOptimizada.size)}`;
      })
      .catch(() => {
        this.fotoFrontisArchivo = null;
        this.fotoFrontisInfo = '';
        this.mensajeError =
          'No se pudo optimizar la foto. Toma otra foto o selecciona una imagen mas liviana.';
      })
      .finally(() => {
        this.comprimiendoFotoFrontis = false;
        input.value = '';
        if (this.fotoFrontisArchivo) {
          this.guardarUbicacionEvidencia();
        }
      });
  }

  abrirWhatsapp(pedido: PedidoDelivery): void {
    const numero = this.normalizarNumero(pedido.cliente?.celular ?? '');
    if (!numero) {
      this.mensajeError = 'El cliente no tiene celular valido para WhatsApp.';
      return;
    }
    this.abrirUrlWhatsapp(
      numero,
      `Hola, tu pedido #${this.obtenerNumeroVisualPedido(pedido)} esta asignado para entrega.`,
    );
  }

  abrirWhatsappCuenta(cuenta: CuentaCliente): void {
    const numero = this.obtenerNumeroWhatsappCliente(cuenta.cliente);
    if (!numero) {
      this.mensajeError = 'Este cliente no tiene celular valido para WhatsApp.';
      return;
    }

    this.abrirUrlWhatsapp(numero, this.construirMensajeCuentaWhatsapp(cuenta));
  }

  abrirWhatsappPedidoPendiente(
    cuenta: CuentaCliente,
    pedido: PedidoDelivery,
  ): void {
    const numero = this.obtenerNumeroWhatsappCliente(cuenta.cliente);
    if (!numero) {
      this.mensajeError = 'Este cliente no tiene celular valido para WhatsApp.';
      return;
    }

    this.abrirUrlWhatsapp(
      numero,
      this.construirMensajePedidoWhatsapp(cuenta, pedido),
    );
  }

  tieneWhatsappCliente(cliente: PedidoCliente | null | undefined): boolean {
    return !!this.obtenerNumeroWhatsappCliente(cliente);
  }

  llamarCliente(pedido: PedidoDelivery): void {
    const numero = this.normalizarNumero(pedido.cliente?.celular ?? '');
    if (!numero) {
      return;
    }
    window.location.href = `tel:+51${numero}`;
  }

  abrirUbicacionPedido(pedido: PedidoDelivery): void {
    const latitud = Number(pedido.latitud ?? pedido.cliente?.latitud ?? 0);
    const longitud = Number(pedido.longitud ?? pedido.cliente?.longitud ?? 0);

    if (
      Number.isFinite(latitud) &&
      Number.isFinite(longitud) &&
      (latitud !== 0 || longitud !== 0)
    ) {
      window.open(
        `https://www.google.com/maps/dir/?api=1&destination=${latitud},${longitud}&travelmode=driving`,
        '_blank',
      );
      return;
    }

    const direccion =
      pedido.cliente?.direccion || pedido.cliente?.direccion_fiscal;
    if (direccion) {
      window.open(
        `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(direccion)}&travelmode=driving`,
        '_blank',
      );
      return;
    }

    this.mensajeError = 'Este pedido no tiene ubicacion registrada aun.';
  }

  verFotoFrontis(pedido: PedidoDelivery): void {
    const foto =
      pedido.foto_frontis_url || pedido.cliente?.foto_frontis_url || '';
    if (!foto) {
      this.mensajeError =
        'Este pedido no tiene foto de frontis registrada aun.';
      return;
    }

    const url = this.normalizarUrlFotoFrontis(foto);
    this.liberarFotoFrontisTemporal();

    if (!url.startsWith('/api/frontis/')) {
      this.fotoFrontisLightboxUrl = url;
      return;
    }

    this.http
      .get(url, { headers: this.obtenerHeaders(), responseType: 'blob' })
      .subscribe({
        next: (imagen) => {
          this.fotoFrontisLightboxUrl = URL.createObjectURL(imagen);
        },
        error: (error) => {
          this.mensajeError = this.extraerError(
            error,
            'No se pudo cargar la foto del frontis.',
          );
        },
      });
  }

  cerrarFotoFrontisLightbox(): void {
    this.liberarFotoFrontisTemporal();
  }

  abrirFotoFrontisEnPestana(): void {
    if (this.fotoFrontisLightboxUrl) {
      window.open(this.fotoFrontisLightboxUrl, '_blank');
    }
  }

  private liberarFotoFrontisTemporal(): void {
    if (this.fotoFrontisLightboxUrl.startsWith('blob:')) {
      URL.revokeObjectURL(this.fotoFrontisLightboxUrl);
    }
    this.fotoFrontisLightboxUrl = '';
  }

  private comprimirFotoFrontis(archivo: File): Promise<File> {
    const maxDimension = 1280;
    const pesoMaximoBytes = 900 * 1024;
    const pesoLimiteSinComprimir = 1900 * 1024;

    return new Promise((resolve, reject) => {
      const urlTemporal = URL.createObjectURL(archivo);
      const imagen = new Image();

      imagen.onload = () => {
        URL.revokeObjectURL(urlTemporal);

        const escala = Math.min(
          1,
          maxDimension / Math.max(imagen.width, imagen.height),
        );
        const ancho = Math.max(1, Math.round(imagen.width * escala));
        const alto = Math.max(1, Math.round(imagen.height * escala));
        const canvas = document.createElement('canvas');
        canvas.width = ancho;
        canvas.height = alto;

        const contexto = canvas.getContext('2d');
        if (!contexto) {
          reject();
          return;
        }

        contexto.drawImage(imagen, 0, 0, ancho, alto);
        const calidades = [0.72, 0.62, 0.52, 0.42];

        const intentarCalidad = (indice: number): void => {
          const calidad = calidades[indice] ?? calidades[calidades.length - 1];
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                if (archivo.size <= pesoLimiteSinComprimir) {
                  resolve(archivo);
                  return;
                }
                reject();
                return;
              }

              if (blob.size <= pesoMaximoBytes || indice >= calidades.length - 1) {
                const nombre = `frontis-${Date.now()}.jpg`;
                resolve(new File([blob], nombre, { type: 'image/jpeg' }));
                return;
              }

              intentarCalidad(indice + 1);
            },
            'image/jpeg',
            calidad,
          );
        };

        intentarCalidad(0);
      };

      imagen.onerror = () => {
        URL.revokeObjectURL(urlTemporal);
        if (archivo.size <= pesoLimiteSinComprimir) {
          resolve(archivo);
          return;
        }
        reject();
      };

      imagen.src = urlTemporal;
    });
  }

  private formatearPesoArchivo(bytes: number): string {
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  private esUrlFotoFrontisValida(url: string): boolean {
    const valor = url.trim();
    return (
      /^https?:\/\//i.test(valor) ||
      valor.startsWith('/api/frontis/') ||
      valor.startsWith('api/frontis/') ||
      valor.startsWith('/assets/images/frontis/') ||
      valor.startsWith('assets/images/frontis/') ||
      valor.startsWith('/assets/images/img-frontis/') ||
      valor.startsWith('assets/images/img-frontis/')
    );
  }

  private normalizarUrlFotoFrontis(url: string): string {
    const valor = url.trim();
    if (!valor) {
      return '';
    }

    const convertirRutaInterna = (ruta: string): string | null => {
      if (ruta.startsWith('/api/frontis/')) {
        return ruta;
      }
      if (ruta.startsWith('api/frontis/')) {
        return `/${ruta}`;
      }
      if (
        ruta.startsWith('/assets/images/frontis/') ||
        ruta.startsWith('/assets/images/img-frontis/')
      ) {
        return `/api/frontis/${ruta.split('/').pop() ?? ''}`;
      }
      if (
        ruta.startsWith('assets/images/frontis/') ||
        ruta.startsWith('assets/images/img-frontis/')
      ) {
        return `/api/frontis/${ruta.split('/').pop() ?? ''}`;
      }
      return null;
    };

    const rutaConvertida = convertirRutaInterna(valor);
    if (rutaConvertida) {
      return rutaConvertida;
    }

    if (/^https?:\/\//i.test(valor)) {
      try {
        const urlAbsoluta = new URL(valor);
        const rutaAbsolutaConvertida = convertirRutaInterna(urlAbsoluta.pathname);
        return rutaAbsolutaConvertida ?? valor;
      } catch {
        return valor;
      }
    }

    return valor;
  }
  obtenerEtiquetaEstado(estadoId: number): string {
    if (estadoId === 2) {
      return 'ENTREGADO';
    }
    if (estadoId === 3) {
      return 'NO ENTREGADO';
    }
    if (estadoId === 4) {
      return 'PENDIENTE';
    }
    if (estadoId === 5) {
      return 'NO ENTREGADO';
    }
    if (estadoId === 6) {
      return 'ENTREGA PARCIAL';
    }
    return 'PENDIENTE';
  }

  obtenerEtiquetaEstadoPedido(pedido: PedidoDelivery): string {
    if (pedido.tipo_pedido === 'MESA' && ![3, 5, 6].includes(pedido.estado_id)) {
      return 'ENTREGADO';
    }

    return this.obtenerEtiquetaEstado(pedido.estado_id);
  }

  obtenerEtiquetaEstadoPago(pedido: PedidoDelivery): string {
    if (pedido.estado_id === 3 || pedido.estado_id === 5) {
      return 'NO APLICA';
    }

    const estado = this.obtenerEstadoPagoCalculado(pedido);
    return estado === 'NO_APLICA' ? 'NO APLICA' : estado;
  }

  obtenerClaseBadgeEstado(estadoId: number): string {
    if (estadoId === 2) {
      return 'badge--success';
    }
    if (estadoId === 4) {
      return 'badge--warning';
    }
    if (estadoId === 5) {
      return 'badge--danger';
    }
    if (estadoId === 6) {
      return 'badge--info';
    }
    return 'badge--warning';
  }

  obtenerClaseBadgePago(pedido: PedidoDelivery): string {
    const estado = this.obtenerEtiquetaEstadoPago(pedido);

    if (pedido.estado_id === 3 || pedido.estado_id === 5 || estado === 'NO APLICA') {
      return 'badge--neutral';
    }

    const ultimoPago = this.obtenerUltimoPago(pedido);

    if (
      ultimoPago &&
      Number(ultimoPago.vuelto ?? 0) > 0 &&
      this.estaVueltoPagado(pedido)
    ) {
      return 'badge--success';
    }

    if (estado === 'COMPLETO') {
      return 'badge--success';
    }
    if (estado === 'PARCIAL') {
      return 'badge--info';
    }
    if (estado === 'PENDIENTE') {
      return 'badge--warning';
    }
    return 'badge--neutral';
  }

  obtenerResumenEstadoPago(pedido: PedidoDelivery): string {
    if (pedido.estado_id === 3 || pedido.estado_id === 5) {
      return 'NO APLICA';
    }

    const estado = this.obtenerEtiquetaEstadoPago(pedido);
    const detalle = this.obtenerDetalleEstadoPago(pedido);

    const estadoVisible =
      estado === 'PARCIAL' ? 'PAGO RECIBIDO, QUEDA SALDO' : estado;
    return detalle ? `${estadoVisible}  ${detalle}` : estadoVisible;
  }

  obtenerFechaHoraCorta(fecha: string | null | undefined): string {
    if (!fecha) {
      return '';
    }

    const date = new Date(fecha);
    if (Number.isNaN(date.getTime())) {
      return '';
    }

    return new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  }

  obtenerNumeroVisualPedido(pedido: PedidoDelivery | null): number | string {
    if (!pedido) {
      return '';
    }

    const pedidosDelDia = this.pedidos
      .filter((item) => this.esPedidoDelMismoDia(item, pedido))
      .sort((a, b) => a.pedido_id - b.pedido_id);

    const indice = pedidosDelDia.findIndex(
      (item) => item.pedido_id === pedido.pedido_id,
    );
    return indice >= 0 ? indice + 1 : pedido.pedido_id;
  }

  obtenerEstadoPagoTabla(pedido: PedidoDelivery): string {
    return this.obtenerResumenEstadoPago(pedido);
  }

  mostrarAccionPagarVuelto(pedido: PedidoDelivery): boolean {
    if (pedido.estado_id === 3 || pedido.estado_id === 5) {
      return false;
    }

    return this.obtenerPagoConVueltoPendiente(pedido) !== null;
  }

  obtenerMontoVuelto(pedido: PedidoDelivery): number {
    return Math.max(
      0,
      Number(Number(this.obtenerPagoConVueltoPendiente(pedido)?.vuelto ?? 0).toFixed(2)),
    );
  }

  mostrarAccionPagarTodo(pedido: PedidoDelivery): boolean {
    if (pedido.estado_id === 3 || pedido.estado_id === 5) {
      return false;
    }

    const estadoPago = this.obtenerEtiquetaEstadoPago(pedido);
    return estadoPago === 'PARCIAL' || estadoPago === 'PENDIENTE';
  }

  mostrarAccionVerCuenta(pedido: PedidoDelivery): boolean {
    return this.sesionServicio.usuarioEsRol('admin') && this.pedidoPorCobrar(pedido);
  }

  private pedidoPorCobrar(pedido: PedidoDelivery): boolean {
    return (
      !!pedido.cliente?.cliente_id &&
      (pedido.tipo_pedido === 'MESA' || [2, 6].includes(pedido.estado_id)) &&
      this.obtenerSaldoPendiente(pedido) > 0
    );
  }

  mostrarAccionVerDetalle(_pedido: PedidoDelivery): boolean {
    return true;
  }

  estaVueltoPagado(pedido: PedidoDelivery): boolean {
    if (pedido.estado_id === 3 || pedido.estado_id === 5) {
      return false;
    }

    const pagosConVuelto = (pedido.pagos ?? []).filter((pago) => Number(pago.vuelto ?? 0) > 0);
    return pagosConVuelto.length > 0 && pagosConVuelto.every((pago) => !!pago.vuelto_entregado_en);
  }

  obtenerDetalleEstadoPago(pedido: PedidoDelivery): string {
    if (pedido.estado_id === 3 || pedido.estado_id === 5) {
      return '';
    }

    const total = this.obtenerTotalCobro(pedido);
    const pagado = this.obtenerMontoPagado(pedido);
    const saldo = this.obtenerSaldoPendiente(pedido);

    if (saldo > 0 && pagado > 0) {
      return `Pago S/ ${pagado.toFixed(2)} - Debe S/ ${saldo.toFixed(2)}`;
    }

    if (saldo > 0) {
      return `Debe S/ ${total.toFixed(2)}`;
    }

    return '';
  }

  obtenerTipoPedido(pedido: PedidoDelivery): string {
    const tieneEncargos = (pedido.detalles ?? []).some((detalle) => detalle.tipo_item === 'ENCARGO');
    const tieneProductosPropios = (pedido.detalles ?? []).some((detalle) => detalle.tipo_item !== 'ENCARGO');
    if (tieneEncargos && tieneProductosPropios) {
      return 'Venta + encargo';
    }
    if (tieneEncargos || pedido.tipo_operacion === 'ENCARGO') {
      return 'Encargo externo';
    }

    return pedido.tipo_pedido === 'MESA' ? 'Mesa · Fiado' : 'Delivery';
  }

  obtenerNombreCliente(cliente: PedidoCliente | null | undefined): string {
    if (!cliente) {
      return 'Cliente sin datos';
    }

    const nombre = `${cliente.nombres ?? ''} ${cliente.apellidos ?? ''}`.trim();
    return nombre || cliente.nombre_empresa || 'Cliente sin nombre';
  }

  obtenerInicialesCliente(cliente: PedidoCliente | null | undefined): string {
    const nombre = this.obtenerNombreCliente(cliente);
    return (
      nombre
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((parte) => parte.charAt(0).toUpperCase())
        .join('') || 'CL'
    );
  }

  obtenerFechaLarga(fecha: string | null | undefined): string {
    if (!fecha) {
      return 'Sin fecha';
    }

    const date = new Date(fecha);
    if (Number.isNaN(date.getTime())) {
      return 'Sin fecha';
    }

    return new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      weekday: 'long',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  }

  obtenerMontoPagado(pedido: PedidoDelivery): number {
    const total = this.obtenerTotalCobro(pedido);
    if (pedido.monto_pagado !== undefined && pedido.monto_pagado !== null) {
      return Math.min(
        total,
        Number(pedido.monto_pagado ?? 0),
      );
    }

    const pagado = (pedido.pagos ?? [])
      .filter((pago) => pago.estado_pago !== 'PENDIENTE')
      .reduce((acc, pago) => acc + Number(pago.pago_parcial ?? 0), 0);

    return Math.min(total, Number(pagado.toFixed(2)));
  }

  obtenerSaldoPendiente(pedido: PedidoDelivery): number {
    if (pedido.estado_id === 3 || pedido.estado_id === 5) {
      return 0;
    }

    if (
      pedido.saldo_pendiente !== undefined &&
      pedido.saldo_pendiente !== null
    ) {
      return Math.max(0, Number(pedido.saldo_pendiente ?? 0));
    }

    return Math.max(
      0,
      Number(
        (this.obtenerTotalCobro(pedido) - this.obtenerMontoPagado(pedido)).toFixed(
          2,
        ),
      ),
    );
  }

  puedeEmitirComprobante(pedido: PedidoDelivery): boolean {
    return (
      !this.usuarioEsDelivery() &&
      (pedido.detalles ?? []).some((detalle) => detalle.tipo_item !== 'ENCARGO') &&
      pedido.estado_id !== 3 &&
      pedido.estado_id !== 5 &&
      this.obtenerSaldoPendiente(pedido) <= 0 &&
      !pedido.comprobante
    );
  }

  emitirComprobantePedido(pedido: PedidoDelivery): void {
    if (!this.puedeEmitirComprobante(pedido)) {
      return;
    }

    this.router.navigate(['/privado/venta'], {
      queryParams: { pedido: pedido.pedido_id },
    });
  }

  obtenerEtiquetaComprobante(pedido: PedidoDelivery): string {
    if (!pedido.comprobante) {
      return 'Emitir comprobante';
    }

    return `${pedido.comprobante.serie}-${pedido.comprobante.numero}`;
  }

  obtenerEstadoTextoCuenta(cuenta: CuentaCliente): string {
    if (
      Number(cuenta.monto_pagado ?? 0) > 0 &&
      Number(cuenta.saldo_pendiente ?? 0) > 0
    ) {
      return 'Pago recibido, queda saldo';
    }

    return Number(cuenta.saldo_pendiente ?? 0) > 0
      ? 'Pendiente de pago'
      : 'Pagado';
  }

  obtenerEstadoTextoPedido(pedido: PedidoDelivery): string {
    if (pedido.estado_id === 3 || pedido.estado_id === 5) {
      return 'No aplica';
    }

    const pagado = this.obtenerMontoPagado(pedido);
    const saldo = this.obtenerSaldoPendiente(pedido);

    if (pagado > 0 && saldo > 0) {
      return 'Pago recibido, queda saldo';
    }

    return saldo > 0 ? 'Pendiente de pago' : 'Pagado';
  }

  obtenerEstadoPagoCalculado(
    pedido: PedidoDelivery,
  ): 'COMPLETO' | 'PENDIENTE' | 'PARCIAL' | 'NO_APLICA' {
    if (pedido.estado_id === 3 || pedido.estado_id === 5) {
      return 'NO_APLICA';
    }

    if (pedido.estado_pago_calculado) {
      return pedido.estado_pago_calculado;
    }

    const saldo = this.obtenerSaldoPendiente(pedido);
    const pagado = this.obtenerMontoPagado(pedido);

    if (saldo <= 0) {
      return 'COMPLETO';
    }

    return pagado > 0 ? 'PARCIAL' : 'PENDIENTE';
  }
  obtenerFechaPago(pedido: PedidoDelivery | null): string | null {
    if (!pedido || pedido.estado_id === 3 || pedido.estado_id === 5) {
      return null;
    }
    return this.obtenerUltimoPago(pedido)?.fecha_hora ?? null;
  }

  obtenerTotalCobro(pedido: PedidoDelivery): number {
    if (pedido.estado_id === 3 || pedido.estado_id === 5) {
      return 0;
    }
    if (pedido.total_cobro !== undefined && pedido.total_cobro !== null) {
      return Number(Number(pedido.total_cobro).toFixed(2));
    }
    if (pedido.total_entregado !== undefined && pedido.total_entregado !== null) {
      return Number(Number(pedido.total_entregado).toFixed(2));
    }
    return Number(Number(pedido.total ?? 0).toFixed(2));
  }

  obtenerCantidadCobrable(pedido: PedidoDelivery, detalle: PedidoDetalleApi): number {
    return Number(pedido.estado_id === 6 ? (detalle.cantidad_entregada ?? 0) : detalle.cantidad);
  }

  obtenerSubtotalCobrable(pedido: PedidoDelivery, detalle: PedidoDetalleApi): number {
    return pedido.estado_id === 6
      ? this.obtenerCantidadCobrable(pedido, detalle) * Number(detalle.precio_unitario)
      : Number(detalle.subtotal);
  }

  obtenerTotalCobroGestion(): number {
    if (!this.pedidoSeleccionado) {
      return 0;
    }
    if (this.estadoDestino === 5) {
      return 0;
    }
    if (this.estadoDestino === 6) {
      return this.obtenerTotalEntregaParcial();
    }
    return this.obtenerTotalCobro(this.pedidoSeleccionado);
  }

  obtenerSaldoGestion(): number {
    if (!this.pedidoSeleccionado) {
      return 0;
    }
    return Math.max(
      0,
      Number((this.obtenerTotalCobroGestion() - this.obtenerMontoPagado(this.pedidoSeleccionado)).toFixed(2)),
    );
  }

  calcularVuelto(): number {
    if (!this.pedidoSeleccionado) {
      return 0;
    }

    const monto = Number(this.montoRecibido ?? 0);
    return Math.max(
      0,
      Number(
        (monto - this.obtenerSaldoGestion()).toFixed(
          2,
        ),
      ),
    );
  }

  calcularSaldoPendiente(): number {
    if (!this.pedidoSeleccionado) {
      return 0;
    }

    const recibido = Number(this.montoRecibido ?? 0);
    return Math.max(
      0,
      Number(
        (
          this.obtenerSaldoGestion() - recibido
        ).toFixed(2),
      ),
    );
  }

  private cargarProductos(search = ''): void {
    let params = new HttpParams();
    if (search.trim()) {
      params = params.set('buscar', search.trim());
    }

    this.http
      .get<
        ProductoApi[]
      >('/api/otros-productos/productos', { headers: this.obtenerHeaders(), params })
      .subscribe({
        next: (productos) => {
          this.productosDisponibles = productos;
        },
        error: () => {
          this.productosDisponibles = [];
        },
      });
  }

  private cargarClasificacionesHuevo(): void {
    this.http
      .get<ClasificacionHuevo[]>('/api/otros-productos/clasificaciones-huevo', { headers: this.obtenerHeaders() })
      .subscribe({
        next: (clasificaciones) => {
          this.clasificacionesHuevo = clasificaciones;
        },
        error: () => {
          this.clasificacionesHuevo = [];
        },
      });
  }

  nombreClasificacionHuevo(id: number | null | undefined): string | null {
    return this.clasificacionesHuevo.find((item) => item.id === Number(id))?.nombre ?? null;
  }

  actualizarPrecioClasificacionHuevo(item: DetalleFormulario): void {
    if (!this.esDetalleHuevos(item)) {
      return;
    }
    const clasificacion = this.clasificacionesHuevo.find((itemHuevo) => itemHuevo.id === Number(item.clasificacionHuevoId));
    const precio = clasificacion?.precios_presentacion?.[item.presentacionVenta ?? 'UNIDAD'] ?? clasificacion?.precio_venta;
    item.precioUnitario = precio === null || precio === undefined
      ? null
      : Number(precio);
  }

  private cargarStockDisponible(): void {
    this.http
      .get<
        Array<{ producto_id: number; cantidad: number }>
      >('/api/otros-productos/stock-disponible', { headers: this.obtenerHeaders() })
      .subscribe({
        next: (productosConStock) => {
          const stockPorProducto = new Map<number, number>();
          productosConStock.forEach((producto) => {
            stockPorProducto.set(
              Number(producto.producto_id),
              Number(producto.cantidad ?? 0),
            );
          });

          this.stockDisponiblePorProducto = stockPorProducto;
        },
        error: () => {
          this.stockDisponiblePorProducto = new Map<number, number>();
        },
      });
  }

  private mostrarAlertaStockSinDisponibilidad(nombreProducto: string): void {
    const swal = (
      window as unknown as {
        Swal?: {
          fire: (
            options: Record<string, unknown>,
          ) => Promise<{ isConfirmed: boolean }>;
        };
      }
    ).Swal;

    if (!swal) {
      this.mensajeError = `No hay stock disponible para ${nombreProducto}.`;
      return;
    }

    void swal.fire({
      icon: 'warning',
      title: 'Stock insuficiente',
      text: `El producto ${nombreProducto} no tiene stock disponible en lotes abiertos.`,
      confirmButtonText: 'Entendido',
    });
  }

  private mostrarAlertaCantidadMayorStock(
    nombreProducto: string,
    stockDisponible: number,
  ): void {
    const swal = (
      window as unknown as {
        Swal?: {
          fire: (
            options: Record<string, unknown>,
          ) => Promise<{ isConfirmed: boolean }>;
        };
      }
    ).Swal;

    const mensaje = `La cantidad supera el stock disponible de ${nombreProducto} (${stockDisponible.toFixed(2)}).`;

    if (!swal) {
      this.mensajeError = mensaje;
      return;
    }

    void swal.fire({
      icon: 'warning',
      title: 'Cantidad invalida',
      text: mensaje,
      confirmButtonText: 'Entendido',
    });
  }

  /**
   * Envia en paralelo las filas del pedido al modulo de ventas diarias manuales.
   */
  private enviarFilasAVentasDiarias(
    detallesValidos: DetalleFormulario[],
    pedidoId: number,
  ): void {
    const filas = detallesValidos
      .map((detalle) => {
        const producto = detalle.productoId
          ? this.productosDisponibles.find(
              (item) => item.id === detalle.productoId,
            )
          : this.productosDisponibles.find(
              (item) =>
                item.nombre.trim().toLowerCase() ===
                detalle.descripcion.trim().toLowerCase(),
            );

        if (!producto) {
          return null;
        }

        return {
          producto_id: producto.id,
          pedido_id: pedidoId,
          origen: 'PEDIDO_DELIVERY',
          cantidad: this.cantidadBaseDetalle(detalle),
          precio: this.esDetalleHuevos(detalle)
            ? Number(detalle.precioUnitario)
            : Number(detalle.precioUnitario),
          presentacion_venta: this.esDetalleHuevos(detalle)
            ? (detalle.presentacionVenta ?? 'UNIDAD')
            : null,
          cantidad_presentacion: this.esDetalleHuevos(detalle)
            ? Number(detalle.cantidad)
            : null,
          fecha_hora: this.formatearFechaHoraApi(this.fechaHoraCreacion),
        };
      })
      .filter(
        (
          fila,
        ): fila is {
          producto_id: number;
          pedido_id: number;
          origen: string;
          cantidad: number;
          precio: number;
          presentacion_venta: PresentacionHuevo | null;
          cantidad_presentacion: number | null;
          fecha_hora: string;
        } => fila !== null,
      );

    if (!filas.length) {
      return;
    }

    const headers = this.obtenerHeaders();
    const fecha = this.fechaHoraCreacion.slice(0, 10);

    this.http
      .get<EstadoVentaDiariaPedidoApi>('/api/otros-productos/ventas-diarias', {
        headers,
        params: new HttpParams().set('fecha', fecha),
      })
      .subscribe({
        next: (estado) => {
          const filasAbiertas = (estado.filas ?? []).filter(
            (fila) => !fila.cerrado_en,
          );
          const filasSinPedidoActual = filasAbiertas
            .filter(
              (fila) =>
                !(
                  Number(fila.pedido_id ?? 0) === pedidoId &&
                  (fila.origen ?? '') === 'PEDIDO_DELIVERY'
                ),
            )
            .map((fila) => ({
              venta_op_diaria_id: fila.venta_op_diaria_id,
              producto_id: Number(fila.producto_id),
              cantidad: Number(fila.cantidad ?? 0),
              precio: Number(fila.precio ?? 0),
              fecha_hora: fila.fecha_hora,
              pedido_id: fila.pedido_id ?? null,
              origen: fila.origen ?? null,
              presentacion_venta: fila.presentacion_venta ?? null,
              cantidad_presentacion: fila.cantidad_presentacion ?? null,
            }));

          const filasCombinadas = [...filasSinPedidoActual, ...filas];
          const idsPedidoActual = filasAbiertas
            .filter((fila) => Number(fila.pedido_id ?? 0) === pedidoId && (fila.origen ?? '') === 'PEDIDO_DELIVERY')
            .map((fila) => fila.venta_op_diaria_id);

          this.http
            .put(
              '/api/otros-productos/ventas-diarias',
              { fecha, filas: filasCombinadas, eliminar_ids: idsPedidoActual },
              { headers },
            )
            .subscribe({
              error: () => {
                this.mensajeError =
                  'Pedido guardado, pero no se pudo enviar automaticamente a Ventas diarias.';
              },
            });
        },
        error: () => {
          this.mensajeError =
            'Pedido guardado, pero no se pudo consultar Ventas diarias para sincronizarlo.';
        },
      });
  }

  private formatearFechaHoraApi(valor: string): string {
    if (!valor) {
      return new Date().toISOString().slice(0, 19).replace('T', ' ');
    }

    const base = valor.length === 16 ? `${valor}:00` : valor;
    return base.replace('T', ' ');
  }

  private consultarApi(
    endpoint: string,
    autocompletar: (data: Record<string, unknown>) => void,
  ): void {
    const url = `/api/documentos/${endpoint}`;
    this.consultaCargando = true;

    this.http
      .get<{
        data?: Record<string, unknown>;
        success?: boolean;
        message?: string;
      }>(url, { headers: this.obtenerHeaders() })
      .subscribe({
        next: (response) => {
          if (!response?.success || !response?.data) {
            this.mensajeCliente =
              response?.message || 'No se encontraron datos del documento.';
            return;
          }
          autocompletar(response.data);
          this.consultaDocumento = '';
        },
        error: () => {
          this.mensajeCliente =
            'No se pudo consultar el documento en API externa.';
        },
        complete: () => {
          this.consultaCargando = false;
        },
      });
  }

  private autocompletarDesdeDni(data: Record<string, unknown>): void {
    this.documentoClienteVerificado = 'DNI';
    this.registroManualCliente = false;
    this.formularioCliente.dni = String(
      data['numero'] ?? this.consultaDocumento,
    );
    this.formularioCliente.nombres = String(data['nombres'] ?? '');
    this.formularioCliente.apellidos =
      `${String(data['apellido_paterno'] ?? '')} ${String(data['apellido_materno'] ?? '')}`.trim();
  }

  private autocompletarDesdeRuc(data: Record<string, unknown>): void {
    this.documentoClienteVerificado = 'RUC';
    this.registroManualCliente = false;
    this.formularioCliente.ruc = String(data['ruc'] ?? this.consultaDocumento);
    this.formularioCliente.nombreEmpresa = String(
      data['nombre_o_razon_social'] ?? '',
    );
    this.formularioCliente.direccion = String(data['direccion'] ?? '');
    this.formularioCliente.nombres =
      this.formularioCliente.nombres || this.formularioCliente.nombreEmpresa;
  }

  private crearDetalleVacio(): DetalleFormulario {
    return {
      cantidad: 1,
      unidad: 'KG',
      descripcion: '',
      precioUnitario: null,
      tipoItem: 'PROPIO',
      productoId: null,
      grupoVenta: null,
      clasificacionHuevoId: null,
      clasificacionHuevoNombre: null,
      presentacionVenta: 'UNIDAD',
    };
  }

  private crearFormularioCliente(): ClienteFormulario {
    return {
      cliente_id: null,
      dni: '',
      ruc: '',
      nombres: '',
      apellidos: '',
      nombreEmpresa: '',
      celular: '',
      direccion: '',
      direccionFiscal: '',
      referencias: '',
    };
  }

  private reiniciarFormularioPedido(): void {
    this.fechaHoraCreacion = this.fechaActualIsoLocal();
    this.tipoPedidoFormulario = 'DELIVERY';
    this.detalles = [this.crearDetalleVacio()];
    this.terminoCliente = '';
    this.clienteSeleccionado = null;
    this.clientesSugeridos = [];
  }

  private recargarVistaActual(): void {
    if (this.subpaginaActiva === 'delivery') {
      this.cargarPedidos(this.usuarioEsDelivery() ? 'delivery' : 'supervision');
      this.cargarCobrosAtrasadosDelivery();
      return;
    }

    this.cargarPedidos('vendedor');
  }

  private obtenerHeaders(): HttpHeaders {
    const token = this.sesionServicio.obtenerToken();
    return token
      ? new HttpHeaders({ Authorization: `Bearer ${token}` })
      : new HttpHeaders();
  }

  private fechaActualIsoLocal(): string {
    const ahora = new Date();
    const offset = ahora.getTimezoneOffset() * 60000;
    return new Date(ahora.getTime() - offset).toISOString().slice(0, 19);
  }

  private formatearFechaHoraLimaActual(): string {
    return new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date());
  }

  private programarReinicioVistaDelivery(): void {
    if (typeof window === 'undefined') {
      return;
    }

    if (this.reinicioVistaDeliveryTimer !== null) {
      clearTimeout(this.reinicioVistaDeliveryTimer);
    }

    const ahora = new Date();
    const siguienteMedianoche = new Date(ahora);
    siguienteMedianoche.setHours(24, 0, 0, 0);
    const milisegundosRestantes = Math.max(
      1000,
      siguienteMedianoche.getTime() - ahora.getTime(),
    );

    this.reinicioVistaDeliveryTimer = window.setTimeout(() => {
      // Al iniciar un nuevo día se limpia solamente la vista. Los pedidos
      // históricos permanecen almacenados en la base de datos.
      if (this.subpaginaActiva === 'delivery') {
        this.recargarVistaActual();
      } else {
        this.aplicarFiltro();
      }
      this.programarReinicioVistaDelivery();
    }, milisegundosRestantes);
  }

  private esPedidoDelMismoDia(
    origen: PedidoDelivery,
    comparado: PedidoDelivery,
  ): boolean {
    const fechaOrigen = new Date(origen.fecha_hora_creacion);
    const fechaComparada = new Date(comparado.fecha_hora_creacion);

    if (
      Number.isNaN(fechaOrigen.getTime()) ||
      Number.isNaN(fechaComparada.getTime())
    ) {
      return false;
    }

    return this.esMismaFechaLocal(fechaOrigen, fechaComparada);
  }

  private esMismaFechaLocal(fechaA: Date, fechaB: Date): boolean {
    return (
      fechaA.getFullYear() === fechaB.getFullYear() &&
      fechaA.getMonth() === fechaB.getMonth() &&
      fechaA.getDate() === fechaB.getDate()
    );
  }

  private extraerError(error: unknown, fallback: string): string {
    const errorApi = error as {
      error?: { message?: string; errors?: Record<string, string[]> };
    };
    const errores = errorApi?.error?.errors;
    if (errores) {
      const primerError = Object.values(errores)?.[0]?.[0];
      if (primerError) {
        return primerError;
      }
    }
    return errorApi?.error?.message ?? fallback;
  }

  private cargarEvidenciaPedido(pedido: PedidoDelivery): void {
    const latitud = pedido.latitud ?? pedido.cliente?.latitud ?? null;
    const longitud = pedido.longitud ?? pedido.cliente?.longitud ?? null;
    const latitudNumero = Number(latitud ?? 0);
    const longitudNumero = Number(longitud ?? 0);

    this.latitud = latitud;
    this.longitud = longitud;
    this.fotoFrontisUrl = this.normalizarUrlFotoFrontis(
      pedido.foto_frontis_url ?? pedido.cliente?.foto_frontis_url ?? '',
    );
    this.referenciasUbicacion = pedido.cliente?.referencias ?? '';
    this.fotoFrontisArchivo = null;
    this.fotoFrontisInfo = '';
    this.evidenciaTieneCoordenadas =
      Number.isFinite(latitudNumero) &&
      Number.isFinite(longitudNumero) &&
      (latitudNumero !== 0 || longitudNumero !== 0);
    this.evidenciaTieneFoto = !!this.fotoFrontisUrl;
    this.evidenciaEdicionHabilitada = false;
  }

  private mostrarAvisoDelivery(
    mensaje: string,
    icono: 'success' | 'error' | 'warning' | 'info' = 'info',
  ): void {
    if (this.subpaginaActiva !== 'delivery' || typeof window === 'undefined') {
      return;
    }

    const swal = (
      window as typeof window & {
        Swal?: {
          fire: (opciones: Record<string, unknown>) => Promise<unknown>;
        };
      }
    ).Swal;

    if (!swal) {
      this._mensajeError = mensaje;
      return;
    }

    void swal.fire({
      toast: true,
      position: window.innerWidth <= 700 ? 'top' : 'top-end',
      icon: icono,
      title: mensaje,
      showConfirmButton: false,
      timer: icono === 'error' ? 4200 : 2800,
      timerProgressBar: true,
      width: window.innerWidth <= 700 ? 'calc(100% - 24px)' : 390,
      customClass: { popup: 'delivery-toast' },
    });
  }

  private obtenerPagoConVueltoPendiente(pedido: PedidoDelivery): PedidoPago | null {
    return (pedido.pagos ?? [])
      .filter((pago) => Number(pago.vuelto ?? 0) > 0 && !pago.vuelto_entregado_en)
      .sort((a, b) => a.pedido_pago_id - b.pedido_pago_id)[0] ?? null;
  }

  private obtenerUltimoPago(pedido: PedidoDelivery): PedidoPago | null {
    if (!pedido.pagos?.length) {
      return null;
    }

    return (
      [...pedido.pagos].sort(
        (a, b) => b.pedido_pago_id - a.pedido_pago_id,
      )[0] ?? null
    );
  }

  private normalizarNumero(numero: string): string {
    const limpio = (numero || '').replace(/\D/g, '');
    if (limpio.length === 9) {
      return limpio;
    }

    if (limpio.length === 11 && limpio.startsWith('51')) {
      return limpio.slice(2);
    }

    return '';
  }

  private obtenerNumeroWhatsappCliente(
    cliente: PedidoCliente | null | undefined,
  ): string {
    return this.normalizarNumero(cliente?.celular ?? '');
  }

  private abrirUrlWhatsapp(numero: string, mensaje: string): void {
    window.open(
      `https://wa.me/51${numero}?text=${encodeURIComponent(mensaje)}`,
      '_blank',
    );
  }

  private construirMensajeCuentaWhatsapp(cuenta: CuentaCliente): string {
    const cliente = this.obtenerNombreCliente(cuenta.cliente);
    const estado = this.obtenerEstadoTextoCuenta(cuenta);
    const pedidos = (cuenta.pedidos ?? [])
      .map((pedido) => this.construirBloquePedidoWhatsapp(pedido))
      .join('\n\n');

    return [
      `Hola, buen dia ${cliente}.`,
      '',
      'Le escribimos de POLLO FRESCO para recordarle con mucho respeto que tiene una cuenta pendiente.',
      '',
      `Estado: ${estado}`,
      `Total deuda: ${this.formatearSoles(cuenta.total_deuda)}`,
      `Pagado: ${this.formatearSoles(cuenta.monto_pagado)}`,
      `*Saldo pendiente:* ${this.formatearSoles(cuenta.saldo_pendiente)}`,
      '',
      'Detalle:',
      pedidos,
      '',
      'Si ya realizo el pago, por favor ignore este mensaje o envienos la constancia.',
      'Muchas gracias por su preferencia.',
    ].join('\n');
  }

  private construirMensajePedidoWhatsapp(
    cuenta: CuentaCliente,
    pedido: PedidoDelivery,
  ): string {
    const cliente = this.obtenerNombreCliente(cuenta.cliente);
    const estado = this.obtenerEstadoTextoPedido(pedido);

    return [
      `Hola, buen dia ${cliente}.`,
      '',
      'Le escribimos de POLLO FRESCO para recordarle el siguiente pedido pendiente:',
      '',
      `Estado: ${estado}`,
      this.construirBloquePedidoWhatsapp(pedido),
      '',
      `Pagado: ${this.formatearSoles(this.obtenerMontoPagado(pedido))}`,
      `*Saldo pendiente:* ${this.formatearSoles(this.obtenerSaldoPendiente(pedido))}`,
      '',
      'Si ya realizo el pago, por favor ignore este mensaje o envienos la constancia.',
      'Muchas gracias por su preferencia.',
    ].join('\n');
  }

  private construirBloquePedidoWhatsapp(pedido: PedidoDelivery): string {
    const detalles = (pedido.detalles ?? [])
      .filter((detalle) => this.obtenerCantidadCobrable(pedido, detalle) > 0)
      .map(
        (detalle) =>
          `- ${this.obtenerCantidadCobrable(pedido, detalle)} ${detalle.unidad} ${detalle.descripcion}: ${this.formatearSoles(this.obtenerSubtotalCobrable(pedido, detalle))}`,
      )
      .join('\n');

    return [
      `Pedido #${pedido.pedido_id} - ${this.obtenerFechaHoraCorta(pedido.fecha_hora_creacion)}`,
      detalles,
      `Total: ${this.formatearSoles(this.obtenerTotalCobro(pedido))}`,
      `Debe: ${this.formatearSoles(this.obtenerSaldoPendiente(pedido))}`,
    ]
      .filter((linea) => linea !== '')
      .join('\n');
  }

  private formatearSoles(valor: number | string | null | undefined): string {
    return `S/ ${Number(valor ?? 0).toFixed(2)}`;
  }

  usuarioEsDelivery(): boolean {
    return this.sesionServicio.usuarioEsRol('delivery');
  }

  usuarioEsVendedor(): boolean {
    return this.sesionServicio.usuarioEsRol('vendedor');
  }

  pedidoTomadoPorMi(pedido: PedidoDelivery): boolean {
    const usuarioId = this.sesionServicio.obtenerUsuario()?.id;
    return (
      !!usuarioId &&
      Number(pedido.delivery_usuario_id ?? 0) === Number(usuarioId)
    );
  }

  pedidoDisponibleParaGestion(pedido: PedidoDelivery): boolean {
    return (
      this.usuarioEsDelivery() &&
      (this.pedidoTomadoPorMi(pedido) || !pedido.delivery_usuario_id) &&
      pedido.estado_id === 1
    );
  }

  alCambiarEstadoDestino(): void {
    if (this.estadoDestino === 5) {
      this.montoRecibido = null;
    }
  }
}
