import fs from 'node:fs';
import path from 'node:path';

const names = [
  'arrow-left', 'arrow-left-right', 'arrow-right', 'badge-check', 'banknote',
  'calendar-days', 'camera', 'chart-no-axes-combined', 'check', 'chevron-down',
  'chevron-left', 'chevron-right', 'circle-alert', 'circle-check', 'clipboard-list',
  'clock', 'credit-card', 'crosshair', 'database', 'database-backup', 'drumstick',
  'egg', 'ellipsis', 'eye', 'eye-off', 'gift', 'headset', 'home', 'image',
  'key-round', 'layout-dashboard', 'lock-keyhole', 'log-out', 'mail', 'mail-check',
  'map-pin', 'menu', 'message-circle', 'monitor', 'music', 'package', 'pen',
  'phone', 'power', 'search', 'settings', 'shield-check', 'shopping-bag',
  'shopping-cart', 'smartphone', 'snowflake', 'star', 'store', 'truck', 'user',
  'users', 'wallet', 'warehouse', 'x', 'sun', 'moon', 'trash-2',
  'house', 'shopping-basket', 'tags', 'message-square-quote', 'images',
  'save', 'send', 'upload', 'history',
  'user-plus', 'id-card', 'scan-search', 'pencil', 'rotate-ccw',
  // Vistas financieras, reportes y mantenimiento.
  'badge-dollar-sign', 'calendar-check', 'calendar-clock', 'calendar-range',
  'circle-dollar-sign', 'circle-plus', 'circle-x', 'cloud', 'cloud-check',
  'database-zap', 'download', 'factory', 'hand-coins', 'inbox', 'info',
  'landmark', 'lightbulb', 'link', 'list-ordered', 'package-check',
  'package-search', 'plus', 'receipt-text', 'refresh-cw', 'rows-3', 'scale',
  'shield-alert', 'tag', 'trending-up', 'triangle-alert', 'user-round-minus',
  'wallet-cards',
  // Iconos usados por flujos existentes que también deben preservarse.
  'ban', 'cloud-upload', 'file-check-2', 'file-code-2', 'file-down',
  'file-minus-2', 'file-plus-2', 'printer',
];

const iconDir = path.resolve('node_modules/lucide-static/icons');
const symbols = names.map((name) => {
  const source = fs.readFileSync(path.join(iconDir, `${name}.svg`), 'utf8');
  const body = source.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
  return `<symbol id="lucide-${name}" viewBox="0 0 24 24">${body}</symbol>`;
});

const output = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">${symbols.join('')}</svg>`;
const target = path.resolve('src/assets/lucide-sprite.svg');
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, output);
