# Sistema de diseño — Pollo Fresco

Fuente de verdad visual de la web pública. Pollo Fresco presenta productos frescos, disponibilidad y promociones para hogares y negocios. La conversión principal no es un carrito: el visitante revisa la oferta y coordina el pedido por WhatsApp. Nunca se inventan precios, stock, productos, fechas o testimonios.

## Principios

1. Claridad antes que decoración: contenido escaneable y una acción principal visible.
2. Pedido simple: producto u oferta → consulta → coordinación por WhatsApp.
3. Confianza comprobable: mostrar solo información real configurada.
4. Móvil primero: controles de 44 px, sin scroll horizontal y CTA amplias.
5. Movimiento con propósito: énfasis suave y respeto por `prefers-reduced-motion`.

## Identidad y color

| Rol | Token | Valor | Uso |
|---|---|---:|---|
| Marca | `--pf-color-brand` | `#0c3b2a` | Cabecera, pie y confianza |
| Marca profunda | `--pf-color-brand-strong` | `#072a1d` | Hero y contraste alto |
| Acción | `--pf-color-action` | `#c93f2b` | CTA comercial principal |
| Promoción | `--pf-color-promo` | `#f5c75f` | Ofertas, destacados y foco |
| Lienzo | `--pf-color-canvas` | `#fffdf8` | Fondo general |
| Superficie cálida | `--pf-color-surface-warm` | `#fff8eb` | Alternancia de secciones |
| Texto | `--pf-color-ink` | `#17261f` | Encabezados y texto principal |
| Secundario | `--pf-color-copy` | `#4e6057` | Párrafos y ayuda |

El dorado comunica promoción; no debe competir con todos los botones. El rojo se reserva para la acción comercial. Evitar degradados morados y vidrio decorativo.

## Tipografía

- Encabezados: **Alegreya**, editorial y cálida, servida localmente.
- Cuerpo e interfaz: **Aptos / Segoe UI**, legible y disponible en el sistema.
- Base: 16 px con altura de línea mínima 1.5.
- H1 hero: `clamp(3rem, 6.4vw, 6.4rem)`; H2: `clamp(2.25rem, 4.5vw, 4.4rem)`.
- Mayúsculas y tracking amplio solo en etiquetas breves.

## Espaciado y forma

- Escala: 4, 8, 12, 16, 24, 32, 48 y 64 px.
- Separación de secciones: `clamp(4rem, 7vw, 7rem)`.
- Radio de control 10 px; tarjeta 16 px; píldora 999 px.
- Preferir bordes suaves a sombras. No anidar tarjetas si espacio o divisores bastan.

## Componentes

- **Navegación:** verde y sticky; enlace activo claro; Ofertas en dorado con animación sutil; menú móvil de dos columnas y una debajo de 420 px.
- **Botones:** mínimo 48 px; acción comercial roja, WhatsApp verde y secundario transparente. Hover máximo de 2 px, sin alterar el tamaño de caja.
- **Tarjetas:** una idea o decisión por tarjeta; iconos Material Icons, no emojis decorativos.
- **Carrusel:** scroll snap, flechas en escritorio, swipe en móvil y puntos; controles con etiqueta accesible.
- **Formularios:** etiquetas visibles, error junto al campo y foco claro; el placeholder no sustituye la etiqueta.

## Responsive y accesibilidad

- Comprobar 375, 768, 1024 y 1440 px; contenido máximo recomendado de 1200 px.
- Contraste mínimo 4.5:1, foco visible de 3 px y objetivo táctil mínimo 44 × 44 px.
- CTA principales de ancho completo en móvil. Nada oculto por la cabecera sticky.
- Animar `transform` y `opacity` durante 160–450 ms; respetar movimiento reducido.

## Implementación

- Referencia de tokens para nuevas páginas: `src/styles/public-design-system.css`; los componentes actuales compilan los valores resueltos para respetar el presupuesto inicial de Angular.
- Exportación: `tokens.json` y `tokens.css` en esta carpeta.
- Usar variables `--pf-*` y evitar nuevos hexadecimales cuando exista un token.
- Stack: Angular 20. Mantener rutas lazy y no sumar dependencias para efectos ya resueltos con CSS o GSAP.

## Lista de entrega

- Teclado, foco y estados hover/active/disabled comprobados.
- Sin scroll horizontal; carrusel usable con flechas, swipe y puntos.
- Movimiento reducido respetado; textos y datos preservados.
- Build de producción aprobado.
