import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const ALIASES: Record<string, string> = {
  ac_unit: 'snowflake', arrow_back: 'arrow-left', arrow_forward: 'arrow-right',
  call: 'phone', chat: 'message-circle', check_circle: 'circle-check', clientes: 'users',
  chevron_left: 'chevron-left', chevron_right: 'chevron-right', close: 'x',
  configuracion: 'settings', egg_alt: 'egg', error_outline: 'circle-alert',
  admin: 'shield-check', cashier: 'shopping-cart', delivery: 'truck', vendor: 'shopping-cart',
  gastos: 'wallet', groups: 'users', inicio: 'layout-dashboard', inventory_2: 'package',
  local_shipping: 'truck', lock: 'lock-keyhole', lock_reset: 'key-round', mail: 'mail',
  mark_email_read: 'mail-check', pagina_publica: 'monitor', 'pagina-publica': 'monitor',
  password: 'key-round', pedidos: 'clipboard-list', person: 'user', place: 'map-pin',
  productos: 'package', proveedores: 'warehouse', redeem: 'gift',
  reportes: 'chart-no-axes-combined', restaurant: 'drumstick', salir: 'log-out',
  schedule: 'clock', shopping_bag: 'shopping-bag', storefront: 'store',
  support_agent: 'headset', usuarios: 'users', venta: 'shopping-cart',
  verified: 'badge-check', verified_user: 'shield-check', visibility: 'eye',
  visibility_off: 'eye-off',
};

@Component({
  selector: 'app-icon, app-icono-lucide',
  standalone: true,
  template: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
    stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"
    [attr.aria-hidden]="titulo() ? null : 'true'" role="img">
    @if (titulo()) { <title>{{ titulo() }}</title> }
    <use [attr.href]="referencia()"></use>
  </svg>`,
  styles: [`:host{display:inline-flex;width:1em;height:1em;flex:0 0 auto;color:inherit;vertical-align:-.125em}svg{display:block;width:100%;height:100%;overflow:visible}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconoLucideComponent {
  readonly name = input<string>('');
  readonly nombre = input<string>('');
  readonly titulo = input<string>('');
  readonly nombreResuelto = computed(() => {
    const nombre = this.name() || this.nombre();
    return ALIASES[nombre] ?? nombre;
  });
  readonly referencia = computed(() => `/assets/lucide-sprite.svg#lucide-${this.nombreResuelto()}`);
}
