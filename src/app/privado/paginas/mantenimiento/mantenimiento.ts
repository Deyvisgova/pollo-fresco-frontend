import { PaginacionListaComponent } from '../../../compartido/paginacion-lista/paginacion-lista';
import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';

import { HttpClient, HttpClientModule, HttpHeaders } from '@angular/common/http';
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { SesionServicio } from '../../../servicios/sesion.servicio';

interface RespaldoBaseDatos {
  archivo: string;
  tipo: string;
  tamano_bytes: number;
  creado_en: string;
  checksum: string;
}

interface AuditoriaMantenimiento {
  mantenimiento_auditoria_id: number;
  usuario?: string;
  accion: string;
  archivo?: string;
  estado: string;
  detalle?: string;
  creado_en: string;
}

interface RespuestaMantenimiento {
  respaldos: RespaldoBaseDatos[];
  auditoria: AuditoriaMantenimiento[];
  programacion: Record<string, string>;
  google_drive: EstadoGoogleDrive;
}

interface EstadoGoogleDrive {
  disponible: boolean;
  configurado: boolean;
  conectado: boolean;
  carpeta_id: string;
  carpeta_nombre: string;
  ultima_sincronizacion: string | null;
  ultimo_archivo: string | null;
  ultimo_error: string | null;
  mensaje: string;
}

type AccionCritica = 'restaurar' | 'fabrica';
type VistaMantenimiento = 'resumen' | 'respaldos' | 'drive' | 'actividad' | 'avanzado';

@Component({
  selector: 'app-privado-mantenimiento',
  standalone: true,
  imports: [PaginacionListaComponent, IconoLucideComponent, FormsModule, HttpClientModule],
  templateUrl: './mantenimiento.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './mantenimiento.css'
})
export class PrivadoMantenimiento implements OnInit {
  vistaActiva: VistaMantenimiento = 'resumen';
  respaldos: RespaldoBaseDatos[] = [];
  auditoria: AuditoriaMantenimiento[] = [];
  programacion: Record<string, string> = {};
  googleDrive: EstadoGoogleDrive = {
    disponible: false,
    configurado: false,
    conectado: false,
    carpeta_id: '',
    carpeta_nombre: 'Respaldos Pollo Fresco',
    ultima_sincronizacion: null,
    ultimo_archivo: null,
    ultimo_error: null,
    mensaje: 'Pendiente de configuracion.'
  };
  cargando = true;
  creando = false;
  conectandoDrive = false;
  probandoDrive = false;
  descargando = '';
  mensaje = '';
  error = '';

  modalAbierto = false;
  accionCritica: AccionCritica = 'restaurar';
  respaldoSeleccionado: RespaldoBaseDatos | null = null;
  password = '';
  confirmacion = '';
  procesando = false;

  constructor(
    private readonly http: HttpClient,
    private readonly sesion: SesionServicio,
    private readonly router: Router,
    private readonly route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    if (!this.sesion.usuarioEsRol('admin')) {
      void this.router.navigate(['/privado/inicio']);
      return;
    }
    const resultadoDrive = this.route.snapshot.queryParamMap.get('google_drive');
    if (resultadoDrive === 'conectado') this.mensaje = 'Google Drive se conecto correctamente.';
    if (resultadoDrive === 'error') this.error = 'No se pudo autorizar Google Drive. Intenta nuevamente.';
    this.cargar();
  }

  conectarGoogleDrive(): void {
    this.conectandoDrive = true;
    this.limpiarMensajes();
    this.http.get<{ url: string }>('/api/mantenimiento/google-drive/autorizar', { headers: this.headers() }).subscribe({
      next: ({ url }) => window.location.assign(url),
      error: (error) => {
        this.conectandoDrive = false;
        this.error = error?.error?.message ?? 'No se pudo iniciar la conexion con Google Drive.';
      }
    });
  }

  probarGoogleDrive(): void {
    this.probandoDrive = true;
    this.limpiarMensajes();
    this.http.post<{ message: string }>('/api/mantenimiento/google-drive/probar', {}, { headers: this.headers() }).subscribe({
      next: ({ message }) => {
        this.probandoDrive = false;
        this.mensaje = message;
        this.cargar();
      },
      error: (error) => {
        this.probandoDrive = false;
        this.error = error?.error?.message ?? 'No se pudo verificar Google Drive.';
      }
    });
  }

  cargar(): void {
    this.cargando = true;
    this.error = '';
    this.http.get<RespuestaMantenimiento>('/api/mantenimiento', { headers: this.headers() }).subscribe({
      next: (respuesta) => {
        this.respaldos = respuesta.respaldos;
        this.auditoria = respuesta.auditoria;
        this.programacion = respuesta.programacion;
        this.googleDrive = respuesta.google_drive ?? this.googleDrive;
        this.cargando = false;
      },
      error: (error) => {
        this.error = error?.error?.message ?? 'No se pudo cargar el mantenimiento.';
        this.cargando = false;
      }
    });
  }

  crearRespaldo(): void {
    this.creando = true;
    this.limpiarMensajes();
    this.http.post<{ message: string }>('/api/mantenimiento/respaldos', {}, { headers: this.headers() }).subscribe({
      next: (respuesta) => {
        this.creando = false;
        this.mensaje = respuesta.message;
        this.vistaActiva = 'respaldos';
        this.cargar();
      },
      error: (error) => {
        this.creando = false;
        this.error = error?.error?.message ?? 'No se pudo crear el respaldo.';
      }
    });
  }

  descargar(respaldo: RespaldoBaseDatos): void {
    this.descargando = respaldo.archivo;
    this.limpiarMensajes();
    this.http.get(`/api/mantenimiento/respaldos/${encodeURIComponent(respaldo.archivo)}/descargar`, {
      headers: this.headers(),
      responseType: 'blob'
    }).subscribe({
      next: (archivo) => {
        const enlace = document.createElement('a');
        enlace.href = URL.createObjectURL(archivo);
        enlace.download = respaldo.archivo;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
        this.descargando = '';
        this.mensaje = 'Respaldo descargado de forma segura.';
      },
      error: () => {
        this.descargando = '';
        this.error = 'No se pudo descargar el respaldo.';
      }
    });
  }

  abrirRestauracion(respaldo: RespaldoBaseDatos): void {
    this.accionCritica = 'restaurar';
    this.respaldoSeleccionado = respaldo;
    this.abrirModal();
  }

  abrirRestablecimiento(): void {
    this.accionCritica = 'fabrica';
    this.respaldoSeleccionado = null;
    this.abrirModal();
  }

  cerrarModal(): void {
    if (this.procesando) {
      return;
    }
    this.modalAbierto = false;
    this.password = '';
    this.confirmacion = '';
  }

  ejecutarAccionCritica(): void {
    const palabra = this.palabraConfirmacion;
    if (!this.password || this.confirmacion.trim().toUpperCase() !== palabra) {
      this.error = `Escribe ${palabra} y tu contrasena para continuar.`;
      return;
    }

    const url = this.accionCritica === 'restaurar' && this.respaldoSeleccionado
      ? `/api/mantenimiento/respaldos/${encodeURIComponent(this.respaldoSeleccionado.archivo)}/restaurar`
      : '/api/mantenimiento/restablecer-fabrica';

    this.procesando = true;
    this.limpiarMensajes();
    this.http.post<{ message: string; cerrar_sesion?: boolean }>(url, {
      password: this.password,
      confirmacion: palabra
    }, { headers: this.headers() }).subscribe({
      next: (respuesta) => {
        this.procesando = false;
        this.modalAbierto = false;
        this.mensaje = respuesta.message;
        this.password = '';
        this.confirmacion = '';
        if (respuesta.cerrar_sesion) {
          setTimeout(() => {
            this.sesion.limpiarSesion();
            void this.router.navigate(['/ingresar']);
          }, 1800);
          return;
        }
        this.cargar();
      },
      error: (error) => {
        this.procesando = false;
        this.error = error?.error?.message ?? 'No se pudo completar la operacion.';
      }
    });
  }

  get palabraConfirmacion(): string {
    return this.accionCritica === 'restaurar' ? 'RESTAURAR' : 'RESTABLECER';
  }

  get tituloModal(): string {
    return this.accionCritica === 'restaurar' ? 'Restaurar base de datos' : 'Restablecer sistema de fábrica';
  }

  formatearTamano(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  formatearFecha(fecha: string): string {
    return new Intl.DateTimeFormat('es-PE', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'America/Lima'
    }).format(new Date(fecha));
  }

  etiquetaTipo(tipo: string): string {
    const etiquetas: Record<string, string> = {
      manual: 'Manual',
      diario: 'Diario',
      semanal: 'Semanal',
      mensual: 'Mensual',
      'pre-restauracion': 'Antes de restaurar',
      'pre-fabrica': 'Antes del restablecimiento de fábrica'
    };
    return etiquetas[tipo] ?? tipo;
  }

  etiquetaAccion(accion: string): string {
    return accion.replaceAll('_', ' ');
  }

  cambiarVista(vista: VistaMantenimiento): void {
    this.vistaActiva = vista;
    this.limpiarMensajes();
  }

  get ultimoRespaldo(): RespaldoBaseDatos | null {
    return this.respaldos[0] ?? null;
  }

  get respaldosVerificados(): number {
    return this.respaldos.filter((respaldo) => Boolean(respaldo.checksum)).length;
  }

  private abrirModal(): void {
    this.limpiarMensajes();
    this.password = '';
    this.confirmacion = '';
    this.modalAbierto = true;
  }

  private limpiarMensajes(): void {
    this.mensaje = '';
    this.error = '';
  }

  private headers(): HttpHeaders {
    const token = this.sesion.obtenerToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
