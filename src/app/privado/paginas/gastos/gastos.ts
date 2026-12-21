import { PaginacionListaComponent } from '../../../compartido/paginacion-lista/paginacion-lista';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpClientModule, HttpHeaders, HttpParams } from '@angular/common/http';
import { Component, OnInit, OnDestroy, ViewChild, ElementRef, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmacionServicio } from '../../../servicios/confirmacion.servicio';
import { SesionServicio } from '../../../servicios/sesion.servicio';
import { SelectBonitoDirective } from '../../../compartido/directivas/select-bonito.directive';
import { FechaCalendarioComponent } from '../../../compartido/fecha-calendario/fecha-calendario';
import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';

type FondoCodigo = 'GENERAL' | 'HUEVOS' | 'CONGELADO' | 'POLLO_GALLINA' | 'CONGELADOS_HUEVOS';
type VistaGastos = 'resumen' | 'gasto' | 'venta' | 'categorias' | 'trazabilidad' | 'cierre';

interface FondoResumen {
  codigo: FondoCodigo;
  nombre: string;
  ventas: number;
  costos: number;
  ganancia: number;
  compras: number;
  cobros: number;
  pagado: number;
  bruta: number;
  dia: number;
  mes: number;
  anio: number;
  acumulada: number;
  gastos: number;
  saldo_periodo: number;
  saldo_disponible: number;
}

interface CategoriaGasto {
  categoria_id: number;
  nombre: string;
}

interface MovimientoGasto {
  id: number;
  fecha: string;
  fondo: FondoCodigo;
  tipo: 'GASTO' | 'COMPRA';
  titulo: string;
  categoria: string;
  monto: number;
  nota: string | null;
  estado: 'ACTIVO' | 'ANULADO';
  motivo_anulacion: string | null;
}

interface AuditoriaGasto {
  auditoria_id: number;
  accion: string;
  entidad: string;
  entidad_id: number | null;
  fondo: FondoCodigo | null;
  descripcion: string;
  creado_en: string;
  usuario: string;
}

interface Cuadre {
  fecha: string;
  version: number;
  total: number | null;
  mostrador: number;
  historial: { accion: string; importe: number; acumulado: number; fecha_hora: string; usuario: string; nota: string }[];
  nota: string;
  conocido: number;
  ventas: number;
  costos: number;
  gastos: number;
  reserva: number;
  cerrado: boolean;
}

interface Dia {
  fecha: string;
  cuadrado: boolean;
  diferencia: number;
  fondos: Record<FondoCodigo, Pick<FondoResumen, 'ventas' | 'cobros' | 'costos' | 'gastos' | 'ganancia' | 'pagado'>>;
}

interface CierreMensual {
  cierre_id: number;
  neta: number | null;
  reserva: number | null;
  periodo: string;
  fecha_desde: string;
  fecha_hasta: string;
  pollo_saldo: number;
  otros_saldo: number;
  observacion: string | null;
  cerrado_en: string;
}

interface ResumenGastosApi {
  fecha_desde: string;
  fecha_hasta: string;
  fondos: Record<FondoCodigo, FondoResumen>;
  movimientos: MovimientoGasto[];
  auditoria: AuditoriaGasto[];
  cierres_mensuales: CierreMensual[];
  categorias: CategoriaGasto[];
  diario: Dia[];
  reserva: number;
  corte: string;
}

@Component({
  selector: 'app-privado-gastos',
  standalone: true,
  imports: [PaginacionListaComponent, CommonModule, FormsModule, HttpClientModule, SelectBonitoDirective, FechaCalendarioComponent, IconoLucideComponent],
  templateUrl: './gastos.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./gastos.css', './gastos-paneles.css']
})
export class PrivadoGastos implements OnInit, OnDestroy {
  fondos: FondoResumen[] = [];
  movimientos: MovimientoGasto[] = [];
  categorias: CategoriaGasto[] = [];
  auditoria: AuditoriaGasto[] = [];
  cierresMensuales: CierreMensual[] = [];
  fondoActivo: FondoCodigo = 'GENERAL';
  vistaActiva: VistaGastos = 'resumen';

  fechaDesde = this.inicioMesActual();
  fechaHasta = this.finMesActual();
  cargando = false;
  guardandoGasto = false;
  guardandoVenta = false;
  cerrandoMes = false;
  anulandoMovimiento = false;
  mensajeError = '';
  mensajeOk = '';

  gastoForm = {
    fondo: null as FondoCodigo | null,
    categoriaId: null as number | null,
    categoriaNombre: '',
    fecha: this.fechaHoy(),
    descripcion: '',
    monto: null as number | null,
    nota: ''
  };

  fechaCuadre = this.fechaHoy();
  cuadre: Cuadre | null = null;
  nuevoMostrador: number | null = null;
  modoCorreccion = false;
  corregirMostrador: number | null = null;
  diario: Dia[] = [];
  reserva = 0;
  corte = '';
  desdeAplicado = '';
  hastaAplicado = '';
  verDias = true;
  private consulta = 0;
  private solicitudDia = 0;
  private relojCuadre?: ReturnType<typeof setInterval>;

  nuevaCategoria = '';
  cierreForm = {
    periodo: this.periodoActual(),
    observacion: ''
  };

  constructor(
    private readonly http: HttpClient,
    private readonly confirmacionServicio: ConfirmacionServicio,
    private readonly sesionServicio: SesionServicio
  ) {}

  ngOnInit(): void {
    this.relojCuadre = setInterval(() => this.refrescarCobrosCuadre(), 15000);
    this.cargarResumen();
  }

  cargarResumen(): void {
    const consulta = ++this.consulta;
    this.cargando = true;
    this.mensajeError = '';

    const params = new HttpParams()
      .set('fecha_desde', this.fechaDesde)
      .set('fecha_hasta', this.fechaHasta);

    this.http.get<ResumenGastosApi>('/api/gastos/resumen', { headers: this.obtenerHeaders(), params }).subscribe({
      next: (respuesta) => {
        if (consulta !== this.consulta) return;
        this.fondos = Object.values(respuesta.fondos ?? {});
        this.movimientos = respuesta.movimientos ?? [];
        this.auditoria = respuesta.auditoria ?? [];
        this.cierresMensuales = respuesta.cierres_mensuales ?? [];
        this.categorias = respuesta.categorias ?? [];
        this.diario = respuesta.diario;
        this.reserva = respuesta.reserva;
        this.corte = respuesta.corte;
        this.desdeAplicado = respuesta.fecha_desde;
        this.hastaAplicado = respuesta.fecha_hasta;
        if (!this.fondoActual()) this.fondoActivo = 'GENERAL';
        this.cargando = false;
      },
      error: (error) => {
        this.mensajeError = error?.error?.message || 'No se pudo cargar gastos.';
        this.cargando = false;
      }
    });
  }

  seleccionarFondo(fondo: FondoCodigo): void {
    this.fondoActivo = fondo;

  }

  cambiarVista(vista: VistaGastos): void {
    this.vistaActiva = vista;
    if (vista === 'venta') this.cargarDia(this.fechaCuadre);
    if (vista === 'gasto') this.gastoForm.fondo = null;
    this.mensajeError = '';
    this.mensajeOk = '';
  }

  guardarGasto(): void {
    if (!this.gastoForm.fondo) { this.mensajeError = "Selecciona de dónde sale el dinero."; return; }
    this.mensajeError = '';
    this.mensajeOk = '';

    if (!this.gastoForm.descripcion.trim()) {
      this.mensajeError = 'Escribe el nombre del gasto.';
      return;
    }

    if (!this.gastoForm.monto || Number(this.gastoForm.monto) <= 0) {
      this.mensajeError = 'Ingresa un monto valido.';
      return;
    }

    if (this.gastoForm.categoriaId === -1 && !this.gastoForm.categoriaNombre.trim()) {
      this.mensajeError = 'Escribe el nombre de la nueva categoría.';
      return;
    }

    this.guardandoGasto = true;
    this.http.post(
      '/api/gastos',
      {
        fondo: this.gastoForm.fondo,
        categoria_id: Number(this.gastoForm.categoriaId) > 0 ? this.gastoForm.categoriaId : null,
        categoria_nombre: this.gastoForm.categoriaId === -1 ? this.gastoForm.categoriaNombre.trim() : null,
        fecha: this.gastoForm.fecha,
        descripcion: this.gastoForm.descripcion.trim(),
        monto: Number(this.gastoForm.monto),
        nota: this.gastoForm.nota.trim() || null
      },
      { headers: this.obtenerHeaders() }
    ).subscribe({
      next: () => {
        this.guardandoGasto = false;
        this.mensajeOk = 'Gasto registrado correctamente.';
        this.fondoActivo = this.gastoForm.fondo ?? "GENERAL";
        this.vistaActiva = "resumen";
        this.verDias = false;
        this.limpiarGasto();
        this.cargarResumen();
      },
      error: (error) => {
        this.guardandoGasto = false;
        this.mensajeError = error?.error?.message || 'No se pudo registrar el gasto.';
      }
    });
  }

  ngOnDestroy(): void {
    if (this.relojCuadre) clearInterval(this.relojCuadre);
    ++this.solicitudDia;
  }

  private refrescarCobrosCuadre(): void {
    if (this.vistaActiva !== 'venta' || !this.cuadre || this.guardandoVenta || this.modoCorreccion) return;
    const fecha = this.fechaCuadre;
    const solicitud = this.solicitudDia;
    this.http.get<Cuadre>('/api/gastos/cuadre', { headers: this.obtenerHeaders(), params: { fecha } }).subscribe({
      next: dia => {
        if (solicitud === this.solicitudDia && this.vistaActiva === 'venta' && this.cuadre && !this.guardandoVenta && dia.version >= this.cuadre.version) {
          this.cuadre = { ...dia, nota: this.cuadre.nota };
        }
      },
      error: () => {}
    });
  }

  cargarDia(fecha: string): void {
    const solicitud = ++this.solicitudDia;
    this.fechaCuadre = fecha;
    this.nuevoMostrador = null;
    this.modoCorreccion = false;
    this.corregirMostrador = null;
    this.cuadre = null;
    this.mensajeError = '';
    if (!fecha) return;
    this.http.get<Cuadre>('/api/gastos/cuadre', { headers: this.obtenerHeaders(), params: { fecha } }).subscribe({
      next: dia => {
        if (solicitud === this.solicitudDia) this.cuadre = { ...dia, nota: '' };
      },
      error: () => {
        if (solicitud === this.solicitudDia) this.mensajeError = 'No se pudo cargar el cuadre.';
      }
    });
  }

  mostrador(dia: Cuadre): number {
    return Math.round((dia.mostrador + Number(this.nuevoMostrador || 0)) * 100) / 100;
  }

  @ViewChild('historialDialog') private historialDialog?: ElementRef<HTMLDialogElement>;

  nombreCorto(nombre: string): string {
    const partes = nombre.trim().split(" ").filter(Boolean);
    const capitalizar = (texto: string) => texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1).toLocaleLowerCase('es');
    return partes.length > 1 ? capitalizar(partes[0]) + ' ' + partes[1].charAt(0).toLocaleUpperCase('es') + '.' : capitalizar(partes[0] ?? '');
  }

  abrirHistorial(): void {
    this.historialDialog?.nativeElement.showModal();
  }

  iniciarCorreccion(dia: Cuadre): void {
    this.modoCorreccion = !this.modoCorreccion;
    this.corregirMostrador = this.modoCorreccion ? dia.mostrador : null;
    this.nuevoMostrador = null;
    dia.nota = '';
  }

  guardarCuadre(dia: Cuadre): void {
    if (this.guardandoVenta || dia.cerrado) return;
    if (this.modoCorreccion ? this.corregirMostrador === null || this.corregirMostrador < 0 || !dia.nota.trim() : !this.nuevoMostrador || this.nuevoMostrador <= 0) return;
    this.guardandoVenta = true;
    this.http.put<{message:string}>('/api/gastos/cuadre', { fecha: dia.fecha, version: dia.version, conocido: dia.conocido, ...(this.modoCorreccion ? { total: Math.round((Number(this.corregirMostrador) + dia.conocido) * 100) / 100 } : { incremento: Number(this.nuevoMostrador) }), nota: dia.nota }, { headers: this.obtenerHeaders() }).subscribe({
      next: respuesta => {
        this.guardandoVenta = false;
        this.mensajeOk = respuesta.message;
        this.cargarDia(dia.fecha);
        this.cargarResumen();
      },
      error: error => {
        this.guardandoVenta = false;
        this.mensajeError = error?.error?.message || 'No se pudo guardar el cuadre.';
      }
    });
  }

  guardarCategoria(): void {
    const nombre = this.nuevaCategoria.trim();
    if (!nombre) {
      return;
    }

    this.http.post('/api/gastos/categorias', { nombre }, { headers: this.obtenerHeaders() }).subscribe({
      next: () => {
        this.nuevaCategoria = '';
        this.cargarResumen();
      },
      error: (error) => {
        this.mensajeError = error?.error?.message || 'No se pudo guardar la categoria.';
      }
    });
  }

  async cerrarMes(): Promise<void> {
    const confirmar = await this.confirmacionServicio.confirmar({
      titulo: 'Cerrar mes',
      mensaje: `Deseas cerrar el mes ${this.cierreForm.periodo}?`,
      detalle: 'Revisa ventas y gastos antes de confirmar el cierre.',
      textoConfirmar: 'Cerrar mes',
      tipo: 'advertencia'
    });
    if (!confirmar) {
      return;
    }

    this.cerrandoMes = true;
    this.mensajeError = '';
    this.mensajeOk = '';

    this.http.post(
      '/api/gastos/cierre-mensual',
      {
        periodo: this.cierreForm.periodo,
        observacion: this.cierreForm.observacion.trim() || null
      },
      { headers: this.obtenerHeaders() }
    ).subscribe({
      next: (respuesta: any) => {
        this.cerrandoMes = false;
        this.mensajeOk = respuesta?.message || 'Mes cerrado correctamente.';
        this.cierreForm.observacion = '';
        this.cargarResumen();
      },
      error: (error) => {
        this.cerrandoMes = false;
        this.mensajeError = error?.error?.message || 'No se pudo cerrar el mes.';
      }
    });
  }

  async abrirAnulacion(movimiento: MovimientoGasto): Promise<void> {
    if (movimiento.tipo === 'COMPRA') {
      this.mensajeError = 'Las compras se corrigen desde su modulo de origen.';
      return;
    }

    const motivo = await this.confirmacionServicio.solicitarTexto({
      titulo: 'Anular gasto',
      mensaje: `¿Deseas anular “${movimiento.titulo}” por S/ ${Number(movimiento.monto).toFixed(2)}?`,
      detalle: 'El registro se conservará para trazabilidad, pero dejará de afectar los saldos.',
      textoConfirmar: 'Confirmar anulación',
      tipo: 'peligro',
      icono: 'circle-x',
      campoTexto: {
        etiqueta: 'Motivo de la anulación',
        placeholder: 'Explica por qué se anula este movimiento',
        requerido: true,
        maxLength: 300
      }
    });
    if (!motivo) {
      return;
    }

    const etiqueta = 'gasto';

    const url = `/api/gastos/${movimiento.id}/anular`;

    this.anulandoMovimiento = true;
    this.http.patch(url, { motivo }, { headers: this.obtenerHeaders() }).subscribe({
      next: () => {
        this.anulandoMovimiento = false;
        this.mensajeOk = 'Gasto anulado correctamente.';
        this.cargarResumen();
      },
      error: (error) => {
        this.anulandoMovimiento = false;
        this.mensajeError = error?.error?.message || `No se pudo anular el ${etiqueta}.`;
      }
    });
  }

  fondoActual(): FondoResumen | null {
    return this.fondos.find((fondo) => fondo.codigo === this.fondoActivo) ?? null;
  }

  movimientosDelFondo(): MovimientoGasto[] {
    return this.movimientos.filter((movimiento) => movimiento.tipo === 'GASTO');
  }

  auditoriaDelFondo(): AuditoriaGasto[] {
    return this.auditoria.filter((item) => this.fondoActivo === 'GENERAL' || !item.fondo || item.fondo === this.fondoActivo);
  }

  nombreFondo(codigo: FondoCodigo | null): string {
    return this.fondos.find(f => f.codigo === codigo)?.nombre ?? 'Sin seleccionar';
  }

  signoMovimiento(movimiento: MovimientoGasto): string {
    return '-';
  }

  iconoMovimiento(movimiento: MovimientoGasto): string {
    if (movimiento.tipo === 'COMPRA') return 'shopping-basket';
    return 'receipt-text';
  }

  etiquetaMovimiento(movimiento: MovimientoGasto): string {
    if (movimiento.tipo === 'COMPRA') return 'Compra';
    return 'Gasto';
  }

  claseMovimiento(movimiento: MovimientoGasto): string {
    return `movimiento--${movimiento.tipo.toLowerCase()}`;
  }

  puedeAnularMovimiento(movimiento: MovimientoGasto): boolean {
    return movimiento.estado !== 'ANULADO' && movimiento.tipo !== 'COMPRA';
  }

  aplicarMesActual(): void {
    this.fechaDesde = this.inicioMesActual();
    this.fechaHasta = this.finMesActual();
    this.cierreForm.periodo = this.periodoActual();
    this.cargarResumen();
  }

  private limpiarGasto(): void {
    this.gastoForm = {
      fondo: null,
      categoriaId: null,
      categoriaNombre: '',
      fecha: this.fechaHoy(),
      descripcion: '',
      monto: null,
      nota: ''
    };
  }

  private obtenerHeaders(): HttpHeaders {
    const token = this.sesionServicio.obtenerToken();
    let headers = new HttpHeaders({ Accept: 'application/json' });

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }

  private fechaHoy(): string {
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    const valor = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((parte) => parte.type === tipo)?.value ?? '';
    return `${valor('year')}-${valor('month')}-${valor('day')}`;
  }

  private inicioMesActual(): string {
    const hoy = this.fechaHoy();
    return `${hoy.slice(0, 8)}01`;
  }

  private finMesActual(): string {
    const hoy = this.fechaHoy();
    const [anio, mes] = hoy.split('-').map(Number);
    const fin = new Date(anio, mes, 0, 12);
    return `${anio}-${String(mes).padStart(2, '0')}-${String(fin.getDate()).padStart(2, '0')}`;
  }

  private periodoActual(): string {
    return this.fechaHoy().slice(0, 7);
  }
}
