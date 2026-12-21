import { PaginacionListaComponent } from '../../../../compartido/paginacion-lista/paginacion-lista';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpClientModule, HttpHeaders } from '@angular/common/http';
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ConfirmacionServicio } from '../../../../servicios/confirmacion.servicio';
import { SesionServicio } from '../../../../servicios/sesion.servicio';
import { IconoLucideComponent } from '../../../../compartido/icono-lucide/icono-lucide';
import { SoloDigitosDirective } from '../../../../compartido/directivas/solo-digitos.directive';

interface ProveedorApi {
  proveedor_id: number;
  dni: string | null;
  ruc: string | null;
  nombres: string;
  apellidos: string | null;
  nombre_empresa: string | null;
  direccion: string | null;
  direccion_fiscal: string | null;
  telefono: string | null;
  creado_en: string;
  actualizado_en: string;
  activo: boolean;
}

interface ProveedorFormulario {
  proveedor_id: number | null;
  dni: string;
  ruc: string;
  nombres: string;
  apellidos: string;
  nombreEmpresa: string;
  direccion: string;
  direccionFiscal: string;
  telefono: string;
}

@Component({
  selector: 'app-privado-proveedores-crud',
  standalone: true,
  imports: [PaginacionListaComponent, CommonModule, FormsModule, HttpClientModule, IconoLucideComponent, SoloDigitosDirective],
  templateUrl: './proveedores-crud.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './proveedores-crud.css'
})
export class PrivadoProveedoresCrud implements OnInit {
  private temporizadorBusqueda: ReturnType<typeof setTimeout> | null = null;

  consultaDocumento = '';
  consultaResultado: Record<string, unknown> | null = null;
  consultaError = '';
  consultaCargando = false;
  documentoVerificado: 'DNI' | 'RUC' | null = null;
  registroManualDocumento = false;
  cargando = false;
  guardando = false;
  mostrarModalRegistro = false;
  proveedorSeleccionado: ProveedorApi | null = null;
  erroresFormulario: Partial<Record<keyof ProveedorFormulario, string>> = {};
  filtro = '';

  proveedores: ProveedorApi[] = [];

  formulario: ProveedorFormulario = {
    proveedor_id: null,
    dni: '',
    ruc: '',
    nombres: '',
    apellidos: '',
    nombreEmpresa: '',
    direccion: '',
    direccionFiscal: '',
    telefono: ''
  };

  constructor(
    private readonly http: HttpClient,
    private readonly router: Router,
    private readonly confirmacionServicio: ConfirmacionServicio,
    private readonly sesionServicio: SesionServicio
  ) {}

  ngOnInit(): void {
    if (this.esVendedor) {
      void this.router.navigate(['/privado/proveedores/registros']);
      return;
    }

    this.cargarProveedores();
  }

  get esVendedor(): boolean {
    return this.sesionServicio.usuarioEsRol('vendedor');
  }

  get proveedoresEmpresa(): number {
    return this.proveedores.filter((proveedor) => Boolean(proveedor.ruc?.trim())).length;
  }

  get proveedoresPersona(): number {
    return this.proveedores.filter((proveedor) => !proveedor.ruc?.trim()).length;
  }

  nombreProveedor(proveedor: ProveedorApi): string {
    return proveedor.nombre_empresa?.trim()
      || `${proveedor.nombres ?? ''} ${proveedor.apellidos ?? ''}`.trim()
      || 'Proveedor sin nombre';
  }

  descripcionProveedor(proveedor: ProveedorApi): string {
    const persona = `${proveedor.nombres ?? ''} ${proveedor.apellidos ?? ''}`.trim();
    return proveedor.ruc?.trim() ? (persona ? `Contacto: ${persona}` : 'Empresa') : 'Persona natural';
  }

  inicialesProveedor(proveedor: ProveedorApi): string {
    return this.nombreProveedor(proveedor).split(/\s+/).slice(0, 2).map((parte) => parte.charAt(0)).join('').toUpperCase();
  }

  abrirModalRegistro(): void {
    if (this.esVendedor) {
      return;
    }

    this.limpiarFormulario();
    this.mostrarModalRegistro = true;
  }

  cerrarModalRegistro(): void {
    this.mostrarModalRegistro = false;
    this.consultaCargando = false;
    this.guardando = false;
    this.consultaError = '';
  }

  onFiltroChange(): void {
    if (this.temporizadorBusqueda) {
      clearTimeout(this.temporizadorBusqueda);
    }

    this.temporizadorBusqueda = setTimeout(() => {
      this.cargarProveedores(this.filtro);
    }, 250);
  }

  consultarDocumentoApi(): void {
    this.consultaError = '';
    this.consultaResultado = null;

    const documento = this.consultaDocumento.trim();

    if (!documento) {
      this.consultaError = 'Ingresa el DNI o RUC para consultar.';
      return;
    }

    if (!/^\d+$/.test(documento)) {
      this.consultaError = 'El documento solo debe contener digitos.';
      return;
    }

    if (documento.length === 8) {
      this.verificarProveedorExistente(documento, () =>
        this.consultarApi(`dni/${documento}`, this.autocompletarDesdeDni.bind(this))
      );
      return;
    }

    if (documento.length === 11) {
      this.verificarProveedorExistente(documento, () =>
        this.consultarApi(`ruc/${documento}`, this.autocompletarDesdeRuc.bind(this))
      );
      return;
    }

    this.consultaError = 'El documento debe tener 8 digitos (DNI) o 11 digitos (RUC).';
  }

  limpiarMensajeConsulta(): void {
    this.consultaError = '';
  }

  limpiarErrorCampo(campo: keyof ProveedorFormulario): void {
    const errores = { ...this.erroresFormulario };
    delete errores[campo];
    if (campo === 'dni' || campo === 'ruc') {
      delete errores.dni;
      delete errores.ruc;
    }
    if (campo === 'nombres' || campo === 'nombreEmpresa') {
      delete errores.nombres;
      delete errores.nombreEmpresa;
    }
    this.erroresFormulario = errores;
  }

  guardarProveedor(): void {
    if (this.esVendedor) {
      return;
    }

    if (!this.validarFormulario()) {
      return;
    }

    this.guardando = true;
    this.consultaError = '';

    const payload = {
      dni: this.formulario.dni || null,
      ruc: this.formulario.ruc || null,
      nombres: this.formulario.nombres || '',
      apellidos: this.formulario.apellidos || '',
      nombre_empresa: this.formulario.nombreEmpresa || '',
      direccion: this.formulario.direccion || '',
      direccion_fiscal: this.formulario.direccionFiscal || null,
      telefono: this.formulario.telefono || ''
    };

    const headers = this.obtenerHeaders();
    const request = this.formulario.proveedor_id
      ? this.http.put<ProveedorApi>(`/api/proveedores/${this.formulario.proveedor_id}`, payload, { headers })
      : this.http.post<ProveedorApi>('/api/proveedores', payload, { headers });

    request.subscribe({
      next: () => {
        this.cargarProveedores(this.filtro);
        this.cerrarModalRegistro();
        this.limpiarFormulario();
      },
      error: (error) => {
        this.guardando = false;
        if (error?.status === 401) {
          this.consultaError = 'Tu sesion expiro. Inicia sesion nuevamente para guardar el proveedor.';
          return;
        }

        const errores = error?.error?.errors as Record<string, string[]> | undefined;
        if (errores) {
          const primerError = Object.values(errores)?.[0]?.[0];
          if (primerError) {
            this.consultaError = primerError;
            return;
          }
        }

        this.consultaError = error?.error?.message || 'No se pudo guardar el proveedor. Revisa los datos e intenta nuevamente.';
      },
      complete: () => {
        this.guardando = false;
      }
    });
  }

  editarProveedor(proveedor: ProveedorApi): void {
    if (this.esVendedor) {
      return;
    }

    this.erroresFormulario = {};
    this.formulario = {
      proveedor_id: proveedor.proveedor_id,
      dni: proveedor.dni ?? '',
      ruc: proveedor.ruc ?? '',
      nombres: proveedor.nombres,
      apellidos: proveedor.apellidos ?? '',
      nombreEmpresa: proveedor.nombre_empresa ?? '',
      direccion: proveedor.direccion ?? '',
      direccionFiscal: proveedor.direccion_fiscal ?? '',
      telefono: proveedor.telefono ?? ''
    };
    this.consultaDocumento = proveedor.ruc ?? proveedor.dni ?? '';
    this.mostrarModalRegistro = true;
  }

  verProveedor(proveedor: ProveedorApi): void {
    this.proveedorSeleccionado = proveedor;
  }

  cerrarDetalleProveedor(): void {
    this.proveedorSeleccionado = null;
  }

  async cambiarEstadoProveedor(proveedor: ProveedorApi): Promise<void> {
    if (this.esVendedor) {
      return;
    }

    const activo = !proveedor.activo;
    const nombre = proveedor.nombre_empresa || `${proveedor.nombres} ${proveedor.apellidos ?? ''}`.trim();
    const confirmado = await this.confirmacionServicio.confirmar({
      titulo: activo ? 'Activar proveedor' : 'Inhabilitar proveedor',
      mensaje: `¿Deseas ${activo ? 'activar' : 'inhabilitar'} a ${nombre}?`,
      detalle: activo
        ? 'El proveedor volverá a estar disponible para nuevas operaciones.'
        : 'No aparecerá para nuevas operaciones, pero se conservará todo su historial.',
      textoConfirmar: activo ? 'Sí, activar' : 'Sí, inhabilitar',
      tipo: activo ? 'normal' : 'advertencia',
      icono: 'power'
    });
    if (!confirmado) {
      return;
    }

    this.http.patch<ProveedorApi>(
      `/api/proveedores/${proveedor.proveedor_id}/estado`,
      { activo },
      { headers: this.obtenerHeaders() }
    ).subscribe({
      next: (actualizado) => {
        proveedor.activo = actualizado.activo;
      },
      error: (error) => {
        this.consultaError = error?.error?.message || 'No se pudo actualizar el estado del proveedor.';
      }
    });
  }

  async eliminarProveedor(proveedor: ProveedorApi): Promise<void> {
    if (this.esVendedor) {
      return;
    }

    this.consultaError = '';

    const nombre = proveedor.nombre_empresa || `${proveedor.nombres} ${proveedor.apellidos ?? ''}`.trim();
    const confirmar = await this.confirmacionServicio.confirmar({
      titulo: 'Eliminar proveedor',
      mensaje: `Deseas eliminar a ${nombre}?`,
      detalle: 'Si tiene movimientos asociados, el sistema puede impedir la eliminacion.',
      textoConfirmar: 'Eliminar',
      tipo: 'peligro'
    });
    if (!confirmar) {
      return;
    }

    const headers = this.obtenerHeaders();
    this.http.delete(`/api/proveedores/${proveedor.proveedor_id}`, { headers }).subscribe({
      next: () => this.cargarProveedores(this.filtro),
      error: (error) => {
        if (error?.status === 401) {
          this.consultaError = 'Tu sesion expiro. Inicia sesion nuevamente para eliminar el proveedor.';
          return;
        }

        this.consultaError = error?.error?.message || 'No se pudo eliminar el proveedor.';
      }
    });
  }

  limpiarFormulario(): void {
    this.documentoVerificado = null;
    this.registroManualDocumento = false;
    this.consultaDocumento = '';
    this.consultaResultado = null;
    this.consultaError = '';
    this.erroresFormulario = {};

    this.formulario = {
      proveedor_id: null,
      dni: '',
      ruc: '',
      nombres: '',
      apellidos: '',
      nombreEmpresa: '',
      direccion: '',
      direccionFiscal: '',
      telefono: ''
    };
  }

  private validarFormulario(): boolean {
    const errores: Partial<Record<keyof ProveedorFormulario, string>> = {};
    const dni = this.formulario.dni.trim();
    const ruc = this.formulario.ruc.trim();
    const nombres = this.formulario.nombres.trim();
    const empresa = this.formulario.nombreEmpresa.trim();
    const telefono = this.formulario.telefono.trim();

    if (!dni && !ruc) {
      errores.dni = 'Ingresa un DNI o RUC.';
      errores.ruc = 'Ingresa un DNI o RUC.';
    }
    if (dni && !/^\d{8}$/.test(dni)) {
      errores.dni = 'El DNI debe tener 8 dígitos.';
    }
    if (ruc && !/^\d{11}$/.test(ruc)) {
      errores.ruc = 'El RUC debe tener 11 dígitos.';
    }
    if (!nombres && !empresa) {
      errores.nombres = 'Ingresa el nombre de la persona o empresa.';
      errores.nombreEmpresa = 'Ingresa el nombre de la persona o empresa.';
    }
    if (telefono && !/^\d{9}$/.test(telefono)) {
      errores.telefono = 'El teléfono debe tener 9 dígitos.';
    }

    this.erroresFormulario = errores;
    return Object.keys(errores).length === 0;
  }

  private consultarApi(
    endpoint: string,
    autocompletar: (datos: Record<string, unknown>) => void
  ): void {
    const url = `/api/documentos/${endpoint}`;

    this.consultaCargando = true;
    this.http.get<Record<string, unknown>>(url, { headers: this.obtenerHeaders() }).subscribe({
      next: (respuesta) => {
        const datos = (respuesta?.['data'] as Record<string, unknown>) ?? {};
        this.consultaResultado = datos;
        autocompletar(datos);
        this.consultaDocumento = '';
      },
      error: (error) => {
        this.consultaError = error?.error?.message
          || 'No pudimos conectar con el servicio de consulta. Revisa el número e intenta nuevamente.';
        this.consultaCargando = false;
      },
      complete: () => {
        this.consultaCargando = false;
      }
    });
  }

  private verificarProveedorExistente(documento: string, continuar: () => void): void {
    this.consultaCargando = true;
    this.http.get<ProveedorApi[]>('/api/proveedores', {
      headers: this.obtenerHeaders(),
      params: { search: documento }
    }).subscribe({
      next: (proveedores) => {
        const existente = proveedores.some((proveedor) =>
          String(proveedor.dni ?? '').trim() === documento ||
          String(proveedor.ruc ?? '').trim() === documento
        );

        if (existente) {
          this.consultaError = 'El proveedor ya existe.';
          this.consultaCargando = false;
          return;
        }

        continuar();
      },
      error: () => continuar()
    });
  }

  habilitarRegistroManual(): void {
    this.registroManualDocumento = true;
    this.documentoVerificado = null;
    this.consultaError = '';
  }

  private autocompletarDesdeDni(datos: Record<string, unknown>): void {
    this.documentoVerificado = 'DNI';
    this.registroManualDocumento = false;
    const apellidoPaterno = (datos['apellido_paterno'] as string) ?? '';
    const apellidoMaterno = (datos['apellido_materno'] as string) ?? '';
    const nombres = (datos['nombres'] as string) ?? (datos['nombre'] as string) ?? '';

    this.formulario = {
      ...this.formulario,
      dni: ((datos['numero'] as string) ?? this.consultaDocumento).toString(),
      nombres: nombres || (datos['nombre_completo'] as string) || this.formulario.nombres,
      apellidos:
        `${apellidoPaterno} ${apellidoMaterno}`.trim() ||
        (datos['apellido'] as string) ||
        this.formulario.apellidos,
      nombreEmpresa: this.formulario.nombreEmpresa
    };
  }

  private autocompletarDesdeRuc(datos: Record<string, unknown>): void {
    this.documentoVerificado = 'RUC';
    this.registroManualDocumento = false;
    const nombreEmpresa =
      (datos['nombre_o_razon_social'] as string) ??
      (datos['razon_social'] as string) ??
      (datos['nombre_comercial'] as string) ??
      '';

    this.formulario = {
      ...this.formulario,
      ruc: ((datos['numero'] as string) ?? this.consultaDocumento).toString(),
      nombres: this.formulario.nombres,
      apellidos: this.formulario.apellidos,
      nombreEmpresa: nombreEmpresa || this.formulario.nombreEmpresa,
      direccionFiscal: (datos['direccion'] as string) ?? this.formulario.direccionFiscal
    };
  }

  private cargarProveedores(search?: string): void {
    this.cargando = true;
    this.consultaError = '';
    const headers = this.obtenerHeaders();
    const options: { headers: HttpHeaders; params: Record<string, string> } = {
      headers,
      params: { orden: 'recientes' }
    };

    if (search && search.trim()) {
      options.params['search'] = search.trim();
    }

    this.http.get<ProveedorApi[]>('/api/proveedores', options).subscribe({
      next: (proveedores) => {
        this.proveedores = proveedores;
      },
      error: () => {
        this.consultaError = 'No se pudo cargar la lista de proveedores.';
      },
      complete: () => {
        this.cargando = false;
      }
    });
  }

  private obtenerHeaders(): HttpHeaders {
    const token = this.sesionServicio.obtenerToken();
    const headersBase = new HttpHeaders({ Accept: 'application/json' });

    return token
      ? headersBase.set('Authorization', `Bearer ${token}`)
      : headersBase;
  }
}
