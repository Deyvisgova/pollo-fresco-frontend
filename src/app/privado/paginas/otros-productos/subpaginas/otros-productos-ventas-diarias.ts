import { PaginacionListaComponent } from '../../../../compartido/paginacion-lista/paginacion-lista';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpClientModule, HttpHeaders, HttpParams } from '@angular/common/http';
import { Component, ElementRef, HostListener, OnDestroy, OnInit, QueryList, ViewChild, ViewChildren, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime } from 'rxjs';
import { SesionServicio } from '../../../../servicios/sesion.servicio';
import { SelectBonitoDirective } from '../../../../compartido/directivas/select-bonito.directive';
import { IconoLucideComponent } from '../../../../compartido/icono-lucide/icono-lucide';
import { FechaCalendarioComponent } from '../../../../compartido/fecha-calendario/fecha-calendario';
import { ConfirmacionServicio } from '../../../../servicios/confirmacion.servicio';

type GrupoVenta = 'POLLO_GALLINA' | 'HUEVOS' | 'CONGELADO' | 'OTROS';

interface Producto {
  id: number;
  nombre: string;
  grupo_venta: GrupoVenta;
  precioVentaKg: number | null;
  stockDisponible: number;
}

interface ProductoApi {
  id: number;
  nombre: string;
  grupo_venta: GrupoVenta;
  precio_venta_kg?: number | null;
  stock_disponible?: number | string;
}

interface ClasificacionHuevo {
  id: number;
  codigo: string;
  nombre: string;
  precio_venta?: number | null;
  precios_presentacion?: Record<string, number | string | null>;
}

type PresentacionHuevo = 'UNIDAD' | 'CUARTO_JAVA' | 'MEDIO_CASILLERO' | 'CASILLERO' | 'MEDIA_JAVA' | 'JAVA';

interface VentaDiariaItem {
  clientKey: string;
  ventaId: number | null;
  fechaHora: string;
  usuarioNombre: string;
  productoId: number | null;
  productoNombre: string;
  grupoVenta: GrupoVenta | null;
  clasificacionHuevoId: number | null;
  clasificacionHuevoNombre: string | null;
  pedidoId: number | null;
  comprobanteId: number | null;
  origen: string | null;
  estado: 'ACTIVA' | 'ANULADA';
  filtroProducto: string;
  dropdownAbierto: boolean;
  cantidad: string;
  cantidadReservada: number;
  precio: string;
  presentacionVenta: PresentacionHuevo;
}

type CampoNumerico = 'cantidad' | 'precio';

interface VentaCerradaItem {
  ventaOpDiariaId: number;
  fechaHora: string;
  productoNombre: string;
  clasificacionHuevoNombre: string | null;
  cantidad: number;
  precio: number;
  total: number;
  categoria: GrupoVenta;
  origen: string;
  estado: 'ACTIVA' | 'ANULADA';
  motivoAnulacion: string | null;
}

interface CierreHistorico {
  fecha: string;
  cerrado_en: string | null;
  total_huevos: number;
  total_congelados: number;
  items: VentaCerradaItem[];
}

interface EstadoVentaApi {
  fecha: string;
  cerrado: boolean;
  filas: Array<{
    venta_op_diaria_id: number;
    producto_id: number;
    producto_nombre: string;
    grupo_venta: GrupoVenta;
    clasificacion_huevo_id?: number | null;
    clasificacion_huevo_nombre?: string | null;
    cantidad: number;
    precio: number;
    fecha_hora: string;
    usuario_nombre?: string | null;
    cerrado_en: string | null;
    pedido_id?: number | null;
    comprobante_venta_id?: number | null;
    origen?: string | null;
    estado?: 'ACTIVA' | 'ANULADA';
    motivo_anulacion?: string | null;
    presentacion_venta?: PresentacionHuevo | null;
    cantidad_presentacion?: number | null;
    factor_conversion?: number | null;
  }>;
  cierres: Array<{
    fecha: string;
    cerrado_en: string | null;
    total_huevos: number;
    total_congelados: number;
    items: Array<{
      venta_op_diaria_id: number;
      fecha_hora: string;
      producto_nombre: string;
      cantidad: number;
      precio: number;
      total: number;
      grupo_venta: GrupoVenta;
      clasificacion_huevo_id?: number | null;
      clasificacion_huevo_nombre?: string | null;
      origen?: string | null;
      estado?: 'ACTIVA' | 'ANULADA';
      motivo_anulacion?: string | null;
    }>;
  }>;
}

interface GuardadoVentaApi {
  message: string;
  filas: Array<{ client_key: string | null; venta_op_diaria_id: number }>;
}

interface DropdownPosicion {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

@Component({
  selector: 'app-privado-otros-productos-ventas-diarias',
  standalone: true,
  imports: [PaginacionListaComponent, CommonModule, FormsModule, HttpClientModule, SelectBonitoDirective, IconoLucideComponent, FechaCalendarioComponent],
  templateUrl: './otros-productos-ventas-diarias.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './otros-productos-ventas-diarias.css'
})
export class PrivadoOtrosProductosVentasDiarias implements OnInit, OnDestroy {
  @ViewChild('pagLista1') paginacionVentas?: PaginacionListaComponent;
  @ViewChild('buscadorDropdown') buscadorDropdown?: ElementRef<HTMLInputElement>;
  @ViewChildren('filaVenta') filasVenta?: QueryList<ElementRef<HTMLElement>>;
  @ViewChildren('productoTrigger') productoTriggers?: QueryList<ElementRef<HTMLElement>>;

  fechaHoy = this.obtenerFechaLocalISO();
  fechaHoraActual = this.obtenerFechaHoraLocalInput();
  usuarioActual = '-';
  cerrado = false;
  productos: Producto[] = [];
  clasificacionesHuevo: ClasificacionHuevo[] = [];
  mensajeError = '';
  guardando = false;

  ventas: VentaDiariaItem[] = [];
  cierresHistoricos: CierreHistorico[] = [];
  filtroCierresDesde = '';
  filtroCierresHasta = '';

  activeDropdownIndex: number | null = null;
  dropdownAbrirHaciaArriba = false;
  dropdownPosicion: DropdownPosicion = { top: 0, left: 0, width: 300, maxHeight: 320 };
  indiceProductoResaltado = 0;

  modalDetalleAbierto = false;
  cierreDetalle: CierreHistorico | null = null;

  get cierresHistoricosFiltrados(): CierreHistorico[] {
    return this.cierresHistoricos.filter((cierre) => {
      const fecha = cierre.fecha.slice(0, 10);
      const coincideDesde = !this.filtroCierresDesde || fecha >= this.filtroCierresDesde;
      const coincideHasta = !this.filtroCierresHasta || fecha <= this.filtroCierresHasta;
      return coincideDesde && coincideHasta;
    });
  }

  limpiarFiltrosCierres(): void {
    this.filtroCierresDesde = '';
    this.filtroCierresHasta = '';
  }

  private readonly guardado$ = new Subject<void>();
  private readonly idsEliminados = new Set<number>();
  private readonly clavesEliminadas = new Set<string>();
  private guardadoPendiente = false;
  private cierrePendiente = false;
  private productoIdsConLote = new Set<number>();
  private stockDisponiblePorProducto = new Map<number, number>();
  private filaAdvertenciaStock: number | null = null;
  private readonly panelMargin = 8;
  private readonly panelMinWidth = 360;
  private readonly panelMaxHeight = 320;
  private readonly panelMinHeight = 96;
  private readonly panelChromeHeight = 60;
  private triggerDropdownActivo: HTMLElement | null = null;
  private mensajeTimer: ReturnType<typeof setTimeout> | null = null;
  presentacionesHuevo = [
    { id: 'UNIDAD' as PresentacionHuevo, etiqueta: 'Unidad', factor: 1 },
    { id: 'MEDIO_CASILLERO' as PresentacionHuevo, etiqueta: 'Medio casillero', factor: 15 },
    { id: 'CASILLERO' as PresentacionHuevo, etiqueta: 'Casillero', factor: 30 },
    { id: 'CUARTO_JAVA' as PresentacionHuevo, etiqueta: 'Cuarto de java', factor: 90 },
    { id: 'MEDIA_JAVA' as PresentacionHuevo, etiqueta: 'Media java', factor: 180 },
    { id: 'JAVA' as PresentacionHuevo, etiqueta: 'Java', factor: 360 },
  ];

  private readonly onWindowResize = () => this.reposicionarDropdownActivo();
  private readonly onWindowScroll = () => this.reposicionarDropdownActivo();
  private relojIntervalId: ReturnType<typeof setInterval> | null = null;
  private syncIntervalId: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly http: HttpClient,
    private readonly sesionServicio: SesionServicio,
    private readonly confirmacionServicio: ConfirmacionServicio
  ) {}

  ngOnInit(): void {
    this.usuarioActual = this.obtenerNombreUsuario();
    this.cargarProductos();
    this.cargarClasificacionesHuevo();
    this.cargarEstadoFecha();
    this.iniciarRelojFechaHora();
    this.iniciarSincronizacionAutomatica();
    this.guardado$.pipe(debounceTime(500)).subscribe(() => {
      this.guardarBorrador();
    });
  }

  ngOnDestroy(): void {
    this.desregistrarListenersReubicacion();
    if (this.mensajeTimer) {
      clearTimeout(this.mensajeTimer);
      this.mensajeTimer = null;
    }
    if (this.relojIntervalId) {
      clearInterval(this.relojIntervalId);
      this.relojIntervalId = null;
    }
    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId);
      this.syncIntervalId = null;
    }
  }

  get dropdownAbierto(): boolean {
    return this.activeDropdownIndex !== null;
  }

  get filtroDropdownActivo(): string {
    if (this.activeDropdownIndex === null) {
      return '';
    }

    return this.ventas[this.activeDropdownIndex]?.filtroProducto ?? '';
  }

  get productosDropdownActivos(): Producto[] {
    if (this.activeDropdownIndex === null) {
      return [];
    }

    return this.productosFiltrados(this.activeDropdownIndex);
  }

  get totalHuevos(): number {
    return this.ventas.reduce((acc, venta) => {
      if (venta.grupoVenta !== 'HUEVOS') {
        return acc;
      }
      return acc + this.calcularTotalFila(venta);
    }, 0);
  }

  get totalCongelados(): number {
    return this.ventas.reduce((acc, venta) => {
      if (venta.grupoVenta !== 'CONGELADO') {
        return acc;
      }
      return acc + this.calcularTotalFila(venta);
    }, 0);
  }

  get puedeCerrarDia(): boolean {
    return !this.cerrado && this.ventas.some((fila) => fila.productoId && this.parseNumero(fila.cantidad) > 0);
  }

  crearFilaVacia(fechaHora: string): VentaDiariaItem {
    return {
      clientKey: this.generarClaveLocal(),
      ventaId: null,
      fechaHora,
      usuarioNombre: this.usuarioActual,
      productoId: null,
      productoNombre: '',
      grupoVenta: null,
      clasificacionHuevoId: null,
      clasificacionHuevoNombre: null,
      pedidoId: null,
      comprobanteId: null,
      origen: 'MANUAL',
      estado: 'ACTIVA',
      filtroProducto: '',
      dropdownAbierto: false,
      cantidad: '',
      cantidadReservada: 0,
      precio: '',
      presentacionVenta: 'UNIDAD'
    };
  }

  get esVendedor(): boolean {
    return this.sesionServicio.usuarioEsRol('vendedor');
  }

  private notificarError(mensaje: string): void {
    this.cerrarDropdownProducto();
    this.mensajeError = mensaje;
    if (this.mensajeTimer) clearTimeout(this.mensajeTimer);
    this.mensajeTimer = setTimeout(() => {
      if (this.mensajeError === mensaje) this.mensajeError = '';
    }, 6500);
  }

  cerrarPaginacionVentas(): void { this.cerrarDropdownProducto(); }

  agregarFila(): void {
    this.paginacionVentas?.ir(1);
    const fechaHoraFila = this.obtenerFechaHoraLocalInput();
    this.cerrarDropdownProducto();
    this.ventas = [this.crearFilaVacia(fechaHoraFila), ...this.ventas];
    setTimeout(() => this.enfocarFilaNueva(0));
  }

  async quitarFila(index: number): Promise<void> {
    const fila = this.ventas[index];
    if (!fila || this.esFilaAutomatica(fila)) {
      return;
    }
    const confirmado = await this.confirmacionServicio.confirmar({
      titulo: 'Quitar venta',
      mensaje: `¿Deseas quitar ${fila.productoNombre || 'esta fila'} de Ventas diarias?`,
      detalle: fila.ventaId ? 'La venta guardada se retirará y el stock se volverá a calcular.' : 'Se perderán los datos escritos en esta fila.',
      textoConfirmar: 'Sí, quitar',
      tipo: 'peligro',
      icono: 'trash-2'
    });
    if (!confirmado) {
      return;
    }
    this.registrarEliminacion(fila);
    this.ventas = this.ventas.filter((_, i) => i !== index);

    if (this.activeDropdownIndex !== null && (this.activeDropdownIndex === index || this.activeDropdownIndex >= this.ventas.length)) {
      this.cerrarDropdownProducto();
    }

    if (this.filaAdvertenciaStock !== null) {
      if (this.filaAdvertenciaStock === index) {
        this.filaAdvertenciaStock = null;
      } else if (this.filaAdvertenciaStock > index) {
        this.filaAdvertenciaStock -= 1;
      }
    }

    this.programarGuardado();
  }

  async limpiarFila(index: number): Promise<void> {
    const fila = this.ventas[index];
    if (!fila || this.esFilaAutomatica(fila)) {
      return;
    }
    const confirmado = await this.confirmacionServicio.confirmar({
      titulo: 'Limpiar fila',
      mensaje: `¿Deseas limpiar los datos de ${fila.productoNombre || 'esta fila'}?`,
      detalle: 'Se borrarán el producto, la cantidad y el precio ingresados.',
      textoConfirmar: 'Sí, limpiar',
      tipo: 'advertencia',
      icono: 'rotate-ccw'
    });
    if (!confirmado) {
      return;
    }
    this.registrarEliminacion(fila);
    const fechaHoraActualFila = this.ventas[index]?.fechaHora || this.obtenerFechaHoraLocalInput();
    this.ventas[index] = this.crearFilaVacia(fechaHoraActualFila);
    this.ventas = [...this.ventas];

    if (this.activeDropdownIndex === index) {
      this.indiceProductoResaltado = 0;
    }

    if (this.filaAdvertenciaStock === index) {
      this.filaAdvertenciaStock = null;
    }

    this.programarGuardado();
  }



  stockRestanteFila(index: number): number | null {
    const fila = this.ventas[index];
    if (!fila?.productoId) {
      return null;
    }

    if (!this.stockDisponiblePorProducto.has(fila.productoId)) {
      return null;
    }

    const stockDisponible = this.stockDisponibleFormulario(fila.productoId);
    const totalEnFormulario = this.ventas.reduce((acc, item) => {
      if (item.productoId !== fila.productoId || this.esFilaAutomatica(item)) {
        return acc;
      }
      return acc + this.cantidadBaseFila(item);
    }, 0);

    return stockDisponible - totalEnFormulario;
  }

  mostrarAdvertenciaStock(index: number): boolean {
    const restante = this.stockRestanteFila(index);
    return this.filaAdvertenciaStock === index && restante !== null && restante <= 5;
  }

  formatearFechaDMY(valor: string | null | undefined): string {
    if (!valor) {
      return '-';
    }

    const limpio = valor.includes('T') ? valor.split('T')[0] : valor.split(' ')[0];
    const [anio, mes, dia] = limpio.split('-');
    if (!anio || !mes || !dia) {
      return valor;
    }

    return `${dia}/${mes}/${anio}`;
  }

  formatearFechaHoraDMY(valor: string | null | undefined): string {
    if (!valor) {
      return '-';
    }

    const normalizado = valor.replace(' ', 'T');
    const [fecha, horaCompleta = '00:00:00'] = normalizado.split('T');
    const [anio, mes, dia] = fecha.split('-');
    if (!anio || !mes || !dia) {
      return valor;
    }

    return `${dia}/${mes}/${anio} ${horaCompleta.slice(0, 5)}`;
  }


  formatearHora(valor: string | null | undefined): string {
    if (!valor) {
      return '-';
    }

    const normalizado = valor.replace(' ', 'T');
    const [, horaCompleta = '00:00:00'] = normalizado.split('T');
    return horaCompleta.slice(0, 5);
  }

  tituloCierre(cierre: CierreHistorico): string {
    if (!cierre.cerrado_en) {
      return this.formatearFechaDMY(cierre.fecha);
    }

    const normalizado = cierre.cerrado_en.replace(' ', 'T');
    const [fecha] = normalizado.split('T');
    const horaCierre = this.formatearHora(cierre.cerrado_en);
    return `${this.formatearFechaDMY(fecha)} (${horaCierre})`;
  }



  private mostrarAlertaStockAgotado(nombreProducto: string): void {
    const swal = (window as unknown as { Swal?: { fire: (options: Record<string, unknown>) => Promise<{ isConfirmed: boolean }> } }).Swal;
    if (!swal) {
      this.notificarError(`Sin stock disponible para ${nombreProducto}.`);
      return;
    }

    swal.fire({
      title: 'Stock agotado',
      text: `El producto "${nombreProducto}" no tiene stock disponible.`,
      icon: 'warning',
      confirmButtonText: 'Entendido',
      customClass: {
        container: 'swal-zindex-superior'
      },
      zIndex: 6000
    });
  }

  private mostrarAlertaCantidadExcedida(stockDisponible: number): void {
    const swal = (window as unknown as { Swal?: { fire: (options: Record<string, unknown>) => Promise<{ isConfirmed: boolean }> } }).Swal;
    if (!swal) {
      this.notificarError(`La cantidad supera el stock disponible (${stockDisponible.toFixed(2)}).`);
      return;
    }

    swal.fire({
      title: 'Cantidad no permitida',
      text: `No puedes exceder el stock disponible (${stockDisponible.toFixed(2)}).`,
      icon: 'warning',
      confirmButtonText: 'Entendido',
      customClass: {
        container: 'swal-zindex-superior'
      },
      zIndex: 6000
    });
  }

  private stockDisponibleFormulario(productoId: number): number {
    const disponibleReal = this.stockDisponiblePorProducto.get(productoId) ?? 0;
    const yaReservadoPorFilasEditables = this.ventas.reduce((total, fila) => {
      if (fila.productoId !== productoId || this.esFilaAutomatica(fila)) {
        return total;
      }
      return total + fila.cantidadReservada;
    }, 0);
    return disponibleReal + yaReservadoPorFilasEditables;
  }
  private actualizarAdvertenciaStock(index: number): void {
    const fila = this.ventas[index];
    if (!fila?.productoId) {
      if (this.filaAdvertenciaStock === index) {
        this.filaAdvertenciaStock = null;
      }
      return;
    }

    const restante = this.stockRestanteFila(index);
    if (restante === null || restante > 5) {
      if (this.filaAdvertenciaStock === index) {
        this.filaAdvertenciaStock = null;
      }
      return;
    }

    // El aviso debe permanecer en la fila que el usuario esta editando,
    // no desplazarse a otra fila del mismo producto.
    this.filaAdvertenciaStock = index;
  }

  actualizarCampoNumerico(index: number, campo: CampoNumerico, valor: string): void {
    const fila = this.ventas[index];
    if (!fila) {
      return;
    }

    fila[campo] = valor ?? '';
    if (campo === 'cantidad') {
      const stockDisponible = fila.productoId ? this.stockDisponibleFormulario(fila.productoId) : null;
      const totalProducto = fila.productoId
        ? this.ventas.reduce((acc, item) => item.productoId === fila.productoId && !this.esFilaAutomatica(item) ? acc + this.cantidadBaseFila(item) : acc, 0)
        : 0;

      if (stockDisponible !== null && totalProducto > stockDisponible) {
        fila.cantidad = '0';
        this.mostrarAlertaCantidadExcedida(stockDisponible);
      }
      this.actualizarAdvertenciaStock(index);
    }
    this.programarGuardado();
  }

  normalizarCampoNumerico(index: number, campo: CampoNumerico): void {
    const fila = this.ventas[index];
    if (!fila) {
      return;
    }

    fila[campo] = this.normalizarEntradaDecimal(fila[campo]);
    this.programarGuardado();
  }

  calcularTotalFila(venta: VentaDiariaItem): number {
    if (venta.grupoVenta === 'HUEVOS') {
      return this.parseNumero(venta.precio);
    }
    const cantidad = this.parseNumero(venta.cantidad);
    const precio = this.parseNumero(venta.precio);
    return cantidad * precio;
  }

  esFilaHuevos(venta: VentaDiariaItem): boolean {
    return venta.grupoVenta === 'HUEVOS';
  }

  esFilaAutomatica(venta: VentaDiariaItem): boolean {
    return !!venta.origen && venta.origen !== 'MANUAL';
  }

  etiquetaOrigen(origen: string | null): string {
    return ({ PEDIDO_DELIVERY: 'Pedido', BOLETA: 'Boleta', FACTURA: 'Factura', MANUAL: 'Manual' } as Record<string, string>)[origen ?? 'MANUAL'] ?? 'Automática';
  }

  factorPresentacion(presentacion: PresentacionHuevo): number {
    return this.presentacionesHuevo.find((item) => item.id === presentacion)?.factor ?? 1;
  }

  cantidadBaseFila(venta: VentaDiariaItem): number {
    const cantidad = this.parseNumero(venta.cantidad);
    return venta.grupoVenta === 'HUEVOS'
      ? cantidad * this.factorPresentacion(venta.presentacionVenta)
      : cantidad;
  }

  async cerrarDia(confirmadoPreviamente = false): Promise<void> {
    if (this.esVendedor) {
      return;
    }

    if (this.cerrado) {
      this.notificarError('El dia ya esta cerrado. Debes reabrir el dia para editar.');
      return;
    }

    if (!this.puedeCerrarDia) {
      this.notificarError('Agrega al menos una venta válida antes de cerrar el día.');
      return;
    }

    if (!confirmadoPreviamente) {
      const confirmado = await this.confirmacionServicio.confirmar({
        titulo: 'Cerrar ventas del día',
        mensaje: `¿Deseas cerrar las ventas del ${this.fechaHoy}?`,
        detalle: 'El día quedará bloqueado para edición hasta que un administrador lo vuelva a abrir.',
        textoConfirmar: 'Sí, cerrar día',
        tipo: 'advertencia',
        icono: 'circle-alert'
      });
      if (!confirmado) {
        return;
      }
    }

    if (this.guardando || this.guardadoPendiente) {
      this.cierrePendiente = true;
      if (!this.guardando) {
        this.guardarBorrador();
      }
      return;
    }

    const headers = this.obtenerHeaders();
    this.http.post('/api/otros-productos/ventas-diarias/cerrar', { fecha: this.fechaHoy }, { headers }).subscribe({
      next: () => {
        this.fechaHoraActual = this.obtenerFechaHoraLocalInput();
        this.fechaHoy = this.fechaHoraActual.slice(0, 10);
        this.ventas = [];
        this.cerrarDropdownProducto();
        this.cargarEstadoFecha();
      },
      error: (error) => {
        this.mensajeError = error?.error?.message || 'No se pudo cerrar el dia.';
      }
    });
  }

  async reabrirDia(fecha: string): Promise<void> {
    if (this.esVendedor) {
      return;
    }

    const confirmado = await this.confirmacionServicio.confirmar({
      titulo: 'Reabrir ventas del día',
      mensaje: `¿Deseas reabrir las ventas del ${fecha}?`,
      detalle: 'Los registros de esa fecha volverán a quedar disponibles para edición.',
      textoConfirmar: 'Sí, reabrir',
      tipo: 'advertencia',
      icono: 'rotate-ccw'
    });
    if (!confirmado) {
      return;
    }

    const headers = this.obtenerHeaders();
    this.http.post('/api/otros-productos/ventas-diarias/reabrir', { fecha }, { headers }).subscribe({
      next: () => {
        this.fechaHoy = fecha;
        this.fechaHoraActual = this.combinarFechaConHoraActual(fecha);
        this.cargarEstadoFecha();
      },
      error: (error) => {
        this.mensajeError = error?.error?.message || 'No se pudo reabrir el dia.';
      }
    });
  }

  abrirDetalle(cierre: CierreHistorico): void {
    if (this.esVendedor) {
      return;
    }

    this.cierreDetalle = cierre;
    this.modalDetalleAbierto = true;
  }

  cerrarModalDetalle(): void {
    this.modalDetalleAbierto = false;
    this.cierreDetalle = null;
  }

  dropdownAbiertoEnFila(index: number): boolean {
    return this.activeDropdownIndex === index;
  }

  toggleDropdownProducto(index: number, event: MouseEvent): void {
    const trigger = event.currentTarget as HTMLElement | null;
    if (!trigger) {
      return;
    }

    if (this.activeDropdownIndex === index) {
      this.cerrarDropdownProducto();
      return;
    }

    const fila = this.ventas[index];
    if (fila) {
      fila.filtroProducto = '';
    }

    this.abrirDropdownProducto(index, trigger);
  }

  onTriggerProductoKeydown(index: number, event: KeyboardEvent): void {
    if (!['ArrowDown', 'Enter', ' '].includes(event.key)) {
      return;
    }

    event.preventDefault();
    const trigger = event.currentTarget as HTMLElement | null;
    if (!trigger) {
      return;
    }

    const fila = this.ventas[index];
    if (fila) {
      fila.filtroProducto = '';
    }

    this.abrirDropdownProducto(index, trigger);
  }

  onBuscadorProductoKeydown(event: KeyboardEvent): void {
    if (!this.dropdownAbierto) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.moverIndiceResaltado(1);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.moverIndiceResaltado(-1);
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const producto = this.productosDropdownActivos[this.indiceProductoResaltado];
      if (producto) {
        this.seleccionarProductoDesdeDropdown(producto);
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      this.cerrarDropdownProducto();
    }
  }

  actualizarFiltroProductoActivo(valor: string): void {
    if (this.activeDropdownIndex === null) {
      return;
    }

    const fila = this.ventas[this.activeDropdownIndex];
    if (!fila) {
      return;
    }

    fila.filtroProducto = valor;
    this.indiceProductoResaltado = 0;
    this.reposicionarDropdownActivo();
  }

  seleccionarProductoDesdeDropdown(producto: Producto): void {
    if (this.activeDropdownIndex === null) {
      return;
    }

    this.seleccionarProducto(this.activeDropdownIndex, producto);
  }

  seleccionarProducto(index: number, producto: Producto): void {
    const fila = this.ventas[index];
    if (!fila) {
      return;
    }

    if (!this.tieneLoteRegistrado(producto.id)) {
      this.notificarError(`El producto "${producto.nombre}" no tiene lote registrado. Registra un lote antes de vender.`);
      return;
    }

    const stockDisponible = this.stockDisponiblePorProducto.get(producto.id) ?? 0;
    if (stockDisponible <= 0) {
      this.cerrarDropdownProducto();
      this.mostrarAlertaStockAgotado(producto.nombre);
      return;
    }

    fila.productoId = producto.id;
    fila.productoNombre = producto.nombre;
    fila.grupoVenta = producto.grupo_venta;
    if (producto.grupo_venta === 'CONGELADO') {
      fila.precio = producto.precioVentaKg === null ? '' : String(producto.precioVentaKg);
    } else {
      fila.precio = '';
    }
    fila.clasificacionHuevoId = null;
    fila.clasificacionHuevoNombre = null;
    fila.presentacionVenta = producto.grupo_venta === 'HUEVOS' ? 'UNIDAD' : 'UNIDAD';
    fila.filtroProducto = '';
    fila.dropdownAbierto = false;
    this.actualizarAdvertenciaStock(index);
    this.cerrarDropdownProducto();
    this.programarGuardado();
  }

  productosFiltrados(index: number): Producto[] {
    const fila = this.ventas[index];
    if (!fila) {
      return this.productos;
    }

    const valor = fila.filtroProducto.trim().toLowerCase();
    if (!valor) {
      return this.productos;
    }

    return this.productos.filter((producto) => producto.nombre.toLowerCase().includes(valor));
  }

  @HostListener('document:click', ['$event'])
  cerrarDropdownExterno(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (target.closest('.selector-producto') || target.closest('.selector-producto__overlay')) {
      return;
    }

    this.cerrarDropdownProducto();
  }

  private abrirDropdownProducto(index: number, trigger: HTMLElement): void {
    this.activeDropdownIndex = index;
    this.triggerDropdownActivo = trigger;
    const productos = this.productosFiltrados(index);
    const productoSeleccionado = this.ventas[index]?.productoId ?? null;
    const indiceSeleccionado = productos.findIndex((producto) => producto.id === productoSeleccionado);
    this.indiceProductoResaltado = indiceSeleccionado >= 0 ? indiceSeleccionado : 0;

    this.reposicionarDropdownActivo();
    this.registrarListenersReubicacion();

    setTimeout(() => {
      this.buscadorDropdown?.nativeElement.focus();
      this.buscadorDropdown?.nativeElement.select();
    });
  }

  private cerrarDropdownProducto(): void {
    this.activeDropdownIndex = null;
    this.triggerDropdownActivo = null;
    this.indiceProductoResaltado = 0;
    this.desregistrarListenersReubicacion();
  }

  private moverIndiceResaltado(delta: number): void {
    const total = this.productosDropdownActivos.length;
    if (total === 0) {
      this.indiceProductoResaltado = 0;
      return;
    }

    const siguiente = (this.indiceProductoResaltado + delta + total) % total;
    this.indiceProductoResaltado = siguiente;
  }

  private reposicionarDropdownActivo(): void {
    if (!this.dropdownAbierto || !this.triggerDropdownActivo) {
      return;
    }

    if (!this.triggerDropdownActivo.isConnected) {
      this.cerrarDropdownProducto();
      return;
    }

    const rect = this.triggerDropdownActivo.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const espacioAbajo = viewportHeight - rect.bottom - this.panelMargin;
    const espacioArriba = rect.top - this.panelMargin;

    const abrirHaciaArriba = espacioAbajo < 220 && espacioArriba > espacioAbajo;
    const espacioDireccion = abrirHaciaArriba ? espacioArriba : espacioAbajo;
    const maxHeightDisponible = Math.max(
      this.panelMinHeight,
      Math.min(this.panelMaxHeight, espacioDireccion - this.panelChromeHeight)
    );

    const width = Math.min(
      Math.max(rect.width, this.panelMinWidth),
      viewportWidth - this.panelMargin * 2
    );
    const left = Math.min(Math.max(this.panelMargin, rect.left), viewportWidth - width - this.panelMargin);
    const panelHeight = maxHeightDisponible + this.panelChromeHeight;
    const top = abrirHaciaArriba
      ? Math.max(this.panelMargin, rect.top - panelHeight - this.panelMargin)
      : Math.min(viewportHeight - panelHeight - this.panelMargin, rect.bottom + this.panelMargin);

    this.dropdownAbrirHaciaArriba = abrirHaciaArriba;
    this.dropdownPosicion = {
      top,
      left,
      width,
      maxHeight: maxHeightDisponible
    };
  }

  private registrarListenersReubicacion(): void {
    window.addEventListener('resize', this.onWindowResize);
    window.addEventListener('scroll', this.onWindowScroll, true);
  }

  private desregistrarListenersReubicacion(): void {
    window.removeEventListener('resize', this.onWindowResize);
    window.removeEventListener('scroll', this.onWindowScroll, true);
  }

  private cargarProductos(): void {
    const headers = this.obtenerHeaders();
    this.http.get<ProductoApi[]>('/api/otros-productos/productos', { headers }).subscribe({
      next: (productos) => {
        this.productos = productos
          .filter((producto) => producto.grupo_venta === 'HUEVOS' || producto.grupo_venta === 'CONGELADO')
          .map((producto) => ({
          id: producto.id,
          nombre: producto.nombre,
          grupo_venta: producto.grupo_venta,
          precioVentaKg: producto.precio_venta_kg === null || producto.precio_venta_kg === undefined
            ? null
            : Number(producto.precio_venta_kg),
          stockDisponible: Number(producto.stock_disponible ?? 0)
        }));
        this.actualizarStockDesdeProductos();
      },
      error: () => {
        this.mensajeError = 'No pudimos cargar los productos para ventas diarias.';
      }
    });
  }

  private cargarClasificacionesHuevo(): void {
    const headers = this.obtenerHeaders();
    this.http.get<ClasificacionHuevo[]>('/api/otros-productos/clasificaciones-huevo', { headers }).subscribe({
      next: (clasificaciones) => {
        this.clasificacionesHuevo = clasificaciones;
      },
      error: () => {
        this.clasificacionesHuevo = [];
      }
    });
  }

  nombreClasificacionHuevo(id: number | null | undefined): string | null {
    return this.clasificacionesHuevo.find((item) => item.id === Number(id))?.nombre ?? null;
  }

  actualizarPrecioClasificacionHuevo(index: number): void {
    const fila = this.ventas[index];
    if (!fila || fila.grupoVenta !== 'HUEVOS') {
      return;
    }
    const clasificacion = this.clasificacionesHuevo.find((item) => item.id === Number(fila.clasificacionHuevoId));
    const precio = clasificacion?.precios_presentacion?.[fila.presentacionVenta] ?? clasificacion?.precio_venta;
    fila.precio = precio === null || precio === undefined
      ? ''
      : String(precio);
  }

  private actualizarStockDesdeProductos(): void {
    this.productoIdsConLote = new Set(this.productos.filter((producto) => producto.stockDisponible > 0).map((producto) => producto.id));
    this.stockDisponiblePorProducto = this.productos.reduce((mapa, producto) => {
      mapa.set(producto.id, producto.stockDisponible);
      return mapa;
    }, new Map<number, number>());
  }

  private cargarEstadoFecha(): void {
    const headers = this.obtenerHeaders();
    const params = new HttpParams().set('fecha', this.fechaHoy);

    this.http.get<EstadoVentaApi>('/api/otros-productos/ventas-diarias', { headers, params }).subscribe({
      next: (estado) => {
        const filasIncompletasLocales = this.ventas.filter((fila) => !fila.productoId || this.parseNumero(fila.cantidad) <= 0);
        const filasAbiertas = (estado.filas ?? []).filter((item) => !item.cerrado_en);
        const filas = filasAbiertas.map((item) => ({
          clientKey: `db-${item.venta_op_diaria_id}`,
          ventaId: item.venta_op_diaria_id,
          fechaHora: this.formatearFechaHoraInput(item.fecha_hora),
          usuarioNombre: item.usuario_nombre?.trim() || this.usuarioActual,
          productoId: item.producto_id,
          productoNombre: item.producto_nombre,
          grupoVenta: item.grupo_venta,
          clasificacionHuevoId: item.clasificacion_huevo_id ?? null,
          clasificacionHuevoNombre: item.clasificacion_huevo_nombre ?? null,
          pedidoId: item.pedido_id ?? null,
          comprobanteId: item.comprobante_venta_id ?? null,
          origen: item.origen ?? null,
          estado: item.estado ?? 'ACTIVA',
          presentacionVenta: item.presentacion_venta ?? 'UNIDAD',
          filtroProducto: item.producto_nombre,
          dropdownAbierto: false,
          cantidad: String(item.grupo_venta === 'HUEVOS' ? (item.cantidad_presentacion ?? item.cantidad ?? '') : (item.cantidad ?? '')),
          cantidadReservada: (!item.origen || item.origen === 'MANUAL') ? Number(item.cantidad ?? 0) : 0,
          precio: String(item.precio ?? '')
        }));

        if (filas.length > 0) {
          this.fechaHoraActual = filas[0].fechaHora || this.fechaHoraActual;
        }

        const filasCombinadas = [
          ...filasIncompletasLocales.filter((fila) => !fila.ventaId),
          ...filas
        ];
        if (this.obtenerFirmaVentas(this.ventas) !== this.obtenerFirmaVentas(filasCombinadas)) {
          this.ventas = filasCombinadas;
        }
        this.cerrado = filasAbiertas.length === 0 && (estado.filas ?? []).some((item) => !!item.cerrado_en);
        this.cierresHistoricos = (estado.cierres ?? []).map((cierre) => ({
          fecha: cierre.fecha,
          cerrado_en: cierre.cerrado_en,
          total_huevos: Number(cierre.total_huevos ?? 0),
          total_congelados: Number(cierre.total_congelados ?? 0),
          items: (cierre.items ?? []).map((item) => ({
            ventaOpDiariaId: item.venta_op_diaria_id,
            fechaHora: item.fecha_hora,
            productoNombre: item.producto_nombre,
            clasificacionHuevoNombre: item.clasificacion_huevo_nombre ?? null,
            cantidad: Number(item.cantidad ?? 0),
            precio: Number(item.precio ?? 0),
            total: Number(item.total ?? 0),
            categoria: item.grupo_venta ?? 'OTROS',
            origen: item.origen ?? 'MANUAL',
            estado: item.estado ?? 'ACTIVA',
            motivoAnulacion: item.motivo_anulacion ?? null
          }))
        }));

        this.filaAdvertenciaStock = null;
        this.ventas.forEach((_, index) => this.actualizarAdvertenciaStock(index));
      },
      error: (error) => {
        this.notificarError(error?.error?.message || 'No se pudo cargar Ventas diarias. Revisa la conexión e intenta nuevamente.');
      }
    });
  }

  private guardarBorrador(): void {
    if (this.cerrado || this.guardando) {
      return;
    }

    this.guardadoPendiente = false;

    const filasSinLote = this.ventas.filter((fila) => fila.productoId && !this.tieneLoteRegistrado(fila.productoId));
    if (filasSinLote.length > 0) {
      this.notificarError('Hay productos sin lote registrado. No se guardo el registro de ventas diarias.');
      return;
    }

    const filasValidas = this.ventas
      .filter((fila) => !this.esFilaAutomatica(fila) && fila.productoId && this.parseNumero(fila.cantidad) > 0 && this.parseNumero(fila.precio) >= 0)
      .map((fila) => ({
        venta_op_diaria_id: fila.ventaId,
        client_key: fila.clientKey,
        producto_id: fila.productoId,
        clasificacion_huevo_id: fila.grupoVenta === 'HUEVOS' ? fila.clasificacionHuevoId : null,
        cantidad: this.cantidadBaseFila(fila),
        precio: this.parseNumero(fila.precio),
        presentacion_venta: fila.grupoVenta === 'HUEVOS' ? fila.presentacionVenta : null,
        cantidad_presentacion: fila.grupoVenta === 'HUEVOS' ? this.parseNumero(fila.cantidad) : null,
        fecha_hora: this.formatearFechaHoraApi(fila.fechaHora),
        pedido_id: null,
        origen: 'MANUAL'
      }));

    const idsEliminarEnviados = Array.from(this.idsEliminados);
    if (filasValidas.length === 0 && idsEliminarEnviados.length === 0) {
      if (this.cierrePendiente) {
        this.cierrePendiente = false;
        this.notificarError('Agrega al menos una venta válida antes de cerrar el día.');
      }
      return;
    }

    this.guardando = true;
    const headers = this.obtenerHeaders();
    this.http.put<GuardadoVentaApi>('/api/otros-productos/ventas-diarias', {
      fecha: this.fechaHoy,
      filas: filasValidas,
      eliminar_ids: idsEliminarEnviados
    }, { headers }).subscribe({
      next: (respuesta) => {
        const idsPorClave = new Map((respuesta.filas ?? []).filter((fila) => fila.client_key).map((fila) => [fila.client_key as string, fila.venta_op_diaria_id]));
        this.ventas = this.ventas.map((fila) => ({
          ...fila,
          ventaId: fila.ventaId ?? idsPorClave.get(fila.clientKey) ?? null,
          cantidadReservada: this.esFilaAutomatica(fila) ? 0 : this.cantidadBaseFila(fila)
        }));
        for (const clave of this.clavesEliminadas) {
          const id = idsPorClave.get(clave);
          if (id) {
            this.idsEliminados.add(id);
            this.clavesEliminadas.delete(clave);
            this.guardadoPendiente = true;
          }
        }
        idsEliminarEnviados.forEach((id) => this.idsEliminados.delete(id));
        this.guardando = false;
        this.cargarProductos();
        if (this.guardadoPendiente) {
          setTimeout(() => this.guardarBorrador());
          return;
        }
        if (this.cierrePendiente) {
          this.cierrePendiente = false;
          void this.cerrarDia(true);
        }
      },
      error: (error) => {
        this.guardando = false;
        this.cierrePendiente = false;
        this.notificarError(error?.error?.message || 'No se pudo guardar el borrador. Tus cambios siguen en pantalla.');
      }
    });
  }

  private programarGuardado(): void {
    this.guardadoPendiente = true;
    this.guardado$.next();
  }


  private iniciarSincronizacionAutomatica(): void {
    this.syncIntervalId = setInterval(() => {
      this.cargarProductos();
      if (!this.dropdownAbierto && !this.guardando && !this.guardadoPendiente && !this.usuarioEstaEditandoFila()) {
        this.cargarEstadoFecha();
      }
    }, 60000);
  }

  private obtenerFirmaVentas(filas: VentaDiariaItem[]): string {
    return JSON.stringify(filas.map((fila) => [
      fila.ventaId,
      fila.clientKey,
      fila.fechaHora,
      fila.usuarioNombre,
      fila.productoId,
      fila.productoNombre,
      fila.grupoVenta,
      fila.pedidoId,
      fila.comprobanteId,
      fila.origen,
      fila.estado,
      fila.presentacionVenta,
      fila.cantidad,
      fila.precio
    ]));
  }

  private usuarioEstaEditandoFila(): boolean {
    const elementoActivo = document.activeElement as HTMLElement | null;
    return !!elementoActivo?.closest('.seccion__tabla--ventas');
  }

  private enfocarFilaNueva(index: number): void {
    const fila = this.filasVenta?.get(index)?.nativeElement;
    fila?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

    const trigger = this.productoTriggers?.get(index)?.nativeElement;
    if (trigger && !this.cerrado) {
      this.abrirDropdownProducto(index, trigger);
    }
  }

  private iniciarRelojFechaHora(): void {
    const tick = () => {
      const ahora = this.obtenerFechaHoraLocalInput();
      const fechaAnterior = this.fechaHoy;
      this.fechaHoraActual = ahora;
      this.fechaHoy = ahora.slice(0, 10);

      if (fechaAnterior && fechaAnterior !== this.fechaHoy) {
        this.cerrado = false;
        this.ventas = [];
        this.cargarEstadoFecha();
      }
    };

    tick();
    this.relojIntervalId = setInterval(() => {
      tick();
    }, 60000);
  }

  private parseNumero(valor: string | number | null | undefined): number {
    if (typeof valor === 'number') {
      return Number.isFinite(valor) ? valor : 0;
    }

    if (!valor) {
      return 0;
    }

    const normalizado = String(valor).replace(',', '.');
    const numero = Number(normalizado);
    return Number.isFinite(numero) ? numero : 0;
  }

  private normalizarEntradaDecimal(valor: string | null | undefined): string {
    if (valor == null) {
      return '';
    }

    const soloCaracteresValidos = valor.replace(/[^\d.,]/g, '');
    const conPuntoDecimal = soloCaracteresValidos.replace(',', '.');
    const [parteEntera = '', ...restoDecimales] = conPuntoDecimal.split('.');
    const parteDecimal = restoDecimales.join('');

    if (restoDecimales.length === 0) {
      return parteEntera;
    }

    return `${parteEntera}.${parteDecimal}`;
  }

  private tieneLoteRegistrado(productoId: number): boolean {
    return this.productoIdsConLote.has(productoId);
  }

  private registrarEliminacion(fila: VentaDiariaItem): void {
    if (fila.ventaId) {
      this.idsEliminados.add(fila.ventaId);
      return;
    }
    if (this.guardando) {
      this.clavesEliminadas.add(fila.clientKey);
    }
  }

  private generarClaveLocal(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `venta-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  private obtenerNombreUsuario(): string {
    const usuario = this.sesionServicio.obtenerUsuario();
    return usuario?.name?.trim() || usuario?.usuario?.trim() || usuario?.email?.trim() || 'Usuario';
  }

  private obtenerHeaders(): HttpHeaders {
    const token = this.sesionServicio.obtenerToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  private obtenerFechaLocalISO(): string {
    const ahora = new Date();
    const offset = ahora.getTimezoneOffset() * 60000;
    return new Date(ahora.getTime() - offset).toISOString().slice(0, 10);
  }

  private obtenerFechaHoraLocalInput(): string {
    const ahora = new Date();
    const offset = ahora.getTimezoneOffset() * 60000;
    const local = new Date(ahora.getTime() - offset).toISOString();
    return local.slice(0, 16);
  }

  private combinarFechaConHoraActual(fecha: string): string {
    const hora = this.obtenerFechaHoraLocalInput().slice(11, 16);
    return `${fecha}T${hora}`;
  }

  puedeReabrirDia(cierre: CierreHistorico): boolean {
    return !this.esVendedor && cierre.fecha === this.fechaHoy;
  }

  private formatearFechaHoraInput(valor: string | null | undefined): string {
    if (!valor) {
      return this.obtenerFechaHoraLocalInput();
    }

    const normalizado = valor.replace(' ', 'T');
    return normalizado.slice(0, 16);
  }

  private formatearFechaHoraApi(valor: string): string {
    if (!valor) {
      return `${this.obtenerFechaHoraLocalInput().replace('T', ' ')}:00`;
    }
    return `${valor.replace('T', ' ')}:00`;
  }
}
