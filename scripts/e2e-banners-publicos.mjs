import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = process.cwd();
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const requestedPort = Number(process.env.BANNERS_TEST_PORT || 0);
const routes = [
  ['/nosotros', '.pagina-banner img'],
  ['/productos', '.pagina-banner img'],
  ['/clientes', '.pagina-banner img'],
  ['/contacto', '.contacto__banner img'],
  ['/ofertas', '.ofertas__portada img'],
];
const viewports = [
  ['escritorio', 1440, 900],
  ['móvil', 390, 844],
];
const consoleErrors = [];
const legacyBannerRequests = [];
const pending = new Map();
let server;
let chrome;
let socket;
let profile;
let serverOutput = '';
let serverError;
let commandId = 0;

async function allocatePort() {
  const reservation = net.createServer();
  await new Promise((resolvePromise, rejectPromise) => {
    reservation.once('error', rejectPromise);
    reservation.listen(0, '127.0.0.1', resolvePromise);
  });
  const port = reservation.address().port;
  await new Promise((resolvePromise, rejectPromise) => {
    reservation.close(error => error ? rejectPromise(error) : resolvePromise());
  });
  return port;
}

let port;
let baseUrl;

function describeError(error) {
  const causes = error?.errors || error?.cause?.errors;
  return [error?.message, error?.cause?.message, ...(causes || []).map(item => item.message)].filter(Boolean).join(' | ');
}

async function probe(url) {
  const response = await fetch(url + '/inicio', { signal: AbortSignal.timeout(3000) });
  const html = await response.text();
  if (response.status !== 200 || !html.includes('<app-root')) {
    throw new Error('Respuesta inesperada de ' + url + ': HTTP ' + response.status);
  }
}

async function chooseServer() {
  const existing = 'http://localhost:' + (requestedPort || 4200);
  try {
    await probe(existing);
    baseUrl = existing;
    console.log('Usando servidor existente: ' + baseUrl);
    return;
  } catch (error) {
    const details = describeError(error);
    if (details.includes('EACCES') || details.includes('EPERM')) {
      throw new Error('No se permite conectar a ' + existing + ': ' + details);
    }
    if (!details.includes('ECONNREFUSED')) throw new Error('No se pudo comprobar ' + existing + ': ' + details);
  }
  port = requestedPort || await allocatePort();
  baseUrl = 'http://localhost:' + port;
  await startAngular();
}

function send(method, params = {}) {
  const id = ++commandId;
  return new Promise((resolvePromise, rejectPromise) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      rejectPromise(new Error('Timeout CDP en ' + method));
    }, 15000);
    pending.set(id, { resolve: resolvePromise, reject: rejectPromise, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text || 'Falló la evaluación en Chrome');
  }
  return result.result?.value;
}

async function waitForPage(path, selector) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const state = await evaluate(
      '(() => { const image = document.querySelector(' + JSON.stringify(selector) +
      '); const apiLoaded = performance.getEntriesByType("resource").some(entry => new URL(entry.name).pathname === "/api/pagina-publica");' +
      'return { path: location.pathname, apiLoaded, ready: !!image && ((image.complete && image.naturalWidth > 0) || (image.hidden && !image.getAttribute("src"))) }; })()',
    );
    if (state.path === path && state.apiLoaded && state.ready) return;
    await delay(200);
  }
  throw new Error('No cargó el banner en ' + path);
}

async function waitForServer() {
  const deadline = Date.now() + 120000;
  let lastError = '';
  while (Date.now() < deadline) {
    if (serverError) throw new Error('No se pudo iniciar Angular: ' + serverError.message);
    if (server.exitCode !== null) {
      throw new Error('Angular terminó con código ' + server.exitCode + '\n' + serverOutput.slice(-8000));
    }
    try {
      await probe(baseUrl);
      return;
    } catch (error) {
      lastError = describeError(error);
      if (lastError.includes('EACCES') || lastError.includes('EPERM')) {
        throw new Error('No se permite conectar a ' + baseUrl + ': ' + lastError);
      }
    }
    await delay(300);
  }
  throw new Error('Angular no respondió en 120 s en ' + baseUrl + ': ' + lastError + '\n' + serverOutput.slice(-8000));
}

async function startAngular() {
  const cliPath = resolve(root, 'node_modules/@angular/cli/bin/ng.js');
  server = spawn(process.execPath, [
    cliPath,
    'serve',
    '--host', 'localhost',
    '--port', String(port),
    '--configuration', 'development',
    '--proxy-config', 'proxy.conf.json',
  ], {
    cwd: root,
    env: { ...process.env, CI: 'true', NG_CLI_ANALYTICS: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  server.on('error', error => { serverError = error; });
  const capture = chunk => {
    serverOutput = (serverOutput + chunk.toString()).slice(-12000);
  };
  server.stdout.on('data', capture);
  server.stderr.on('data', capture);
  await waitForServer();
}

async function startChrome() {
  profile = await mkdtemp(join(tmpdir(), 'pollo-fresco-banners-'));
  chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--no-sandbox',
    '--remote-allow-origins=*',
    '--remote-debugging-port=0',
    '--user-data-dir=' + profile,
    'about:blank',
  ], { stdio: 'ignore', windowsHide: true });

  const activePortPath = join(profile, 'DevToolsActivePort');
  const deadline = Date.now() + 20000;
  let debugPort = 0;
  while (Date.now() < deadline) {
    try {
      debugPort = Number((await readFile(activePortPath, 'utf8')).split(/\r?\n/)[0]);
      if (debugPort > 0) break;
    } catch {}
    if (chrome.exitCode !== null) {
      throw new Error('Chrome terminó con código ' + chrome.exitCode);
    }
    await delay(150);
  }
  assert.ok(debugPort, 'Chrome no abrió DevTools');

  const response = await fetch(
    'http://127.0.0.1:' + debugPort + '/json/new?about:blank',
    { method: 'PUT' },
  );
  assert.equal(response.status, 200, 'Chrome no creó la pestaña de prueba');
  const target = await response.json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolvePromise, rejectPromise) => {
    socket.addEventListener('open', resolvePromise, { once: true });
    socket.addEventListener('error', rejectPromise, { once: true });
  });

  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const command = pending.get(message.id);
      pending.delete(message.id);
      clearTimeout(command.timer);
      if (message.error) command.reject(new Error(message.error.message));
      else command.resolve(message.result || {});
    } else if (message.method === 'Network.requestWillBeSent' && /assets\/images\/banners-paginas\/[^?#]+\.svg/i.test(message.params.request.url)) {
      legacyBannerRequests.push(message.params.request.url);
    } else if (
      message.method === 'Runtime.consoleAPICalled' &&
      message.params.type === 'error'
    ) {
      const text = message.params.args.map(arg => arg.value || arg.description || '').join(' ');
      consoleErrors.push(text || 'console.error');
    } else if (message.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(message.params.exceptionDetails?.text || 'Excepción de JavaScript');
    } else if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      consoleErrors.push(message.params.entry.text + ' [' + message.params.entry.url + ']');
    }
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Network.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
    window.__bannerSources = [];
    const add = image => {
      if (!image || !image.matches('.pagina-banner img,.contacto__banner img,.ofertas__portada img')) return;
      for (const value of [image.getAttribute('src'), image.getAttribute('srcset')]) {
        if (value) window.__bannerSources.push(value);
      }
    };
    new MutationObserver(records => records.forEach(record => {
      if (record.type === 'attributes') add(record.target);
      record.addedNodes.forEach(node => {
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (node.matches('img')) add(node);
        node.querySelectorAll?.('.pagina-banner img,.contacto__banner img,.ofertas__portada img').forEach(add);
      });
    })).observe(document, {subtree: true, childList: true, attributes: true, attributeFilter: ['src','srcset']});
  })();` });
}

async function runViewport(viewport) {
  await send('Emulation.setDeviceMetricsOverride', {
    width: viewport[1],
    height: viewport[2],
    deviceScaleFactor: 1,
    mobile: viewport[1] <= 600,
  });
  await send('Page.navigate', { url: baseUrl + '/inicio' });
  await waitForPage('/inicio', 'app-carrusel img');

  for (const [path, selector] of routes) {
    await send('Page.navigate', { url: baseUrl + path });
    await waitForPage(path, selector);
    await delay(250);

    const measured = await evaluate(
      '(() => { const image = document.querySelector(' + JSON.stringify(selector) +
      '); const frame = image.closest(".pagina-banner,.contacto__banner,.ofertas__portada");' +
      'const rect = frame.getBoundingClientRect(); const navbar = document.querySelector(".site-header");' +
      'const navbarRect = navbar ? navbar.getBoundingClientRect() : null; return {' +
      'path: location.pathname, src: image.getAttribute("src"), hidden: image.hidden, naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight,' +
      'objectFit: getComputedStyle(image).objectFit, width: rect.width, height: rect.height,' +
      'documentWidth: document.documentElement.scrollWidth, viewportWidth: document.documentElement.clientWidth,' +
      'bannerTop: rect.top, navbarBottom: navbarRect ? navbarRect.bottom : null' +
      '}; })()',
    );
    assert.equal(measured.path, path);
    assert.ok(!legacyBannerRequests.some(url => /assets\/images\/banners-paginas\/[^?#]+\.svg/i.test(url)), path + ': se solicitó un banner SVG antiguo');
    const observedSources = await evaluate('window.__bannerSources || []');
    assert.ok(!observedSources.some(value => /assets\/images\/banners-paginas\//i.test(value)), path + ': apareció un banner antiguo durante la carga');
    assert.ok(measured.hidden ? !measured.src && observedSources.length === 0 : measured.naturalWidth > 0, path + ': banner configurado roto o imagen vacía visible');
    assert.ok(measured.documentWidth <= measured.viewportWidth + 1, path + ': desbordamiento horizontal global: ' + measured.documentWidth + ' > ' + measured.viewportWidth);
    assert.ok(measured.hidden || measured.objectFit === 'contain' || path === '/ofertas', path + ': object-fit debe conservar la imagen completa');
    assert.ok(measured.hidden || (measured.naturalWidth > 0 && measured.naturalHeight > 0), path + ': imagen no cargada');
    assert.ok(measured.width > 0 && measured.height > 0, path + ': banner sin espacio reservado');
    assert.ok(measured.width <= viewport[1] + 1, path + ': banner excede el viewport');
    assert.ok(measured.navbarBottom !== null, path + ': navbar no encontrado');
    assert.ok(
      Math.abs(measured.bannerTop - measured.navbarBottom) <= 1,
      path + ': separación entre navbar y banner: ' + (measured.bannerTop - measured.navbarBottom) + ' px',
    );
    const frameRatio = path === '/ofertas' ? 8 / 3 : 1600 / 420;
    assert.ok(Math.abs(measured.width / measured.height - frameRatio) < 0.08, path + ': proporción pública incorrecta');
    if (!measured.hidden) {
      const imageRatio = path === '/ofertas' ? 8 / 3 : 1600 / 420;
      assert.ok(Math.abs(measured.naturalWidth / measured.naturalHeight - imageRatio) < 0.08, path + ': imagen fuera de la proporción configurada');
    }
    console.log('OK ' + viewport[0] + ' ' + path + ': ' +
      measured.width.toFixed(0) + '×' + measured.height.toFixed(2) + ' px');
  }
}

async function stopProcess(child, label) {
  if (!child) return;
  if (child.exitCode === null && child.signalCode === null) child.kill();
  if (child.exitCode === null && child.signalCode === null) {
    await Promise.race([once(child, 'exit'), delay(5000)]);
  }
  if (child.exitCode === null && child.signalCode === null) {
    console.warn(label + ' sigue activo; no se borrará ningún perfil que pudiera estar en uso.');
  }
}

try {
  await chooseServer();
  await startChrome();
  for (const viewport of viewports) await runViewport(viewport);
  assert.deepEqual(legacyBannerRequests, [], 'Solicitudes a banners SVG antiguos:\n' + legacyBannerRequests.join('\n'));
  assert.deepEqual(consoleErrors, [], 'Errores en consola:\n' + consoleErrors.join('\n'));
  console.log('OK sin errores en consola');
} finally {
  if (socket?.readyState === WebSocket.OPEN) socket.close();
  await stopProcess(chrome, 'Chrome');
  await stopProcess(server, 'Angular');
  if (profile && (!chrome || (chrome.exitCode !== null || chrome.signalCode !== null))) {
    const tempRoot = resolve(tmpdir());
    const profilePath = resolve(profile);
    if (profilePath.startsWith(tempRoot + '\\') || profilePath.startsWith(tempRoot + '/')) {
      await rm(profilePath, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
    }
  }
}
