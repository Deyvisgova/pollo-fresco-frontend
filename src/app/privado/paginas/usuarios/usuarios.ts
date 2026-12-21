import { PaginacionListaComponent } from '../../../compartido/paginacion-lista/paginacion-lista';
import { IconoLucideComponent } from '../../../compartido/icono-lucide/icono-lucide';
import { SoloDigitosDirective } from '../../../compartido/directivas/solo-digitos.directive';
import { SelectBonitoDirective } from '../../../compartido/directivas/select-bonito.directive';
import { contrasenaEsSegura, evaluarSeguridadContrasena } from '../../../compartido/seguridad-contrasena';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ConfirmacionServicio } from '../../../servicios/confirmacion.servicio';
import { SesionServicio } from '../../../servicios/sesion.servicio';
import { UsuariosServicio, UsuarioApi } from '../../../servicios/usuarios.servicio';

interface UsuarioFormulario {
  rol_id: number;
  roles_permitidos: number[];
  nombres: string;
  apellidos: string;
  usuario: string;
  email: string;
  telefono: string;
  password: string;
  password_confirmation: string;
  activo: boolean;
}

@Component({
  selector: 'app-privado-usuarios',
  standalone: true,
  imports: [PaginacionListaComponent, IconoLucideComponent, CommonModule, FormsModule, SoloDigitosDirective, SelectBonitoDirective],
  templateUrl: './usuarios.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './usuarios.css'
})
export class PrivadoUsuarios implements OnInit {
  usuarios: UsuarioApi[] = [];
  cargando = false;
  mensajeError = '';
  terminoBusqueda = '';
  modoEdicion = false;
  mostrarModal = false;
  mostrarPassword = false;
  mostrarConfirmacion = false;
  mostrarErrorModal = false;
  consultaDni = '';
  consultaCargando = false;
  mensajeConsultaDni = '';
  dniVerificado = false;
  registroManualDni = false;
  usuarioSeleccionado: UsuarioApi | null = null;
  formulario: UsuarioFormulario = this.crearFormularioVacio();

  get usuariosActivos(): number {
    return this.usuarios.filter((usuario) => usuario.activo).length;
  }

  get administradores(): number {
    return this.usuarios.filter((usuario) => this.obtenerRolesPermitidos(usuario).includes(1)).length;
  }

  roles = [
    { id: 1, nombre: 'Administrador' },
    { id: 2, nombre: 'Vendedor' },
    { id: 3, nombre: 'Delivery' }
  ];

  constructor(
    private readonly usuariosServicio: UsuariosServicio,
    private readonly confirmacionServicio: ConfirmacionServicio,
    private readonly http: HttpClient,
    private readonly sesionServicio: SesionServicio
  ) {}

  ngOnInit(): void {
    this.cargarUsuarios();
  }

  get usuariosFiltrados(): UsuarioApi[] {
    const termino = this.terminoBusqueda.trim().toLowerCase();
    if (!termino) {
      return this.usuarios;
    }

    return this.usuarios.filter((usuario) => {
      const contenido = [
        usuario.usuario_id,
        usuario.nombres,
        usuario.apellidos,
        usuario.usuario,
        usuario.email,
        usuario.telefono ?? '',
        this.obtenerNombreRol(usuario.rol_id),
        ...this.obtenerRolesPermitidos(usuario).map((rolId) => this.obtenerNombreRol(rolId)),
        usuario.activo ? 'activo' : 'inactivo'
      ]
        .join(' ')
        .toLowerCase();
      return contenido.includes(termino);
    });
  }

  cargarUsuarios(): void {
    this.cargando = true;
    this.mensajeError = '';
    this.usuariosServicio.listar().subscribe({
      next: (usuarios) => {
        this.usuarios = usuarios;
        this.cargando = false;
      },
      error: () => {
        this.mensajeError =
          'No se pudo cargar la lista de usuarios. Intenta nuevamente.';
        this.cargando = false;
      }
    });
  }

  iniciarNuevo(): void {
    this.dniVerificado = false;
    this.registroManualDni = false;
    this.mensajeError = '';
    this.mensajeConsultaDni = '';
    this.modoEdicion = false;
    this.usuarioSeleccionado = null;
    this.formulario = this.crearFormularioVacio();
    this.consultaDni = '';
    this.mostrarPassword = false;
    this.mostrarConfirmacion = false;
    this.mostrarModal = true;
  }

  seleccionarUsuario(usuario: UsuarioApi): void {
    this.mensajeError = '';
    this.mensajeConsultaDni = '';
    this.modoEdicion = true;
    this.usuarioSeleccionado = usuario;
    this.formulario = {
      rol_id: Number(usuario.rol_id),
      roles_permitidos: this.obtenerRolesPermitidos(usuario),
      nombres: usuario.nombres,
      apellidos: usuario.apellidos,
      usuario: usuario.usuario,
      email: usuario.email,
      telefono: usuario.telefono ?? '',
      password: '',
      password_confirmation: '',
      activo: usuario.activo
    };
    this.consultaDni = '';
    this.mostrarPassword = false;
    this.mostrarConfirmacion = false;
    this.mostrarModal = true;
  }

  cerrarModal(): void {
    this.mostrarModal = false;
    this.mostrarPassword = false;
    this.mostrarConfirmacion = false;
    this.consultaDni = '';
    this.consultaCargando = false;
    this.mensajeConsultaDni = '';
    this.mensajeError = '';
  }

  consultarDniReniec(): void {
    const dni = this.consultaDni.replace(/\D/g, '');
    if (dni.length !== 8) {
      this.mensajeConsultaDni = 'Ingresa un DNI válido de 8 dígitos para consultar RENIEC.';
      return;
    }

    this.consultaCargando = true;
    this.mensajeConsultaDni = '';

    this.http
      .get<{ data?: Record<string, unknown>; success?: boolean; message?: string }>(
        `/api/documentos/dni/${dni}`,
        { headers: this.obtenerHeaders() }
      )
      .subscribe({
        next: (respuesta) => {
          const datos = respuesta?.data ?? {};
          if (!respuesta?.success || !Object.keys(datos).length) {
            this.mensajeConsultaDni = respuesta?.message || 'No se encontraron datos para ese DNI.';
            return;
          }

          this.autocompletarDesdeDni(datos, dni);
          this.consultaDni = '';
          this.mensajeConsultaDni = '';
        },
        error: () => {
          if (this.mostrarModal) {
            this.mensajeConsultaDni = 'No pudimos conectar con RENIEC. Revisa el DNI e intenta nuevamente.';
          }
          this.consultaCargando = false;
        },
        complete: () => {
          this.consultaCargando = false;
        }
      });
  }

  habilitarRegistroManualDni(): void {
    this.registroManualDni = true;
    this.dniVerificado = false;
    this.mensajeConsultaDni = '';
  }

  guardarUsuario(): void {
    if (this.modoEdicion && this.usuarioSeleccionado) {
      this.actualizarUsuario();
    } else {
      this.crearUsuario();
    }
  }

  crearUsuario(): void {
    this.cargando = true;
    this.mensajeError = '';
    this.usuariosServicio.crear(this.obtenerPayload()).subscribe({
      next: (usuario) => {
        this.usuarios = [usuario, ...this.usuarios];
        this.cargando = false;
        this.cerrarModal();
        this.formulario = this.crearFormularioVacio();
      },
      error: (error) => {
        this.mensajeError = this.obtenerMensajeError(error);
        this.mostrarErrorModal = true;
        this.cargando = false;
      }
    });
  }

  actualizarUsuario(): void {
    if (!this.usuarioSeleccionado) {
      return;
    }

    this.cargando = true;
    this.mensajeError = '';
    this.usuariosServicio
      .actualizar(this.usuarioSeleccionado.usuario_id, this.obtenerPayload())
      .subscribe({
        next: (usuarioActualizado) => {
          this.usuarios = this.usuarios.map((usuario) =>
            usuario.usuario_id === usuarioActualizado.usuario_id
              ? usuarioActualizado
              : usuario
          );
          this.cargando = false;
          this.cerrarModal();
          this.formulario = this.crearFormularioVacio();
        },
        error: (error) => {
          this.mensajeError = this.obtenerMensajeError(error);
          this.mostrarErrorModal = true;
          this.cargando = false;
        }
      });
  }

  async eliminarUsuario(usuario: UsuarioApi): Promise<void> {
    const confirmacion = await this.confirmacionServicio.confirmar({
      titulo: 'Eliminar usuario',
      mensaje: `¿Deseas eliminar a ${usuario.nombres} ${usuario.apellidos}?`,
      detalle: 'Esta acción no se puede deshacer.',
      textoConfirmar: 'Eliminar',
      tipo: 'peligro'
    });
    if (!confirmacion) {
      return;
    }

    this.cargando = true;
    this.mensajeError = '';
    this.usuariosServicio.eliminar(usuario.usuario_id).subscribe({
      next: () => {
        this.usuarios = this.usuarios.filter(
          (item) => item.usuario_id !== usuario.usuario_id
        );
        this.cargando = false;
        if (this.usuarioSeleccionado?.usuario_id === usuario.usuario_id) {
          this.iniciarNuevo();
        }
      },
      error: (error) => {
        this.mensajeError = this.obtenerMensajeError(error);
        this.cargando = false;
      }
    });
  }

  async cambiarEstado(usuario: UsuarioApi): Promise<void> {
    const activar = !usuario.activo;
    const nombre = `${usuario.nombres} ${usuario.apellidos ?? ''}`.trim() || usuario.usuario;
    const confirmado = await this.confirmacionServicio.confirmar({
      titulo: activar ? 'Activar usuario' : 'Inhabilitar usuario',
      mensaje: `¿Deseas ${activar ? 'activar' : 'inhabilitar'} a ${nombre}?`,
      detalle: activar
        ? 'La persona recuperará el acceso al sistema según sus permisos.'
        : 'La persona ya no podrá ingresar, pero su historial permanecerá registrado.',
      textoConfirmar: activar ? 'Sí, activar' : 'Sí, inhabilitar',
      tipo: activar ? 'normal' : 'advertencia',
      icono: 'power'
    });
    if (!confirmado) {
      return;
    }

    const actualizado = {
      ...usuario,
      activo: activar
    };
    const payload = this.crearPayloadDesdeUsuario(actualizado);

    this.cargando = true;
    this.mensajeError = '';
    this.usuariosServicio.actualizar(usuario.usuario_id, payload).subscribe({
      next: (usuarioActualizado) => {
        this.usuarios = this.usuarios.map((item) =>
          item.usuario_id === usuarioActualizado.usuario_id ? usuarioActualizado : item
        );
        this.cargando = false;
      },
      error: (error) => {
        this.mensajeError = this.obtenerMensajeError(error);
        this.cargando = false;
      }
    });
  }

  obtenerNombreRol(rolId: number): string {
    return this.roles.find((rol) => rol.id === rolId)?.nombre ?? 'Sin rol';
  }

  cerrarErrorModal(): void {
    this.mostrarErrorModal = false;
  }

  obtenerRolesPermitidos(usuario: UsuarioApi): number[] {
    const roles = usuario.roles_permitidos?.length
      ? usuario.roles_permitidos
      : usuario.roles_disponibles?.map((rol) => rol.id) ?? [usuario.rol_id];

    return Array.from(new Set([...roles, usuario.rol_id].map(Number))).filter((rolId) =>
      this.roles.some((rol) => rol.id === rolId)
    );
  }

  rolPermitido(rolId: number): boolean {
    return this.formulario.roles_permitidos.includes(rolId);
  }

  alternarRolPermitido(rolId: number): void {
    if (this.rolPermitido(rolId)) {
      if (rolId === Number(this.formulario.rol_id)) {
        return;
      }

      this.formulario.roles_permitidos = this.formulario.roles_permitidos.filter((id) => id !== rolId);
      return;
    }

    this.formulario.roles_permitidos = [...this.formulario.roles_permitidos, rolId];
  }

  sincronizarRolPrincipal(): void {
    const rolPrincipal = Number(this.formulario.rol_id);
    if (!this.formulario.roles_permitidos.includes(rolPrincipal)) {
      this.formulario.roles_permitidos = [...this.formulario.roles_permitidos, rolPrincipal];
    }
  }

  get passwordsCoinciden(): boolean {
    return this.formulario.password === this.formulario.password_confirmation;
  }

  get passwordValida(): boolean {
    if (this.modoEdicion && !this.formulario.password) {
      return true;
    }
    return contrasenaEsSegura(this.formulario.password);
  }

  get seguridadPassword() {
    return evaluarSeguridadContrasena(this.formulario.password);
  }

  get formularioValido(): boolean {
    const usuario = this.formulario.usuario.trim();
    const nombres = this.formulario.nombres.trim();
    const apellidos = this.formulario.apellidos.trim();
    const email = this.formulario.email.trim();
    const emailValido = /^[^@]+@[^@]+\.[^@]+$/.test(email);
    const usuarioValido = /^[A-Za-z0-9._-]{3,30}$/.test(usuario);
    const nombreValido = /^[\p{L}\s'.-]{2,80}$/u.test(nombres);
    const apellidosValidos = /^[\p{L}\s'.-]{2,100}$/u.test(apellidos);
    const telefonoValido = !this.formulario.telefono || /^\d{9}$/.test(this.formulario.telefono);
    const rolesValidos = this.formulario.roles_permitidos.length > 0
      && this.formulario.roles_permitidos.includes(this.formulario.rol_id);

    if (!usuarioValido || !nombreValido || !apellidosValidos || !emailValido || !telefonoValido || !rolesValidos) {
      return false;
    }

    if (!this.modoEdicion || this.formulario.password) {
      return this.passwordValida && this.passwordsCoinciden;
    }

    return true;
  }

  private crearFormularioVacio(): UsuarioFormulario {
    return {
      rol_id: 2,
      roles_permitidos: [2],
      nombres: '',
      apellidos: '',
      usuario: '',
      email: '',
      telefono: '',
      password: '',
      password_confirmation: '',
      activo: true
    };
  }

  private autocompletarDesdeDni(datos: Record<string, unknown>, dni: string): void {
    this.dniVerificado = true;
    this.registroManualDni = false;
    const apellidoPaterno = String(datos['apellido_paterno'] ?? '');
    const apellidoMaterno = String(datos['apellido_materno'] ?? '');
    const nombres = String(datos['nombres'] ?? datos['nombre'] ?? '');
    const apellidos = `${apellidoPaterno} ${apellidoMaterno}`.trim() || String(datos['apellido'] ?? '');

    this.formulario = {
      ...this.formulario,
      nombres: nombres || String(datos['nombre_completo'] ?? this.formulario.nombres),
      apellidos: apellidos || this.formulario.apellidos,
      usuario: this.formulario.usuario || this.crearUsuarioSugerido(nombres, apellidos, dni)
    };
  }

  private crearUsuarioSugerido(nombres: string, apellidos: string, dni: string): string {
    const primerNombre = nombres.trim().split(/\s+/)[0] ?? '';
    const primerApellido = apellidos.trim().split(/\s+/)[0] ?? '';
    const base = `${primerNombre}.${primerApellido}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9.]/g, '')
      .toLowerCase();

    return base || dni;
  }

  private obtenerPayload() {
    const password = this.formulario.password.trim();
    const confirmacion = this.formulario.password_confirmation.trim();

    return {
      ...this.formulario,
      password: password ? password : null,
      password_confirmation: password ? confirmacion : null,
      rol_id: Number(this.formulario.rol_id),
      roles_permitidos: Array.from(new Set([...this.formulario.roles_permitidos, Number(this.formulario.rol_id)]))
    };
  }

  private crearPayloadDesdeUsuario(usuario: UsuarioApi) {
    return {
      rol_id: Number(usuario.rol_id),
      roles_permitidos: this.obtenerRolesPermitidos(usuario),
      nombres: usuario.nombres,
      apellidos: usuario.apellidos,
      usuario: usuario.usuario,
      email: usuario.email,
      telefono: usuario.telefono ?? '',
      password: null,
      password_confirmation: null,
      activo: usuario.activo
    };
  }

  private obtenerMensajeError(error: any): string {
    if (error?.status === 401) {
      return 'Tu sesión expiró. Inicia sesión nuevamente para continuar.';
    }

    if (error?.status === 422 && error?.error?.errors) {
      const mensajes = Object.values(error.error.errors)
        .flat()
        .filter((mensaje) => typeof mensaje === 'string')
        .map((mensaje) => this.traducirMensajeValidacion(String(mensaje)));
      if (mensajes.length > 0) {
        return mensajes.join(' ');
      }
    }

    return 'No se pudo completar la accion. Intenta nuevamente.';
  }

  private traducirMensajeValidacion(mensaje: string): string {
    const normalizado = mensaje.toLowerCase();
    if (normalizado.includes('email has already been taken')) {
      return 'Este correo electrónico ya está registrado en otro usuario.';
    }
    if (normalizado.includes('usuario has already been taken')) {
      return 'Este nombre de usuario ya está registrado.';
    }
    if (normalizado.includes('dni has already been taken')) {
      return 'Este DNI ya está registrado en otro usuario.';
    }
    if (normalizado.includes('telefono has already been taken')) {
      return 'Este teléfono ya está registrado en otro usuario.';
    }
    return mensaje;
  }

  private obtenerHeaders(): HttpHeaders {
    const token = this.sesionServicio.obtenerToken();
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }
}
