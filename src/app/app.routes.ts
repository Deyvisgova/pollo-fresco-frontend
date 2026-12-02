import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'inicio' },
  {
    path: 'inicio',
    loadComponent: () => import('./diseno-publico/paginas/inicio/inicio').then(modulo => modulo.Inicio)
  },
  {
    path: 'nosotros',
    loadComponent: () => import('./diseno-publico/paginas/nosotros/nosotros').then(modulo => modulo.Nosotros)
  },
  {
    path: 'productos',
    loadComponent: () => import('./diseno-publico/paginas/productos/productos').then(modulo => modulo.Productos)
  },
  {
    path: 'ofertas',
    loadComponent: () => import('./diseno-publico/paginas/ofertas/ofertas').then(modulo => modulo.Ofertas)
  },
  {
    path: 'clientes',
    loadComponent: () => import('./diseno-publico/paginas/clientes/clientes').then(modulo => modulo.Clientes)
  },
  {
    path: 'contacto',
    loadComponent: () => import('./diseno-publico/paginas/contacto/contacto').then(modulo => modulo.Contacto)
  },
  {
    path: 'ingresar',
    loadComponent: () => import('./diseno-publico/paginas/ingresar/ingresar').then(modulo => modulo.Ingresar)
  },
  {
    path: 'recuperar-contrasena',
    loadComponent: () => import('./diseno-publico/paginas/recuperar-contrasena/recuperar-contrasena').then(modulo => modulo.RecuperarContrasena),
    data: { modo: 'solicitar' }
  },
  {
    path: 'restablecer-contrasena',
    loadComponent: () => import('./diseno-publico/paginas/recuperar-contrasena/recuperar-contrasena').then(modulo => modulo.RecuperarContrasena),
    data: { modo: 'restablecer' }
  },
  {
    path: 'privado',
    loadComponent: () => import('./privado/privado-layout/privado-layout').then(modulo => modulo.PrivadoLayout),
    loadChildren: () => import('./privado/privado.routes').then(modulo => modulo.PRIVADO_ROUTES)
  }
];

