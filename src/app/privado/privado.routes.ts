import { Routes } from '@angular/router';
import { PrivadoClientes } from './paginas/clientes/clientes';
import { PrivadoConfiguracion } from './paginas/configuracion/configuracion';
import { PrivadoGastos } from './paginas/gastos/gastos';
import { PrivadoInicio } from './paginas/inicio/inicio';
import { PrivadoOtrosProductos } from './paginas/otros-productos/otros-productos';
import { PrivadoOtrosProductosLotes } from './paginas/otros-productos/subpaginas/otros-productos-lotes';
import { PrivadoOtrosProductosProductos } from './paginas/otros-productos/subpaginas/otros-productos-productos';
import { PrivadoOtrosProductosVentasDiarias } from './paginas/otros-productos/subpaginas/otros-productos-ventas-diarias';
import { PrivadoPedidos } from './paginas/pedidos/pedidos';
import { PaginaPublicaAdmin } from './paginas/pagina-publica/pagina-publica';
import { PrivadoProveedores } from './paginas/proveedores/proveedores';
import { PrivadoProveedoresCrud } from './paginas/proveedores/subpaginas/proveedores-crud';
import { PrivadoProveedoresPagos } from './paginas/proveedores/subpaginas/proveedores-pagos';
import { PrivadoProveedoresRegistros } from './paginas/proveedores/subpaginas/proveedores-registros';
import { PrivadoReportes } from './paginas/reportes/reportes';
import { PrivadoUsuarios } from './paginas/usuarios/usuarios';
import { PrivadoVenta } from './paginas/venta/venta';
import { PrivadoVentaRegistros } from './paginas/venta/subpaginas/venta-registros';

export const PRIVADO_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'inicio' },
  { path: 'inicio', component: PrivadoInicio },
  {
    path: 'proveedores',
    component: PrivadoProveedores,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'crud' },
      { path: 'crud', component: PrivadoProveedoresCrud },
      { path: 'registros', component: PrivadoProveedoresRegistros },
      { path: 'pagos', component: PrivadoProveedoresPagos }
    ]
  },
  {
    path: 'clientes',
    component: PrivadoClientes,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'crud' },
      {
        path: 'crud',
        loadComponent: () => import('./paginas/clientes/subpaginas/clientes-crud').then(modulo => modulo.PrivadoClientesCrud)
      }
    ]
  },
  { path: 'venta', component: PrivadoVenta },
  { path: 'venta-registros', component: PrivadoVentaRegistros },
  { path: 'pedidos', component: PrivadoPedidos },
  {
    path: 'otros-productos',
    component: PrivadoOtrosProductos,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'lotes' },
      { path: 'lotes', component: PrivadoOtrosProductosLotes },
      { path: 'ventas-diarias', component: PrivadoOtrosProductosVentasDiarias },
      { path: 'productos', component: PrivadoOtrosProductosProductos }
    ]
  },
  { path: 'usuarios', component: PrivadoUsuarios },
  { path: 'gastos', component: PrivadoGastos },
  { path: 'configuracion', component: PrivadoConfiguracion },
  { path: 'pagina-publica', component: PaginaPublicaAdmin },
  { path: 'reportes', component: PrivadoReportes },
  {
    path: 'mantenimiento',
    loadComponent: () => import('./paginas/mantenimiento/mantenimiento').then(modulo => modulo.PrivadoMantenimiento)
  }
];

