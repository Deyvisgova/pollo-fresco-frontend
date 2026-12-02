# Mapeo responsive del panel interno

## Criterio común

- Escritorio, más de 1180 px: menú lateral fijo y tablas completas.
- Tablet, de 701 a 1180 px: menú lateral superpuesto para liberar el contenido.
- Tablet y celular, hasta 1100 px: tablas administrativas convertidas en tarjetas con sus etiquetas.
- Celular, hasta 700/760 px según el módulo: formularios, filtros, botones y modales en una columna.

## Base compartida aplicada

- `privado-layout`: evita que el menú lateral reduzca y corte el área de trabajo en tablet.
- `tema-privado.css`: contrato único para las tablas con `tabla-movil-tarjetas`.
- Contenedores principales: `min-width: 0` y `max-width: 100%` para contener elementos anchos.
- Cambio de orientación: limpia el estado compacto del menú al entrar en modo tablet.

## Módulos internos mapeados

| Módulo | Vistas principales | Elementos sensibles |
| --- | --- | --- |
| Inicio | Resumen administrativo | tarjetas, gráficos y accesos |
| Proveedores | Control, entregas, pagos | 3 tablas, filtros, formularios y modales |
| Clientes | Control de clientes | tabla, búsqueda y modal |
| Venta | Emisión y registros | detalle de venta, cobro, tabla, filtros y notas SUNAT |
| Pedidos | Registro y gestión | tabla, formularios, cuentas, mapa y modales |
| Otros productos | Lotes, ventas diarias, productos | 5 tablas, selectores y modales |
| Usuarios | Administración | tabla, consulta y modal |
| Gastos | Registro y movimientos | paneles, formularios y modales |
| Página pública | CMS | menú, editores, productos, banners y biblioteca |
| Configuración | Empresa y parámetros | formularios, bloques y carga de archivos |
| Reportes | 7 reportes tabulares | menú de reportes, filtros, KPIs y 7 tablas |
| Mantenimiento | Respaldos y auditoría | acciones, programación y tabla |

## Inventario comprobado

- 15 rutas internas revisadas.
- 14 archivos con tablas administrativas.
- Todas las tablas usan la clase compartida `tabla-movil-tarjetas`.
- Todas las celdas de datos tienen `data-label`; las únicas excepciones son filas vacías con `colspan`, contempladas por el estilo común.

## Validación requerida

Comprobar visualmente cada módulo en 1366 px, 1024 px, 768 px, 430 px y 360 px. La compilación valida el código, pero la aceptación visual debe revisar desbordes, controles cortados, modales, scroll y acciones táctiles.
