import { IconoLucideComponent } from '../../compartido/icono-lucide/icono-lucide';
import { contrasenaEsSegura, evaluarSeguridadContrasena } from '../../compartido/seguridad-contrasena';

import { Component, HostListener, computed, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpClientModule, HttpHeaders } from '@angular/common/http';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { filter, finalize } from 'rxjs/operators';
import { AutenticacionServicio, RolDisponibleLogin } from '../../servicios/autenticacion.servicio';
import { ConfirmacionServicio } from '../../servicios/confirmacion.servicio';
import { ConfiguracionEmpresaServicio } from '../../servicios/configuracion-empresa.servicio';
import { SesionServicio } from '../../servicios/sesion.servicio';
import { TemaPrivadoServicio } from '../../servicios/tema-privado.servicio';

interface ItemMenu {
  etiqueta: string;
  ruta: string;
  icono: string;
}

interface AccesoVendedor {
  etiqueta: string;
  descripcion: string;
  ruta: string;
  icono: string;
}

@Component({
  selector: 'app-privado-layout',
  standalone: true,
  imports: [IconoLucideComponent, RouterModule, FormsModule, HttpClientModule],
  templateUrl: './privado-layout.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./privado-layout.css', './privado-layout-confirmaciones.css']
})
export class PrivadoLayout {
  menuPrincipal: ItemMenu[] = [
    { etiqueta: 'Inicio', ruta: 'inicio', icono: 'inicio' },
    { etiqueta: 'Proveedores', ruta: 'proveedores', icono: 'proveedores' },
    { etiqueta: 'Clientes', ruta: 'clientes', icono: 'clientes' }
  ];

  menuPosterior: ItemMenu[] = [
    { etiqueta: 'Pedidos', ruta: 'pedidos', icono: 'pedidos' },
    { etiqueta: 'Otros productos', ruta: 'otros-productos', icono: 'productos' },
    { etiqueta: 'Usuarios', ruta: 'usuarios', icono: 'usuarios' },
    { etiqueta: 'Gastos y ganancias', ruta: 'gastos', icono: 'gastos' },
    { etiqueta: 'Pagina publica', ruta: 'pagina-publica', icono: 'pagina-publica' },
    { etiqueta: 'Configuracion', ruta: 'configuracion', icono: 'configuracion' },
    { etiqueta: 'Reportes', ruta: 'reportes', icono: 'reportes' },
    { etiqueta: 'Mantenimiento', ruta: 'mantenimiento', icono: 'configuracion' }
  ];

  ventaMenuAbierto = false;
  sidebarMovilAbierto = false;
  sidebarColapsadoDesktop = false;
  menuUsuarioAbierto = false;
  modalContrasenaAbierto = false;
  contrasenaActual = '';
  nuevaContrasena = '';
  confirmarContrasena = '';
  guardandoContrasena = false;
  errorContrasena = '';
  mensajeContrasena = '';
  rolesDisponibles: RolDisponibleLogin[] = [];
  cambiandoPerfil = false;
  errorCambioPerfil = '';
  modalCodigoPerfilAbierto = false;
  desafioCodigoPerfil = '';
  correoPerfilEnmascarado = '';
  codigoPerfil = '';
  confiarDispositivoPerfil = true;
  verificandoCodigoPerfil = false;
  readonly accesosVendedor: AccesoVendedor[] = [
    {
      etiqueta: 'Pollos',
      descripcion: 'Entregas del proveedor',
      ruta: '/privado/proveedores/registros',
      icono: 'proveedores'
    },
    {
      etiqueta: 'Comprobante',
      descripcion: 'Boleta o factura',
      ruta: '/privado/venta',
      icono: 'venta'
    },
    {
      etiqueta: 'Pedido',
      descripcion: 'Mesa o delivery',
      ruta: '/privado/pedidos',
      icono: 'pedidos'
    },
    {
      etiqueta: 'Ventas diarias',
      descripcion: 'Congelados y huevos',
      ruta: '/privado/otros-productos/ventas-diarias',
      icono: 'productos'
    }
  ];
  readonly configuracionEmpresa;
  readonly mostrarLogo;
  readonly nombreUsuario;
  readonly confirmacionActiva;
  readonly textoConfirmacion;

  constructor(
    private readonly autenticacionServicio: AutenticacionServicio,
    private readonly configuracionEmpresaServicio: ConfiguracionEmpresaServicio,
    private readonly confirmacionServicio: ConfirmacionServicio,
    private readonly sesionServicio: SesionServicio,
    private readonly http: HttpClient,
    private readonly router: Router,
    readonly temaPrivado: TemaPrivadoServicio
  ) {
    if (this.usuarioEsDelivery()) {
      this.menuPrincipal = [];
      this.menuPosterior = [
        { etiqueta: 'Delivery', ruta: 'pedidos', icono: 'pedidos' }
      ];
    }

    if (this.usuarioEsVendedor()) {
      this.menuPrincipal = [
        { etiqueta: 'Proveedores', ruta: 'proveedores', icono: 'proveedores' }
      ];
      this.menuPosterior = [
        { etiqueta: 'Pedidos', ruta: 'pedidos', icono: 'pedidos' },
        { etiqueta: 'Otros productos', ruta: 'otros-productos', icono: 'productos' }
      ];
    }

    this.configuracionEmpresa = this.configuracionEmpresaServicio.configuracion;
    this.rolesDisponibles = this.sesionServicio.obtenerUsuario()?.roles_disponibles ?? [];
    this.mostrarLogo = computed(() => Boolean(this.configuracionEmpresa().logoUrl));
    this.nombreUsuario = computed(() => {
      const usuario = this.sesionServicio.obtenerUsuario();
      return usuario?.name || usuario?.usuario || 'Usuario';
    });
    this.confirmacionActiva = this.confirmacionServicio.dialogo;
    this.textoConfirmacion = this.confirmacionServicio.texto;

    this.sincronizarMenuVenta(this.router.url);
    this.redirigirDeliverySiCorresponde(this.router.url);
    this.redirigirVendedorSiCorresponde(this.router.url);
    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe((event) => {
        const url = (event as NavigationEnd).urlAfterRedirects;
        this.sincronizarMenuVenta(url);
        this.redirigirDeliverySiCorresponde(url);
        this.redirigirVendedorSiCorresponde(url);
        this.menuUsuarioAbierto = false;
      });
  }

  get esMovilOTablet(): boolean {
    return window.innerWidth <= 1180;
  }

  @HostListener('window:resize')
  onResize(): void {
    if (this.esMovilOTablet) {
      this.sidebarColapsadoDesktop = false;
      return;
    }

    this.sidebarMovilAbierto = false;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(evento: MouseEvent): void {
    const target = evento.target as HTMLElement;
    if (!target.closest('.panel__usuario')) {
      this.menuUsuarioAbierto = false;
    }
  }

  @HostListener('document:keydown.escape', ['$event'])
  cancelarConfirmacionConEscape(evento: Event): void {
    if (!this.confirmacionActiva()) {
      return;
    }
    evento.preventDefault();
    evento.stopPropagation();
    this.cancelarConfirmacion();
  }

  get rutaVentaActiva(): boolean {
    return this.esRutaVenta(this.router.url);
  }

  get esDelivery(): boolean {
    return this.usuarioEsDelivery();
  }

  get esVendedor(): boolean {
    return this.usuarioEsVendedor();
  }

  get rolActual(): string {
    return this.sesionServicio.obtenerRol();
  }

  get puedeCambiarPerfil(): boolean {
    return this.rolesDisponibles.length > 1;
  }

  iconoRol(role: string): string {
    return role === 'admin' ? 'shield-check' : role === 'delivery' ? 'truck' : 'shopping-cart';
  }

  cambiarPerfil(rol: RolDisponibleLogin): void {
    if (this.cambiandoPerfil || rol.role === this.rolActual) {
      this.menuUsuarioAbierto = false;
      return;
    }

    this.menuUsuarioAbierto = false;
    this.errorCambioPerfil = '';
    this.cambiandoPerfil = true;
    this.autenticacionServicio.cambiarRol(rol.role)
      .pipe(finalize(() => (this.cambiandoPerfil = false)))
      .subscribe({
        next: (respuesta) => {
          if (respuesta.requires_email_code) {
            this.desafioCodigoPerfil = respuesta.challenge ?? '';
            this.correoPerfilEnmascarado = respuesta.masked_email ?? '';
            this.codigoPerfil = '';
            this.modalCodigoPerfilAbierto = true;
            return;
          }
          this.recargarConPerfilActual();
        },
        error: (error) => {
          this.errorCambioPerfil = error?.error?.message ?? 'No se pudo cambiar de perfil.';
        }
      });
  }

  cerrarModalCodigoPerfil(): void {
    if (!this.verificandoCodigoPerfil) {
      this.modalCodigoPerfilAbierto = false;
      this.codigoPerfil = '';
    }
  }

  verificarCodigoPerfil(): void {
    if (!this.desafioCodigoPerfil || !/^\d{6}$/.test(this.codigoPerfil.trim())) {
      this.errorCambioPerfil = 'Ingresa el código de 6 dígitos enviado a tu correo.';
      return;
    }

    this.errorCambioPerfil = '';
    this.verificandoCodigoPerfil = true;
    this.autenticacionServicio.verificarCodigoCorreo(
      this.desafioCodigoPerfil,
      this.codigoPerfil.trim(),
      this.confiarDispositivoPerfil
    ).pipe(finalize(() => (this.verificandoCodigoPerfil = false)))
      .subscribe({
        next: () => this.recargarConPerfilActual(),
        error: (error) => {
          this.errorCambioPerfil = error?.error?.message ?? 'No se pudo validar el código.';
        }
      });
  }

  private recargarConPerfilActual(): void {
    const ruta = this.sesionServicio.usuarioEsRol('delivery') || this.sesionServicio.usuarioEsRol('vendedor')
      ? '/privado/pedidos'
      : '/privado';
    window.location.assign(ruta);
  }

  get seguridadNuevaContrasena() {
    return evaluarSeguridadContrasena(this.nuevaContrasena);
  }

  get nuevaContrasenaValida(): boolean {
    return contrasenaEsSegura(this.nuevaContrasena);
  }

  get nuevasContrasenasCoinciden(): boolean {
    return Boolean(this.confirmarContrasena) && this.nuevaContrasena === this.confirmarContrasena;
  }

  toggleVentaMenu(): void {
    // En escritorio compacto el submenú no tiene espacio: primero abrimos el sidebar.
    if (this.sidebarColapsadoDesktop && !this.esMovilOTablet) {
      this.sidebarColapsadoDesktop = false;
      this.ventaMenuAbierto = true;
      return;
    }

    this.ventaMenuAbierto = !this.ventaMenuAbierto;
  }

  toggleSidebar(): void {
    if (this.esVendedor) {
      return;
    }

    if (this.esMovilOTablet) {
      this.sidebarMovilAbierto = !this.sidebarMovilAbierto;
      return;
    }

    this.sidebarColapsadoDesktop = !this.sidebarColapsadoDesktop;
  }

  toggleMenuUsuario(evento: MouseEvent): void {
    evento.stopPropagation();
    this.menuUsuarioAbierto = !this.menuUsuarioAbierto;
  }

  cerrarSidebarEnMovil(): void {
    if (this.esMovilOTablet) {
      this.sidebarMovilAbierto = false;
    }
  }

  irACambiarContrasena(): void {
    this.menuUsuarioAbierto = false;
    this.contrasenaActual = '';
    this.nuevaContrasena = '';
    this.confirmarContrasena = '';
    this.errorContrasena = '';
    this.mensajeContrasena = '';
    this.modalContrasenaAbierto = true;
  }

  cerrarModalContrasena(): void {
    if (!this.guardandoContrasena) {
      this.modalContrasenaAbierto = false;
    }
  }

  cambiarContrasena(): void {
    this.errorContrasena = '';
    this.mensajeContrasena = '';
    if (this.nuevaContrasena !== this.confirmarContrasena) {
      this.errorContrasena = 'Las contraseñas nuevas no coinciden.';
      return;
    }
    if (!contrasenaEsSegura(this.nuevaContrasena)) {
      this.errorContrasena = 'La contraseña debe cumplir todos los requisitos de seguridad.';
      return;
    }

    const token = this.sesionServicio.obtenerToken();
    const headers = new HttpHeaders({ Authorization: `Bearer ${token ?? ''}` });
    this.guardandoContrasena = true;
    this.http.put<{ message: string }>('/api/auth/change-password', {
      current_password: this.contrasenaActual,
      password: this.nuevaContrasena,
      password_confirmation: this.confirmarContrasena
    }, { headers }).subscribe({
      next: (respuesta) => {
        this.guardandoContrasena = false;
        this.mensajeContrasena = respuesta.message;
        this.contrasenaActual = '';
        this.nuevaContrasena = '';
        this.confirmarContrasena = '';
      },
      error: (error) => {
        this.guardandoContrasena = false;
        this.errorContrasena = error?.error?.message ?? 'No se pudo cambiar la contraseña.';
      }
    });
  }

  cerrarSesion(): void {
    this.menuUsuarioAbierto = false;
    this.autenticacionServicio.cerrarSesion().subscribe({
      next: () => this.router.navigate(['/ingresar']),
      error: () => this.router.navigate(['/ingresar'])
    });
  }

  private sincronizarMenuVenta(url: string): void {
    if (this.esRutaVenta(url)) {
      this.ventaMenuAbierto = true;
    }
  }

  private esRutaVenta(url: string): boolean {
    return url.includes('/privado/venta');
  }

  aceptarConfirmacion(): void {
    this.confirmacionServicio.aceptar();
  }

  actualizarTextoConfirmacion(valor: string): void {
    this.confirmacionServicio.actualizarTexto(valor);
  }

  get puedeAceptarConfirmacion(): boolean {
    const campo = this.confirmacionActiva()?.campoTexto;
    return !campo?.requerido || Boolean(this.textoConfirmacion().trim());
  }

  cancelarConfirmacion(): void {
    this.confirmacionServicio.cancelar();
  }

  private usuarioEsDelivery(): boolean {
    return this.sesionServicio.usuarioEsRol('delivery');
  }

  private usuarioEsVendedor(): boolean {
    return this.sesionServicio.usuarioEsRol('vendedor');
  }

  private redirigirDeliverySiCorresponde(url: string): void {
    if (!this.usuarioEsDelivery()) {
      return;
    }

    if (!url.includes('/privado/pedidos')) {
      void this.router.navigate(['/privado/pedidos'], { replaceUrl: true });
    }
  }

  private redirigirVendedorSiCorresponde(url: string): void {
    if (!this.usuarioEsVendedor()) {
      return;
    }

    const rutasPermitidas = [
      '/privado/proveedores',
      '/privado/venta',
      '/privado/pedidos',
      '/privado/otros-productos'
    ];

    if (!rutasPermitidas.some((ruta) => url.includes(ruta)) || url.includes('/privado/venta-registros')) {
      void this.router.navigate(['/privado/pedidos']);
    }
  }

}
