import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const origin = process.env.TEMA_TEST_ORIGIN || 'http://localhost:4200';
const port = 9333;
const profile = mkdtempSync(join(tmpdir(), 'pollo-fresco-tema-e2e-'));
const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'
], { stdio: 'ignore', windowsHide: true });

let socket;
let nextId = 0;
const pending = new Map();
const consoleErrors = [];
const apiRequests = [];
const checks = [];
const assert = (ok, message) => { if (!ok) throw new Error(message); checks.push(message); };
const pause = ms => delay(ms);
const contenidoPublico = {
  titulo_portada: 'Pollo fresco', descripcion_portada: '', imagen_inicio_url: '',
  inicio_bloques: {
    confianza: Array.from({ length: 4 }, () => ({ titulo: "Atención", detalle: "Diaria" })),
    presentacion: { etiqueta: '', texto_apoyo: '', nota_superior: '', nota_principal: '' },
    catalogo: { etiqueta: '', titulo: '', descripcion: '', lineas: Array.from({ length: 3 }, () => ({ etiqueta: "Línea", titulo: "Producto", descripcion: "Disponible" })) },
    proceso: { etiqueta: '', titulo: '', descripcion: '', pasos: Array.from({ length: 3 }, () => ({ titulo: "Paso", descripcion: "Prueba" })) },
    razones: { etiqueta: '', titulo: '', items: Array.from({ length: 3 }, () => ({ titulo: "Razón", descripcion: "Prueba" })) }, cierre: { etiqueta: '', titulo: '' }
  },
  productos_catalogo: [], ofertas: [], slides: [], banner_nosotros_url: '', banner_productos_url: '', banner_ofertas_url: '', banner_clientes_url: '', banner_contacto_url: '',
  titulo_nosotros: '', descripcion_nosotros: '', mision: '', vision: '', valores: '', titulo_productos: '', descripcion_productos: '',
  titulo_clientes: '', descripcion_clientes: '', testimonios: [], logos_clientes: [], titulo_contacto: '', descripcion_contacto: '',
  descripcion_footer: '', direccion: '', horario: '', telefono: '', whatsapp: '', correo: '', facebook_url: '', instagram_url: '',
  tiktok_url: '', mostrar_nosotros: true, mostrar_contacto: true
};

try {
  let version;
  for (let i = 0; i < 80; i++) {
    try { version = await fetch('http://127.0.0.1:' + port + '/json/version').then(r => r.json()); break; }
    catch { await pause(250); }
  }
  assert(Boolean(version), 'Chrome DevTools se inició en modo headless');
  const targets = await fetch('http://127.0.0.1:' + port + '/json').then(r => r.json());
  const target = targets.find(item => item.type === 'page');
  assert(Boolean(target?.webSocketDebuggerUrl), 'Chrome abrió una pestaña de prueba');
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  socket.addEventListener('message', event => {
    const data = JSON.parse(event.data);
    if (data.method === 'Runtime.consoleAPICalled' && data.params.type === 'error') {
      consoleErrors.push(data.params.args.map(x => x.value || x.description || '').join(' '));
    }
    if (data.method === 'Runtime.exceptionThrown') consoleErrors.push(data.params.exceptionDetails.text);
if (data.method === 'Fetch.requestPaused') {
      const request = data.params.request;
      apiRequests.push({ url: request.url, method: request.method });
      const pathname = new URL(request.url).pathname;
      let body = '{}';
      if (pathname.endsWith('/configuracion/empresa')) body = JSON.stringify({ nombre_empresa: 'Pollo Fresco', logo_url: null });
      else if (pathname.includes('/reportes/inicio')) body = JSON.stringify({ indicadores: {}, ventas_diarias: [], productos_mas_vendidos: [{ producto: 'Huevos', cantidad: 30, total: 13 }], stock_bajo: [], mayores_deudores: [], delivery: [], distribucion: [] });
      else if (pathname === '/api/mantenimiento') body = JSON.stringify({ respaldos: [], auditoria: [], programacion: {}, google_drive: { disponible: false, configurado: false, conectado: false, carpeta_id: '', carpeta_nombre: 'Respaldos Pollo Fresco', ultima_sincronizacion: null, ultimo_archivo: null, ultimo_error: null, mensaje: 'Pendiente de configuración.' } });
      else if (pathname === '/api/proveedores') body = JSON.stringify([{ proveedor_id: 1, nombre_empresa: 'Proveedor de prueba', ruc: '20000000001', telefono: '999000001', direccion: 'Av. Principal', activo: true }]);
      else if (pathname === '/api/clientes') body = JSON.stringify([{ cliente_id: 1, nombre_empresa: 'Avícola Moyobamba', nombres: '', apellidos: '', ruc: '20494100186', dni: '', celular: '', direccion: 'Jr. Coronel Secada 281', direccion_fiscal: '', referencias: '', activo: true, creado_en: '2026-11-28T12:00:00', actualizado_en: '2026-11-28T12:00:00' }]);
      else if (pathname === '/api/pagina-publica') body = JSON.stringify(contenidoPublico);
      else if (pathname === '/api/cms/pagina-publica') body = JSON.stringify({ borrador: contenidoPublico, publicado: contenidoPublico, versiones: [], multimedia: [], ofertas: [], catalogo_publico: [], tiene_cambios: false });
      else if (request.method === 'GET') body = '[]';
      send('Fetch.fulfillRequest', { requestId: data.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json; charset=utf-8' }], body: Buffer.from(body).toString('base64') }).catch(error => consoleErrors.push(error.message));
    }
    if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(new Error(data.error.message)); else resolve(data.result);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result?.value;
  };
  const waitFor = async expression => {
    for (let i = 0; i < 80; i++) {
      if (await evaluate(expression)) return;
      await pause(250);
    }
    throw new Error('Timeout esperando: ' + expression);
  };
  const navigate = async path => {
    await send('Page.navigate', { url: origin + path });
    await waitFor('!!document.querySelector(".panel") && !!document.querySelector(".panel__tema-futuro")');
    await pause(250);
  };
  const navigatePublic = async path => {
    await send('Page.navigate', { url: origin + path });
    await waitFor('!!document.querySelector("app-root") && !document.querySelector(".panel")');
    await pause(250);
  };
  const esSuperficieOscura = selector => evaluate(`(() => {
    let elemento = document.querySelector(${JSON.stringify(selector)});
    while (elemento) {
      const match = getComputedStyle(elemento).backgroundColor.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?/);
      if (match && Number(match[4] ?? 1) >= .8) return (.2126 * Number(match[1]) + .7152 * Number(match[2]) + .0722 * Number(match[3])) < 105;
      elemento = elemento.parentElement;
    }
    return false;
  })()`);

  await send('Runtime.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: origin + '/api/*', requestStage: 'Request' }] });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `sessionStorage.setItem("usuario_actual", JSON.stringify({id:1,name:"Prueba",usuario:"prueba",email:"prueba@example.test",role:"admin"})); sessionStorage.setItem("token_api","e2e-token"); sessionStorage.setItem("token_expira_en", String(Date.now() + 3600000));` });
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 950, deviceScaleFactor: 1, mobile: false });
  await navigate('/privado/inicio');
  assert(await evaluate('document.querySelector(".panel").dataset.tema === "claro"'), 'La ruta privada inicia clara por defecto');
  await evaluate('document.querySelector(".panel__tema-futuro").click()');
  await waitFor('document.querySelector(".panel").dataset.tema === "oscuro"');
  assert(await evaluate('document.body.classList.contains("tema-privado-oscuro")'), 'El body recibe clase oscura dentro de privado');
  assert(await evaluate('document.querySelector(".panel__tema-futuro").getAttribute("aria-pressed") === "true"'), 'El botón comunica estado accesible');
  assert(await evaluate('document.querySelector(".panel__tema-futuro").getAttribute("aria-label") === "Cambiar a modo día"'), 'El nombre accesible indica la acción siguiente');
  const fondoPanel = await evaluate('getComputedStyle(document.querySelector("#panel-privado")).backgroundColor');
  assert(fondoPanel === 'rgb(28, 43, 59)', 'El fondo del panel usa el azul gris de referencia: ' + fondoPanel);
  await waitFor('document.querySelector(".inicio-ejecutivo .acciones__grid > a")?.getAnimations().length === 0');
  const fondosInicio = await evaluate(`['.panel__contenido', '.inicio-ejecutivo .acciones', '.inicio-ejecutivo .acciones__grid > a']
    .map(selector => getComputedStyle(document.querySelector(selector)).backgroundColor)`);
  assert(new Set(fondosInicio).size === 3 && fondosInicio[2] === 'rgb(48, 71, 94)',
    'Inicio distingue el fondo, las secciones y los accesos en modo noche: ' + fondosInicio.join(' / '));
  await waitFor('!!document.querySelector(".inicio-ejecutivo .productos__grid article strong")');
  assert(await evaluate(`Array.from(document.querySelectorAll('.inicio-ejecutivo .productos__grid article strong'))
    .every(elemento => getComputedStyle(elemento).color === getComputedStyle(document.querySelector('#panel-privado')).color)`),
    'Los productos y sus importes usan el texto del panel privado');
  await send('Page.reload');
  await waitFor('document.querySelector(".panel")?.dataset.tema === "oscuro"');
  assert(await evaluate('localStorage.getItem("pollo-fresco-private-theme") === "oscuro"'), 'La elección sobrevive a recargar');
  await waitFor('!!document.querySelector(".panel__tema-futuro")');
  await evaluate('document.querySelector(".panel__tema-futuro").click()');
  await waitFor('document.querySelector(".panel").dataset.tema === "claro"');
  assert(await evaluate('!document.body.classList.contains("tema-privado-oscuro")'), 'El botón vuelve a modo claro');
  await waitFor('!!document.querySelector(".panel__tema-futuro")');
  await evaluate('document.querySelector(".panel__tema-futuro").click()');
  await waitFor('document.querySelector(".panel").dataset.tema === "oscuro"');

  await waitFor('!!document.querySelector(".panel__usuario-trigger")');
  await evaluate('document.querySelector(".panel__usuario-trigger").click()');
  await waitFor('!!document.querySelector(".panel__usuario-menu")');
  assert(await esSuperficieOscura('.panel__usuario-menu'), 'El menú de usuario consume una superficie oscura global');
  await evaluate('document.querySelector(".panel__usuario-item").click()');
  await waitFor('!!document.querySelector(".modal-contrasena__panel")');
  assert(await esSuperficieOscura('.modal-contrasena__panel'), 'El modal de cuenta consume una superficie oscura global');
  await evaluate('document.querySelector(".modal-contrasena__fondo").click()');
  await evaluate('const menu=document.createElement("div"); menu.className="select-bonito__menu"; document.body.append(menu)');
  assert(await esSuperficieOscura('.select-bonito__menu'), 'El portal de opciones consume los tokens oscuros globales');
  await evaluate('document.querySelector(".select-bonito__menu").remove()');

  await navigate('/privado/clientes/crud');
  await waitFor('!!document.querySelector(".panel__rutas table thead th")');
  const tablaColor = await evaluate('getComputedStyle(document.querySelector(".panel__rutas table thead th")).color');
  const tablaDetalle = await evaluate('(()=>{const e=document.querySelector(".panel__rutas table thead th");const rules=Array.from(document.styleSheets).flatMap(s=>{try{return Array.from(s.cssRules)}catch{return []}}).filter(r=>r.selectorText&&r.style&&r.style.getPropertyValue("color")&&r.selectorText.includes("table")).filter(r=>{try{return e.matches(r.selectorText)}catch{return false}}).map(r=>({selector:r.selectorText,color:r.style.getPropertyValue("color"),important:r.style.getPropertyPriority("color")}));return {color:getComputedStyle(e).color,inline:e.getAttribute("style"),clase:e.className,token:getComputedStyle(document.querySelector(".panel")).getPropertyValue("--priv-texto"),rules}})()');
  assert(tablaColor === "rgb(233, 238, 247)", "La tabla de Clientes usa texto legible en tema oscuro: " + JSON.stringify(tablaDetalle));

  await navigate('/privado/otros-productos/productos');
  await evaluate(`Array.from(document.querySelectorAll('button')).find(boton => boton.textContent.includes('Nuevo producto'))?.click()`);
  await waitFor('!!document.querySelector(".modal__contenido--producto")');
  const modalProducto = await evaluate(`(() => { const modal=document.querySelector('.modal__contenido--producto'),grid=modal.querySelector('.modal__grid'); return {alto:modal.getBoundingClientRect().height,columnas:getComputedStyle(grid).gridTemplateColumns,selectores:modal.querySelectorAll('.select-bonito').length}; })()`);
  assert(modalProducto.alto < 320 && modalProducto.selectores === 2 && modalProducto.columnas.split(' ').length === 3, 'Nuevo producto compacto con selectores personalizados: ' + JSON.stringify(modalProducto));
  await evaluate(`document.querySelector('.modal__encabezado .boton--texto')?.click()`);

  await navigate('/privado/otros-productos/lotes');
  await evaluate(`Array.from(document.querySelectorAll('button')).find(boton => boton.textContent.includes('Nuevo lote'))?.click()`);
  await waitFor('!!document.querySelector(".modal__contenido--lote")');
  await waitFor('document.querySelector(".modal__contenido--lote").getAnimations().length === 0');
  const modalLote = await evaluate(`(() => {
    const modal = document.querySelector('.modal__contenido--lote');
    const rect = modal.getBoundingClientRect();
    const columnas = selector => getComputedStyle(modal.querySelector(selector)).gridTemplateColumns.split(' ').length;
    return {
      cabe: rect.top >= 0 && rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth,
      alto: rect.height, altoDisponible: innerHeight - 32,
      datos: columnas('.modal__grid--datos'), selectores: columnas('.modal__selectores'), valores: columnas('.modal__grid--valores')
    };
  })()`);
  assert(modalLote.cabe && modalLote.alto > 0 && modalLote.alto <= modalLote.altoDisponible &&
    modalLote.datos === 3 && modalLote.selectores === 2 && modalLote.valores === 3,
    'Nuevo lote cabe en pantalla y conserva sus columnas: ' + JSON.stringify(modalLote));
  await evaluate(`document.querySelector('.selector-producto__boton').click()`);
  await waitFor('document.querySelector(".modal__contenido--lote .selector-producto__menu")?.getAnimations().length === 0');
  const menuProducto = await evaluate(`(() => {
    const cuerpo = document.querySelector('.modal__contenido--lote .modal__cuerpo').getBoundingClientRect();
    const boton = document.querySelector('.selector-producto__boton').getBoundingClientRect();
    const menu = document.querySelector('.selector-producto__menu').getBoundingClientRect();
    return {
      dentro: menu.top >= cuerpo.top && menu.bottom <= cuerpo.bottom && menu.left >= cuerpo.left && menu.right <= cuerpo.right,
      sinSolapar: menu.bottom <= boton.top || menu.top >= boton.bottom, alto: menu.height
    };
  })()`);
  assert(menuProducto.dentro && menuProducto.sinSolapar && menuProducto.alto > 0 && menuProducto.alto <= 230,
    'Selector de productos completo y sin recortes: ' + JSON.stringify(menuProducto));
  for (const selector of ['.modal__encabezado', '.modal__seccion', '.selector-producto__boton', '.selector-producto__menu', '.modal__acciones']) {
    assert(await esSuperficieOscura('.modal__contenido--lote ' + selector), 'Nuevo lote usa el tema oscuro en ' + selector);
  }
  await evaluate(`document.querySelector('.modal__contenido--lote .modal__cerrar').click()`);

  const rutas = [
    '/privado/inicio', '/privado/pedidos', '/privado/clientes/crud', '/privado/venta', '/privado/venta-registros',
    '/privado/reportes', '/privado/gastos', '/privado/proveedores/crud', '/privado/proveedores/registros',
    '/privado/proveedores/pagos', '/privado/usuarios', '/privado/otros-productos/lotes',
    '/privado/otros-productos/ventas-diarias', '/privado/otros-productos/productos', '/privado/configuracion',
    '/privado/pagina-publica', '/privado/mantenimiento'
  ];
  for (const ruta of rutas) {
    await navigate(ruta);
    assert(await evaluate('document.querySelector(".panel").dataset.tema === "oscuro" && document.body.classList.contains("tema-privado-oscuro")'), 'Tema persistente: ' + ruta);
    await evaluate('document.querySelector(".panel__tema-futuro").click()');
    await waitFor('document.querySelector("#panel-privado").dataset.tema === "claro" && !document.body.classList.contains("tema-privado-oscuro")');
    assert(await evaluate('getComputedStyle(document.querySelector("#panel-privado")).backgroundColor === "rgb(245, 247, 251)"') &&
      !(await esSuperficieOscura('.panel__contenido')), 'Modo claro en ' + ruta);
    await evaluate('document.querySelector(".panel__tema-futuro").click()');
    await waitFor('document.querySelector("#panel-privado").dataset.tema === "oscuro" && document.body.classList.contains("tema-privado-oscuro")');
    await pause(250);
    assert(await esSuperficieOscura('.panel__contenido'), 'Vuelta al modo oscuro en ' + ruta);
    if (ruta === '/privado/clientes/crud' || ruta === '/privado/proveedores/crud') {
      const estilos = await evaluate(`(() => {
        const buscar = document.querySelector('.clientes-buscador, .buscador-proveedor');
        const tabla = document.querySelector('.tabla-movil-tarjetas');
        const fondo = nodo => getComputedStyle(nodo).backgroundColor;
        return {
          listado: fondo(tabla.closest('section')),
          cabecera: fondo(tabla.querySelector('thead th')),
          fila: fondo(tabla.querySelector('tbody .celda-principal')),
          buscador: fondo(buscar),
          entrada: fondo(buscar.querySelector('input'))
        };
      })()`);
      assert(estilos.listado === 'rgb(33, 51, 71)' && estilos.cabecera === 'rgb(48, 71, 94)' && estilos.fila === 'rgb(39, 60, 80)',
        'Fondo, cabecera y fila usan la paleta compartida en ' + ruta + ' ' + JSON.stringify(estilos));
      assert(estilos.buscador === 'rgb(27, 44, 62)' && estilos.entrada === 'rgba(0, 0, 0, 0)',
        'Buscador sin doble fondo en ' + ruta + ' ' + JSON.stringify(estilos));
    }
    const superficiesBlancas = await evaluate(`(() => Array.from(document.querySelectorAll('#panel-privado .panel__rutas *')).filter(elemento => {
      if (elemento.matches('img,video,canvas,.preview,.banner img,.biblioteca img,.biblioteca video,.logo > div')) return false;
      const estilo = getComputedStyle(elemento); const rect = elemento.getBoundingClientRect();
      if (estilo.display === 'none' || estilo.visibility === 'hidden' || rect.width < 2 || rect.height < 2) return false;
      const match = estilo.backgroundColor.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
      if (!match || Number(match[4] ?? 1) < .8) return false;
      return Number(match[1]) > 225 && Number(match[2]) > 225 && Number(match[3]) > 225;
    }).slice(0, 12).map(elemento => ({tag: elemento.tagName, clase: elemento.className, padre: elemento.parentElement?.className ?? '', abuelo: elemento.parentElement?.parentElement?.className ?? '', html: elemento.outerHTML.slice(0, 180), fondo: getComputedStyle(elemento).backgroundColor})))()`);
    assert(superficiesBlancas.length === 0, 'Sin superficies blancas en modo oscuro: ' + ruta + ' ' + JSON.stringify(superficiesBlancas));
    const pseudoClaros = await evaluate(`(() => Array.from(document.querySelectorAll('#panel-privado .panel__rutas *')).flatMap(elemento => ['::before','::after'].map(pseudo => ({elemento,pseudo,estilo:getComputedStyle(elemento,pseudo)}))).filter(item => {
      const {estilo,elemento} = item; const rect = elemento.getBoundingClientRect();
      if (!estilo.content || estilo.content === 'none' || estilo.display === 'none' || rect.width < 2 || rect.height < 2) return false;
      const match = estilo.backgroundColor.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
      return !!match && Number(match[4] ?? 1) >= .8 && Number(match[1]) > 225 && Number(match[2]) > 225 && Number(match[3]) > 225;
    }).slice(0,8).map(item => ({tag:item.elemento.tagName,clase:item.elemento.className,pseudo:item.pseudo,fondo:item.estilo.backgroundColor})))()`);
    assert(pseudoClaros.length === 0, 'Sin decoraciones blancas heredadas: ' + ruta + ' ' + JSON.stringify(pseudoClaros));
    const contrastesBajos = await evaluate(`(() => {
      const rgb = valor => { const m=valor.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?/); return m ? [Number(m[1]),Number(m[2]),Number(m[3]),Number(m[4]??1)] : null; };
      const lum = color => { const c=color.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}); return .2126*c[0]+.7152*c[1]+.0722*c[2]; };
      const fondo = elemento => { let actual=elemento; while(actual){const c=rgb(getComputedStyle(actual).backgroundColor);if(c&&c[3]>=.8)return c;actual=actual.parentElement;}return rgb(getComputedStyle(document.body).backgroundColor); };
      return Array.from(document.querySelectorAll('#panel-privado .panel__rutas *')).filter(elemento=>{
        const estilo=getComputedStyle(elemento), rect=elemento.getBoundingClientRect();
        if(estilo.display==='none'||estilo.visibility==='hidden'||rect.width<2||rect.height<2)return false;
        const texto=Array.from(elemento.childNodes).filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim() || (elemento.matches('input,textarea')?elemento.value:'');
        if(!texto)return false;
        const frente=rgb(estilo.color), atras=fondo(elemento); if(!frente)return false;
        const a=lum(frente), b=lum(atras), ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
        const grande=parseFloat(estilo.fontSize)>=18 || (parseFloat(estilo.fontSize)>=14 && Number(estilo.fontWeight)>=700);
        return ratio < (grande ? 3 : 4.2);
      }).slice(0,10).map(e=>({tag:e.tagName,clase:e.className,texto:(e.textContent||e.value||'').trim().slice(0,70),color:getComputedStyle(e).color,fondo:fondo(e).slice(0,3)}));
    })()`);
    assert(contrastesBajos.length === 0, 'Texto legible con contraste global: ' + ruta + ' ' + JSON.stringify(contrastesBajos));
  }

  await navigate('/privado/proveedores/crud');
  await evaluate(`Array.from(document.querySelectorAll('button')).find(boton => boton.textContent.includes('Nuevo proveedor'))?.click()`);
  await waitFor('!!document.querySelector(".modal-contenido .proveedor-modal__cuerpo")');
  for (const selector of ['.modal-contenido', '.proveedor-modal__cuerpo', '.consulta-documento', '.proveedor-modal__pie', '.proveedor-formulario input']) {
    const fondo = await evaluate(`getComputedStyle(document.querySelector(${JSON.stringify(selector)})).backgroundColor`);
    assert(await esSuperficieOscura(selector), 'Subsuperficie global oscura ' + selector + ': ' + fondo);
  }

  assert(await evaluate('document.body.classList.contains("tema-privado-oscuro")'), 'La marca de tema está sincronizada antes de abrir overlays');
  await evaluate('window.Swal.fire({title:"Prueba de tema",text:"Overlay de SweetAlert",showConfirmButton:true,timer:1500})');
  await waitFor('!!document.querySelector(".swal2-popup")');
  const swalDetalle = await evaluate('(()=>{const e=document.querySelector(".swal2-popup");const rules=Array.from(document.styleSheets).flatMap(s=>{try{return Array.from(s.cssRules)}catch{return []}}).filter(r=>r.selectorText&&r.style&&r.style.getPropertyValue("background")&&r.selectorText.includes("swal2-popup")).filter(r=>{try{return e.matches(r.selectorText)}catch{return false}}).map(r=>({selector:r.selectorText,bg:r.style.getPropertyValue("background"),important:r.style.getPropertyPriority("background")}));return {bg:getComputedStyle(e).backgroundColor,inline:e.getAttribute("style"),path:location.pathname,body:document.body.className,html:document.documentElement.className,bodyData:document.body.getAttribute("data-tema-privado"),htmlData:document.documentElement.getAttribute("data-tema-privado"),rules}})()');
  assert(swalDetalle.bg === "rgb(48, 71, 94)", "SweetAlert2 usa la superficie azul oscura: " + JSON.stringify(swalDetalle));



  const validarTablas = async (ruta, nombre, ancho) => {
    const tablas = await evaluate(`Array.from(document.querySelectorAll('.tabla-movil-tarjetas')).map(tabla => ({
      display: getComputedStyle(tabla).display,
      minWidth: getComputedStyle(tabla).minWidth,
      thead: tabla.tHead ? getComputedStyle(tabla.tHead).display : null,
      contenedorDesborda: tabla.parentElement.scrollWidth > tabla.parentElement.clientWidth + 1
    }))`);
    const detalle = nombre + ': ' + ruta + ' ' + JSON.stringify(tablas);
    if (ancho <= 1100) {
      assert(tablas.every(tabla => tabla.display === 'block' && tabla.minWidth === '0px' && tabla.thead === 'none' && !tabla.contenedorDesborda),
        'Tablas convertidas en tarjetas en ' + detalle);
    } else {
      assert(tablas.every(tabla => tabla.display === 'table' && tabla.thead !== 'none'), 'Tablas normales en ' + detalle);
    }
  };

  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  for (const ruta of rutas) {
    await navigate(ruta);
    const overflow = await evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth + 1');
    assert(!overflow, 'Sin desbordamiento horizontal móvil: ' + ruta);
    await validarTablas(ruta, 'móvil', 390);
    if (ruta === '/privado/clientes/crud') {
      const nombreMovil = await evaluate(`(() => { const nombre=document.querySelector('.cliente-identidad strong'),celda=document.querySelector('.celda-principal'),avatar=document.querySelector('td.celda-avatar'); if(!nombre||!celda||!avatar)return null; const estilo=getComputedStyle(nombre),rect=nombre.getBoundingClientRect(); return {texto:nombre.textContent.trim(),display:estilo.display,visibility:estilo.visibility,opacity:estilo.opacity,color:estilo.color,width:rect.width,height:rect.height,celdaDisplay:getComputedStyle(celda).display,avatarPosition:getComputedStyle(avatar).position,avatarWidth:avatar.getBoundingClientRect().width}; })()`);
      assert(nombreMovil?.texto === 'Avícola Moyobamba' && nombreMovil.height > 0 && nombreMovil.visibility === 'visible' && nombreMovil.opacity !== '0' && nombreMovil.celdaDisplay === 'block' && nombreMovil.avatarPosition === 'absolute' && nombreMovil.avatarWidth === 38, 'Nombre del cliente visible en su cabecera móvil: ' + JSON.stringify(nombreMovil));
    }
  }

  const vistasGrandes = [
    ['tablet', 768, 1024],
    ['laptop', 1366, 768],
    ['PC', 1920, 1080]
  ];
  for (const [nombre, width, height] of vistasGrandes) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    for (const ruta of rutas) {
      await navigate(ruta);
      const diagnosticoAncho = await evaluate(`(() => { const limite=document.documentElement.clientWidth; return {documento:document.documentElement.scrollWidth,limite,elementos:Array.from(document.querySelectorAll('body *')).map(elemento=>({elemento,rect:elemento.getBoundingClientRect()})).filter(item=>item.rect.right>limite+1||item.rect.left<-1).slice(0,8).map(item=>({tag:item.elemento.tagName,clase:item.elemento.className,right:Math.round(item.rect.right),left:Math.round(item.rect.left),width:Math.round(item.rect.width),scrollWidth:item.elemento.scrollWidth,clientWidth:item.elemento.clientWidth}))}; })()`);
      assert(diagnosticoAncho.documento <= diagnosticoAncho.limite + 1, 'Sin desbordamiento horizontal en ' + nombre + ': ' + ruta + ' ' + JSON.stringify(diagnosticoAncho));
      await validarTablas(ruta, nombre, width);
    }
  }

  const rutasPublicas = ['/inicio', '/nosotros', '/productos', '/ofertas', '/clientes', '/contacto', '/ingresar'];
  for (const [nombre, width, height] of [['móvil', 390, 844], ['tablet', 768, 1024], ['laptop', 1366, 768], ['PC', 1920, 1080]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: nombre === 'móvil' });
    for (const ruta of rutasPublicas) {
      await navigatePublic(ruta);
      assert(await evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1'), 'Página pública sin desbordamiento en ' + nombre + ': ' + ruta);
    }
  }

  await navigatePublic('/inicio');
  assert(await evaluate('!document.querySelector(".panel") && !document.body.classList.contains("tema-privado-oscuro")'), 'La página pública no hereda atributo/clase de tema oscuro');
  assert(!(await esSuperficieOscura('body')), 'La página pública conserva fondo claro');
  assert(consoleErrors.length === 0, 'Consola sin errores (' + consoleErrors.length + ')');
  console.log(JSON.stringify({ passed: checks.length, checks }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ failed: error.message, checks: checks.slice(-24), consoleErrors, apiRequestCount: apiRequests.length }, null, 2));
  process.exitCode = 1;
} finally {
  try { socket?.close(); } catch {}
  if (chrome.exitCode === null) {
    chrome.kill();
    await new Promise(resolve => chrome.once('exit', resolve));
  }
  if (profile.startsWith(tmpdir())) {
    for (let attempt = 0; attempt < 8; attempt++) {
      try { rmSync(profile, { recursive: true, force: true }); break; }
      catch { await pause(250); }
    }
  }
}
