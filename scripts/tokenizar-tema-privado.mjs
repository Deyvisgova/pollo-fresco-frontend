import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import postcss from 'postcss';

const raiz = resolve(import.meta.dirname, '..');
const carpetaPrivada = join(raiz, 'src', 'app', 'privado');
const carpetaCompartida = join(raiz, 'src', 'app', 'compartido');
const escribir = process.argv.includes('--write');
const patronColor = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{4}|[0-9a-f]{3})\b/gi;

function archivosCss(carpeta) {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap(entrada => {
    const ruta = join(carpeta, entrada.name);
    if (entrada.isDirectory()) return archivosCss(ruta);
    return extname(entrada.name) === '.css' && entrada.name !== 'tema-privado.css' ? [ruta] : [];
  });
}

function rgb(hex) {
  let limpio = hex.slice(1);
  if (limpio.length === 3 || limpio.length === 4) limpio = limpio.split('').map(valor => valor + valor).join('');
  if (limpio.length === 8) limpio = limpio.slice(0, 6);
  const numero = Number.parseInt(limpio, 16);
  return [(numero >> 16) & 255, (numero >> 8) & 255, numero & 255].map(valor => valor / 255);
}

function hsl(hex) {
  const [r, g, b] = rgb(hex);
  const maximo = Math.max(r, g, b);
  const minimo = Math.min(r, g, b);
  const luz = (maximo + minimo) / 2;
  const delta = maximo - minimo;
  if (delta === 0) return { tono: 0, saturacion: 0, luz };
  const saturacion = delta / (1 - Math.abs(2 * luz - 1));
  let tono = maximo === r ? ((g - b) / delta) % 6 : maximo === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  tono = Math.round(tono * 60);
  if (tono < 0) tono += 360;
  return { tono, saturacion, luz };
}

function semantica(selector) {
  const texto = selector.toLowerCase();
  if (/error|peligro|eliminar|quitar|cerrar|inactiv|vencid|rechaz|danger/.test(texto)) return 'danger';
  if (/pendiente|advertencia|warning|alerta|nota|saldo/.test(texto)) return 'warning';
  if (/activo|pagado|completo|success|correcto|abierto|cobrado|emitido|registrad|confirmad/.test(texto)) return 'success';
  if (/info|azul|consulta|ayuda/.test(texto)) return 'info';
  return '';
}

function familiaTono(tono) {
  if (tono < 18 || tono >= 340) return 'danger';
  if (tono < 72) return 'warning';
  if (tono < 185) return 'success';
  if (tono < 275) return 'info';
  return 'danger';
}

function tokenPara(propiedad, color, selector) {
  const { tono, saturacion, luz } = hsl(color);
  const contexto = `${selector} ${propiedad}`.toLowerCase();
  const rolSemantico = semantica(contexto);
  const fondo = /background|surface|fondo|soft|bg/.test(propiedad);
  const borde = /border|outline|line|box-shadow/.test(propiedad);
  const texto = /(^|-)color$|fill|stroke|ink|text|muted/.test(propiedad);

  if (/--(green|brand|primary|accent|focus)/.test(propiedad)) return 'var(--ui-accent)';
  if (/--sidebar-accent/.test(propiedad)) return 'var(--ui-accent)';
  if (/--verde/.test(propiedad)) return propiedad.includes('claro') || propiedad.endsWith('-50') || propiedad.endsWith('-100') ? 'var(--ui-accent-soft)' : 'var(--ui-accent)';
  if (/--(mint)/.test(propiedad)) return 'var(--ui-accent-soft)';
  if (/--(gold)/.test(propiedad)) return 'var(--ui-warning)';
  if (/--(muted|secondary)/.test(propiedad)) return 'var(--ui-text-muted)';
  if (/--(tinta)/.test(propiedad)) return 'var(--ui-text)';
  if (/--(ink|text-primary)/.test(propiedad)) return 'var(--ui-text)';
  if (/--(surface|card)/.test(propiedad)) return 'var(--ui-surface)';
  if (/--(soft|surface-muted)/.test(propiedad)) return 'var(--ui-surface-soft)';
  if (/--(line|border)/.test(propiedad)) return 'var(--ui-border)';
  if (/--(borde)/.test(propiedad)) return 'var(--ui-border)';

  if (fondo) {
    if (rolSemantico) return `var(--ui-${rolSemantico}-soft)`;
    if (luz >= .88) {
      if (saturacion < .1) return luz >= .975 ? 'var(--ui-surface)' : 'var(--ui-surface-soft)';
      const familia = familiaTono(tono);
      return `var(--ui-${familia === 'success' ? 'accent' : familia}-soft)`;
    }
    if (saturacion < .16) return luz < .32 ? 'var(--ui-surface-strong)' : 'var(--ui-surface-raised)';
    const familia = familiaTono(tono);
    return `var(--ui-${familia === 'success' ? 'accent-strong' : familia})`;
  }

  if (borde) {
    if (rolSemantico) return `var(--ui-${rolSemantico}-border)`;
    if (saturacion > .22) return `var(--ui-${familiaTono(tono)}-border)`;
    return luz > .55 ? 'var(--ui-border)' : 'var(--ui-border-strong)';
  }

  if (texto) {
    if (luz >= .88 && saturacion < .16) return 'var(--ui-on-accent)';
    if (rolSemantico) return `var(--ui-${rolSemantico})`;
    if (saturacion > .28) {
      const familia = familiaTono(tono);
      return `var(--ui-${familia === 'success' ? 'accent' : familia})`;
    }
    return luz < .42 ? 'var(--ui-text)' : 'var(--ui-text-muted)';
  }

  return null;
}

let reemplazos = 0;
let correccionesContraste = 0;
const pendientes = [];

function procesarArchivo(archivo, admiteRegla = () => true) {
  const original = readFileSync(archivo, 'utf8');
  const raizCss = postcss.parse(original, { from: archivo });
  raizCss.walkDecls(declaracion => {
    const selector = declaracion.parent?.selector ?? '';
    if (!admiteRegla(selector)) return;
    if (!patronColor.test(declaracion.value) || declaracion.value.includes('data:image')) {
      patronColor.lastIndex = 0;
      return;
    }
    patronColor.lastIndex = 0;
    declaracion.value = declaracion.value.replace(patronColor, color => {
      const token = tokenPara(declaracion.prop.toLowerCase(), color, selector);
      if (!token) {
        pendientes.push(`${archivo}:${declaracion.source?.start?.line ?? 0} ${declaracion.prop}:${color}`);
        return color;
      }
      reemplazos += 1;
      return token;
    });
  });
  raizCss.walkRules(regla => {
    const fondo = regla.nodes?.find(nodo => nodo.type === 'decl' && /^(background|background-color)$/.test(nodo.prop));
    const color = regla.nodes?.find(nodo => nodo.type === 'decl' && nodo.prop === 'color');
    if (!fondo || !color) return;
    const suaves = new Map([
      ['var(--ui-accent)', 'var(--ui-accent-soft)'],
      ['var(--ui-info)', 'var(--ui-info-soft)'],
      ['var(--ui-success)', 'var(--ui-success-soft)'],
      ['var(--ui-warning)', 'var(--ui-warning-soft)'],
      ['var(--ui-danger)', 'var(--ui-danger-soft)']
    ]);
    const suave = fondo.value === color.value ? suaves.get(fondo.value) : null;
    if (suave) {
      fondo.value = suave;
      correccionesContraste += 1;
    }
    if (color.value === 'var(--ui-on-accent)') {
      const fuertes = new Map([
        ['var(--ui-accent)', 'var(--ui-accent-strong)'],
        ['var(--ui-info)', 'var(--ui-info-strong)'],
        ['var(--ui-success)', 'var(--ui-success-strong)'],
        ['var(--ui-warning)', 'var(--ui-warning-strong)'],
        ['var(--ui-danger)', 'var(--ui-danger-strong)']
      ]);
      const fuerte = fuertes.get(fondo.value);
      if (fuerte) {
        fondo.value = fuerte;
        correccionesContraste += 1;
      }
    }
  });
  if (escribir) writeFileSync(archivo, raizCss.toString(), 'utf8');
}

for (const archivo of [...archivosCss(carpetaPrivada), ...archivosCss(carpetaCompartida)]) procesarArchivo(archivo);

const selectorPrivadoGlobal = /(app-privado|\.panel(?:__|-vendedor)|\.modal|\.cuenta-|\.delivery-|\.mapa-delivery|\.ruta-delivery|\.foto-frontis|\.cliente-|\.confirmacion-sistema|\.cobro|\.facturacion)/i;
procesarArchivo(join(raiz, 'src', 'styles.css'), selector => selectorPrivadoGlobal.test(selector));

console.log(JSON.stringify({ modo: escribir ? 'write' : 'check', reemplazos, correccionesContraste, pendientes }, null, 2));
if (!escribir && (reemplazos > 0 || correccionesContraste > 0)) process.exitCode = 1;
