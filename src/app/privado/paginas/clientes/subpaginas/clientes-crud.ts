import { PaginacionListaComponent } from '../../../../compartido/paginacion-lista/paginacion-lista';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpClientModule, HttpHeaders } from '@angular/common/http';
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SesionServicio } from '../../../../servicios/sesion.servicio';
import { ConfirmacionServicio } from '../../../../servicios/confirmacion.servicio';
import { IconoLucideComponent } from '../../../../compartido/icono-lucide/icono-lucide';
import { SoloDigitosDirective } from '../../../../compartido/directivas/solo-digitos.directive';

interface ClienteApi {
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
  activo: boolean;
  creado_en: string;
  actualizado_en: string;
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

@Component({
  selector: 'app-privado-clientes-crud',
  standalone: true,
  imports: [PaginacionListaComponent, CommonModule, FormsModule, HttpClientModule, IconoLucideComponent, SoloDigitosDirective],
  templateUrl: './clientes-crud.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './clientes-crud.css'
})
export class PrivadoClientesCrud implements OnInit {
  private temporizadorBusqueda: ReturnType<typeof setTimeout> | null = null;

  consultaDocumento = '';
  consultaCargando = false;
  documentoVerificado: 'DNI' | 'RUC' | null = null;
  registroManualDocumento = false;
  guardando = false;
  cargando = false;
  mensajeError = '';
  filtro = '';
  tipoCliente: 'todos' | 'personas' | 'empresas' = 'todos';
  estadoCliente: 'todos' | 'activos' | 'inactivos' = 'activos';
  mostrarModalRegistro = false;
  clienteSeleccionado: ClienteApi | null = null;
  erroresFormulario: Partial<Record<keyof ClienteFormulario, string>> = {};

  clientes: ClienteApi[] = [];

  formulario: ClienteFormulario = {
    cliente_id: null,
    dni: '',
    ruc: '',
    nombres: '',
    apellidos: '',
    nombreEmpresa: '',
    celular: '',
    direccion: '',
    direccionFiscal: '',
    referencias: ''
  };

  constructor(
    private readonly http: HttpClient,
    private readonly sesionServicio: SesionServicio,
    private readonly confirmacionServicio: ConfirmacionServicio
  ) {}

  ngOnInit(): void {
    this.cargarClientes();
  }

  get esVendedor(): boolean {
    return this.sesionServicio.usuarioEsRol('vendedor');
  }

  get clientesConEmpresa(): number {
    return this.clientes.filter((cliente) => Boolean(cliente.ruc?.trim())).length;
  }

  get clientesPersonas(): number {
    return this.clientes.filter((cliente) => !cliente.ruc?.trim()).length;
  }

  get clientesActivos(): number {
    return this.clientes.filter((cliente) => cliente.activo).length;
  }

  get clientesInactivos(): number {
    return this.clientes.filter((cliente) => !cliente.activo).length;
  }

  get clientesVisibles(): ClienteApi[] {
    return this.clientes.filter((cliente) => {
      const coincideTipo = this.tipoCliente === 'todos'
        || (this.tipoCliente === 'empresas' && Boolean(cliente.ruc?.trim()))
        || (this.tipoCliente === 'personas' && !cliente.ruc?.trim());
      const coincideEstado = this.estadoCliente === 'todos'
        || (this.estadoCliente === 'activos' && cliente.activo)
        || (this.estadoCliente === 'inactivos' && !cliente.activo);
      return coincideTipo && coincideEstado;
    });
  }

  restablecerFiltros(): void {
    this.tipoCliente = 'todos';
    this.estadoCliente = 'activos';
    this.filtro = '';
    this.cargarClientes();
  }

  nombreCliente(cliente: ClienteApi): string {
    return cliente.nombre_empresa?.trim()
      || this.nombrePersona(cliente)
      || 'Cliente sin nombre';
  }

  nombrePersona(cliente: ClienteApi): string {
    return `${cliente.nombres ?? ''} ${cliente.apellidos ?? ''}`.trim();
  }

  descripcionCliente(cliente: ClienteApi): string {
    if (!cliente.ruc?.trim()) return 'Persona natural';
    const representante = this.nombrePersona(cliente);
    return representante ? `Representante: ${representante}` : 'Empresa';
  }

  inicialesCliente(cliente: ClienteApi): string {
    return this.nombreCliente(cliente).split(/\s+/).slice(0, 2).map((parte) => parte.charAt(0)).join('').toUpperCase();
  }

  abrirModalRegistro(): void {
    this.limpiarFormulario();
    this.mostrarModalRegistro = true;
  }

  cerrarModalRegistro(): void {
    this.mostrarModalRegistro = false;
    this.consultaCargando = false;
    this.guardando = false;
    this.mensajeError = '';
    this.erroresFormulario = {};
  }

  onFiltroChange(): void {
    if (this.temporizadorBusqueda) {
      clearTimeout(this.temporizadorBusqueda);
    }

    this.temporizadorBusqueda = setTimeout(() => {
      this.cargarClientes(this.filtro);
    }, 250);
  }

  consultarDocumentoApi(): void {
    this.mensajeError = '';

    const documento = this.consultaDocumento.trim();

    if (!documento) {
      this.mensajeError = 'Ingresa el DNI o RUC para consultar.';
      return;
    }

    if (!/^\d+$/.test(documento)) {
      this.mensajeError = 'El documento solo debe contener digitos.';
      return;
    }

    if (documento.length === 8) {
      this.verificarClienteExistente(documento, () =>
        this.consultarApi(`dni/${documento}`, this.autocompletarDesdeDni.bind(this))
      );
      return;
    }

    if (documento.length === 11) {
      this.verificarClienteExistente(documento, () =>
        this.consultarApi(`ruc/${documento}`, this.autocompletarDesdeRuc.bind(this))
      );
      return;
    }

    this.mensajeError = 'El documento debe tener 8 digitos (DNI) o 11 digitos (RUC).';
  }

  limpiarMensajeConsulta(): void {
    this.mensajeError = '';
  }

  actualizarConsulta(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    this.consultaDocumento = input.value.replace(/\D/g, '').slice(0, 11);
    input.value = this.consultaDocumento;
    this.limpiarMensajeConsulta();
  }

  habilitarRegistroManual(): void {
    this.registroManualDocumento = true;
    this.documentoVerificado = null;
    this.mensajeError = '';
  }

  actualizarCampo(campo: Exclude<keyof ClienteFormulario, 'cliente_id'>, evento: Event): void {
    this.formulario[campo] = (evento.target as HTMLInputElement).value;
    this.limpiarErrorCampo(campo);
  }

  guardarCliente(): void {
    this.mensajeError = '';

    if (!this.validarFormulario()) {
      this.mensajeError = 'Revisa los campos marcados antes de guardar.';
      return;
    }

    this.guardando = true;

    const payload = {
      dni: this.formulario.dni.trim() || null,
      ruc: this.formulario.ruc.trim() || null,
      nombres: this.formulario.nombres.trim(),
      apellidos: this.formulario.apellidos.trim(),
      nombre_empresa: this.formulario.nombreEmpresa.trim() || null,
      celular: this.formulario.celular.trim() || null,
      direccion: this.formulario.direccion.trim() || null,
      direccion_fiscal: this.formulario.direccionFiscal.trim() || null,
      referencias: this.formulario.referencias.trim() || null
    };

    const headers = this.obtenerHeaders();
    const request = this.formulario.cliente_id
      ? this.http.put<ClienteApi>(`/api/clientes/${this.formulario.cliente_id}`, payload, { headers })
      : this.http.post<ClienteApi>('/api/clientes', payload, { headers });

    request.subscribe({
      next: () => {
        this.cargarClientes(this.filtro);
        this.cerrarModalRegistro();
        this.limpiarFormulario();
      },
      error: (error) => {
        this.guardando = false;
        const errores = error?.error?.errors as Record<string, string[]> | undefined;
        if (errores) {
          const camposApi: Record<string, keyof ClienteFormulario> = {
            dni: 'dni', ruc: 'ruc', nombres: 'nombres', apellidos: 'apellidos',
            nombre_empresa: 'nombreEmpresa', celular: 'celular', direccion: 'direccion',
            direccion_fiscal: 'direccionFiscal', referencias: 'referencias'
          };
          const erroresCampos: Partial<Record<keyof ClienteFormulario, string>> = {};
          Object.entries(errores).forEach(([campo, mensajes]) => {
            const campoFormulario = camposApi[campo];
            if (campoFormulario && mensajes?.[0]) erroresCampos[campoFormulario] = mensajes[0];
          });
          this.erroresFormulario = erroresCampos;
          const primerError = Object.values(errores)?.[0]?.[0];
          if (primerError) {
            this.mensajeError = primerError;
            return;
          }
        }

        this.mensajeError = 'No se pudo guardar el cliente. Revisa los datos e intenta nuevamente.';
      },
      complete: () => {
        this.guardando = false;
      }
    });
  }

  editarCliente(cliente: ClienteApi): void {
    if (this.esVendedor) {
      return;
    }

    this.formulario = {
      cliente_id: cliente.cliente_id,
      dni: cliente.dni ?? '',
      ruc: cliente.ruc ?? '',
      nombres: cliente.nombres ?? '',
      apellidos: cliente.apellidos ?? '',
      nombreEmpresa: cliente.nombre_empresa ?? '',
      celular: cliente.celular ?? '',
      direccion: cliente.direccion ?? '',
      direccionFiscal: cliente.direccion_fiscal ?? '',
      referencias: cliente.referencias ?? ''
    };
    this.consultaDocumento = cliente.ruc ?? cliente.dni ?? '';
    this.mostrarModalRegistro = true;
  }

  verCliente(cliente: ClienteApi): void {
    this.clienteSeleccionado = cliente;
  }

  cerrarDetalleCliente(): void {
    this.clienteSeleccionado = null;
  }

  async cambiarEstadoCliente(cliente: ClienteApi): Promise<void> {
    if (this.esVendedor) {
      return;
    }

    const nombre = cliente.nombre_empresa?.trim()
      || `${cliente.nombres ?? ''} ${cliente.apellidos ?? ''}`.trim()
      || 'este cliente';
    const nuevoEstado = !cliente.activo;
    const confirmado = await this.confirmacionServicio.confirmar({
      titulo: nuevoEstado ? 'Reactivar cliente' : 'Inactivar cliente',
      mensaje: `¿Deseas ${nuevoEstado ? 'reactivar' : 'inactivar'} a ${nombre}?`,
      detalle: nuevoEstado
        ? 'El cliente volverá a estar disponible para nuevas operaciones.'
        : 'Conservaremos su historial, pero no estará disponible para nuevas ventas o pedidos.',
      textoConfirmar: nuevoEstado ? 'Sí, reactivar' : 'Sí, inactivar',
      textoCancelar: 'Cancelar',
      tipo: nuevoEstado ? 'normal' : 'peligro'
    });
    if (!confirmado) {
      return;
    }

    const headers = this.obtenerHeaders();
    this.http.patch(`/api/clientes/${cliente.cliente_id}/estado`, { activo: nuevoEstado }, { headers }).subscribe({
      next: () => this.cargarClientes(this.filtro),
      error: (error) => {
        this.mensajeError = error?.error?.message || 'No se pudo cambiar el estado del cliente.';
      }
    });
  }

  limpiarFormulario(): void {
    this.documentoVerificado = null;
    this.registroManualDocumento = false;
    this.consultaDocumento = '';
    this.erroresFormulario = {};
    this.formulario = {
      cliente_id: null,
      dni: '',
      ruc: '',
      nombres: '',
      apellidos: '',
      nombreEmpresa: '',
      celular: '',
      direccion: '',
      direccionFiscal: '',
      referencias: ''
    };
  }

  limpiarErrorCampo(campo: keyof ClienteFormulario): void {
    if (!this.erroresFormulario[campo]) return;
    const errores = { ...this.erroresFormulario };
    delete errores[campo];
    this.erroresFormulario = errores;
  }

  private validarFormulario(): boolean {
    const errores: Partial<Record<keyof ClienteFormulario, string>> = {};
    const dni = this.formulario.dni.trim();
    const ruc = this.formulario.ruc.trim();
    const nombres = this.formulario.nombres.trim();
    const empresa = this.formulario.nombreEmpresa.trim();
    const celular = this.formulario.celular.trim();

    if (!dni && !ruc) {
      errores.dni = 'Ingresa un DNI o un RUC.';
      errores.ruc = 'Ingresa un DNI o un RUC.';
    }
    if (dni && !/^\d{8}$/.test(dni)) errores.dni = 'El DNI debe tener exactamente 8 dígitos.';
    if (ruc && !/^\d{11}$/.test(ruc)) errores.ruc = 'El RUC debe tener exactamente 11 dígitos.';
    if (dni && !nombres) errores.nombres = 'Ingresa el nombre de la persona asociada al DNI.';
    if (ruc && !empresa) errores.nombreEmpresa = 'Ingresa la razón social asociada al RUC.';
    if (celular && !/^\d{9}$/.test(celular)) errores.celular = 'El celular debe tener 9 dígitos.';
    if (this.formulario.apellidos.trim().length > 80) errores.apellidos = 'Máximo 80 caracteres.';
    if (nombres.length > 80) errores.nombres = 'Máximo 80 caracteres.';
    if (empresa.length > 100) errores.nombreEmpresa = 'Máximo 100 caracteres.';

    this.erroresFormulario = errores;
    return Object.keys(errores).length === 0;
  }

  private consultarApi(endpoint: string, autocompletar: (datos: Record<string, unknown>) => void): void {
    const url = `/api/documentos/${endpoint}`;

    this.consultaCargando = true;
    this.http.get<Record<string, unknown>>(url, { headers: this.obtenerHeaders() }).subscribe({
      next: (respuesta) => {
        const datos = (respuesta?.['data'] as Record<string, unknown>) ?? {};
        autocompletar(datos);
        this.consultaDocumento = '';
      },
      error: (error) => {
        this.mensajeError = error?.error?.message
          || 'No pudimos conectar con el servicio de consulta. Revisa el número e intenta nuevamente.';
        this.consultaCargando = false;
      },
      complete: () => {
        this.consultaCargando = false;
      }
    });
  }

  private verificarClienteExistente(documento: string, continuar: () => void): void {
    this.consultaCargando = true;
    this.http.get<ClienteApi[]>('/api/clientes', {
      headers: this.obtenerHeaders(),
      params: { search: documento }
    }).subscribe({
      next: (clientes) => {
        const existente = clientes.some((cliente) =>
          String(cliente.dni ?? '').trim() === documento ||
          String(cliente.ruc ?? '').trim() === documento
        );

        if (existente) {
          this.mensajeError = 'El cliente ya existe.';
          this.consultaCargando = false;
          return;
        }

        continuar();
      },
      error: () => continuar()
    });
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
        this.formulario.apellidos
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
      nombreEmpresa: nombreEmpresa || this.formulario.nombreEmpresa,
      direccionFiscal: (datos['direccion'] as string) ?? this.formulario.direccionFiscal
    };
  }

  private cargarClientes(search?: string): void {
    this.cargando = true;
    this.mensajeError = '';
    const headers = this.obtenerHeaders();
    const options: { headers: HttpHeaders; params: Record<string, string> } = {
      headers,
      params: { incluir_inactivos: '1', orden: 'recientes' }
    };

    if (search && search.trim()) {
      options.params['search'] = search.trim();
    }

    this.http.get<ClienteApi[]>('/api/clientes', options).subscribe({
      next: (clientes) => {
        this.clientes = clientes;
      },
      error: () => {
        this.mensajeError = 'No se pudo cargar la lista de clientes.';
      },
      complete: () => {
        this.cargando = false;
      }
    });
  }

  private obtenerHeaders(): HttpHeaders {
    const token = this.sesionServicio.obtenerToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
