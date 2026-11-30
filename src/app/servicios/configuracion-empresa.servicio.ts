import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, finalize, map, tap } from 'rxjs';
import { SesionServicio } from './sesion.servicio';

export interface ConfiguracionEmpresa {
  nombreEmpresa: string;
  logoUrl: string;
}

interface RespuestaSubidaLogo {
  logo_url: string;
}

interface RespuestaConfiguracionEmpresa {
  nombre_empresa: string;
  logo_url: string | null;
}

const CONFIGURACION_POR_DEFECTO: ConfiguracionEmpresa = {
  nombreEmpresa: 'EL POLLO FRESCO',
  logoUrl: ''
};

@Injectable({ providedIn: 'root' })
export class ConfiguracionEmpresaServicio {
  private readonly apiBase = '/api';
  private readonly claveCache = 'configuracion_empresa';
  readonly configuracion = signal<ConfiguracionEmpresa>(this.cargarCache());
  readonly cargada = signal(false);

  constructor(
    private readonly http: HttpClient,
    private readonly sesionServicio: SesionServicio
  ) {
    this.sincronizarConServidor()
      .pipe(finalize(() => this.cargada.set(true)))
      .subscribe({ error: () => undefined });
  }

  guardarConfiguracion(configuracion: ConfiguracionEmpresa): void {
    const configuracionLimpia: ConfiguracionEmpresa = {
      nombreEmpresa: configuracion.nombreEmpresa.trim() || CONFIGURACION_POR_DEFECTO.nombreEmpresa,
      logoUrl: configuracion.logoUrl.trim()
    };

    this.configuracion.set(configuracionLimpia);
    localStorage.setItem(this.claveCache, JSON.stringify(configuracionLimpia));
  }

  guardarConfiguracionServidor(configuracion: ConfiguracionEmpresa): Observable<ConfiguracionEmpresa> {
    const nombreEmpresa = configuracion.nombreEmpresa.trim() || CONFIGURACION_POR_DEFECTO.nombreEmpresa;

    return this.http
      .put<RespuestaConfiguracionEmpresa>(`${this.apiBase}/configuracion/empresa`, {
        nombre_empresa: nombreEmpresa
      }, {
        headers: this.obtenerHeadersAutenticados()
      })
      .pipe(
        map((respuesta) => this.mapearRespuesta(respuesta)),
        tap((configuracionActualizada) => this.guardarConfiguracion(configuracionActualizada))
      );
  }

  sincronizarConServidor(): Observable<ConfiguracionEmpresa> {
    return this.http
      .get<RespuestaConfiguracionEmpresa>(`${this.apiBase}/configuracion/empresa`, {
        headers: this.obtenerHeadersAutenticados()
      })
      .pipe(
        map((respuesta) => this.mapearRespuesta(respuesta)),
        tap((configuracionActualizada) => this.guardarConfiguracion(configuracionActualizada))
      );
  }

  subirLogo(archivo: File): Observable<string> {
    const formData = new FormData();
    formData.append('logo', archivo);

    return this.http
      .post<RespuestaSubidaLogo>(`${this.apiBase}/configuracion/logo`, formData, {
        headers: this.obtenerHeadersAutenticados()
      })
      .pipe(
        map((respuesta) => respuesta.logo_url),
        tap((logoUrl) => {
          const actual = this.configuracion();
          this.guardarConfiguracion({ ...actual, logoUrl });
        })
      );
  }

  eliminarLogo(): Observable<void> {
    const logoUrl = this.configuracion().logoUrl;

    return this.http
      .request<void>('DELETE', `${this.apiBase}/configuracion/logo`, {
        headers: this.obtenerHeadersAutenticados(),
        body: { logo_url: logoUrl }
      })
      .pipe(
        tap(() => {
          const actual = this.configuracion();
          this.guardarConfiguracion({ ...actual, logoUrl: '' });
        })
      );
  }

  private obtenerHeadersAutenticados(): HttpHeaders {
    const token = this.sesionServicio.obtenerToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  private mapearRespuesta(respuesta: RespuestaConfiguracionEmpresa): ConfiguracionEmpresa {
    return {
      nombreEmpresa: respuesta.nombre_empresa?.trim() || CONFIGURACION_POR_DEFECTO.nombreEmpresa,
      logoUrl: respuesta.logo_url?.trim() || ''
    };
  }

  private cargarCache(): ConfiguracionEmpresa {
    try {
      const guardada = localStorage.getItem(this.claveCache);
      if (!guardada) {
        return CONFIGURACION_POR_DEFECTO;
      }
      const datos = JSON.parse(guardada) as Partial<ConfiguracionEmpresa>;
      return {
        nombreEmpresa: datos.nombreEmpresa?.trim() || CONFIGURACION_POR_DEFECTO.nombreEmpresa,
        logoUrl: datos.logoUrl?.trim() || ''
      };
    } catch {
      return CONFIGURACION_POR_DEFECTO;
    }
  }
}
