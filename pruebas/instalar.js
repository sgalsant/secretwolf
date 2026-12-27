// Instalación, uso sin conexión y cambio de versión, sobre la web montada como al publicarla: node pruebas/instalar.js [carpeta-capturas]
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('node:assert/strict');
const { execFileSync } = require('child_process');
const dir = process.argv[2], raiz = path.resolve(__dirname, '..'), PUERTO = 8124, WEB = `http://juego.localhost:${PUERTO}/secretwolf/`; // *.localhost admite service workers
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'instalar-'));
const montar = v => { const d = path.join(tmp, v); execFileSync('sh', ['montar.sh', d, v], { cwd: raiz }); const f = d + '/js/textos.js'; fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('Hay lobos en el concejo', `${v}: hay lobos en el concejo`)); return d; };
const archivos = d => fs.readdirSync(d, { recursive: true }).filter(f => fs.statSync(path.join(d, f)).isFile());

(async () => {
  const V = { V1: montar('V1'), V2: montar('V2') }, b = await chromium.launch(), errores = [];
  // Cada prueba tiene su propio estado del servidor, según la cookie de su navegador.
  const estado = {};
  const web = http.createServer((q, r) => {
    const e = estado[/quien=(\w+)/.exec(q.headers.cookie || '')?.[1]] || { v: 'V1' }, ruta = new URL(q.url, WEB).pathname.replace('/secretwolf/', '') || 'index.html';
    if (e.caido) return q.socket.destroy();
    const f = path.join(V[e.v], ruta.replace(/\/$/, '/index.html'));
    if (ruta === e.falta || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'text/plain', 'Cache-Control': 'max-age=600' }); r.end(fs.readFileSync(f));
  });
  await new Promise(r => web.listen(PUERTO, r));
  const abrir = async (quien, disp = 'Pixel 7', prepara) => {
    const { defaultBrowserType, ...d } = devices[disp], cx = await b.newContext(d), e = estado[quien] = { v: 'V1', caido: false };
    await cx.addCookies([{ name: 'quien', value: quien, url: WEB }]);
    const p = await cx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', x => errores.push(quien + ': ' + x));
    await prepara?.(p); await p.goto(WEB); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => navigator.serviceWorker.controller);
    return { p, e, cx };
  };
  const lema = p => p.textContent('.portada p'), actualizar = p => p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update().catch(() => {}); });
  const ofrecer = p => p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.pedido = true; }; window.dispatchEvent(e); return e.defaultPrevented; });

  const pruebas = {
    'todo lo que usa el juego está en la lista de sw.js': async () => {
      const lista = [...fs.readFileSync(raiz + '/sw.js', 'utf8').match(/ARCHIVOS = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).sort();
      assert.deepEqual(lista, archivos(V.V1).filter(f => !/^(prueba|servidor|iconos)\/|^(sw\.js|manifest\.webmanifest)$/.test(f)).sort());
    },
    'el navegador la da por instalable, con sus iconos': async () => {
      const { p, cx } = await abrir('manifiesto'), c = await cx.newCDPSession(p);
      const m = await c.send('Page.getAppManifest'); assert.deepEqual(m.errors, []); const j = JSON.parse(m.data);
      for (const i of j.icons) { const t = await p.evaluate(async s => { const x = new Image(); x.src = s; await x.decode(); return `${x.naturalWidth}x${x.naturalHeight}`; }, i.src); assert.equal(t, i.sizes); }
      const { installabilityErrors } = await c.send('Page.getInstallabilityErrors'); assert.deepEqual(installabilityErrors.filter(x => x.errorId !== 'in-incognito'), []);
    },
    'sin conexión se abre y se juega con un solo móvil': async () => {
      const { p, e } = await abrir('sinred'); e.caido = true; await p.goto(WEB);
      assert.match(await lema(p), /^V1/); await p.evaluate(() => document.fonts.ready); assert.ok(await p.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').length >= 2), 'tipografías');
      await p.tap('#b-nueva'); for (let i = 0; i < 5; i++) await p.fill('#n' + i, 'J' + i); await p.tap('#b-repartir'); await p.waitForSelector('.cortina'); await p.reload(); await p.waitForSelector('.cortina');
      await p.goto(WEB + '#sala-BCDF').catch(() => {});
    },
    'el QR también abre la aplicación guardada': async () => { const { p, e } = await abrir('qr'); e.caido = true; await p.goto('about:blank'); await p.goto(WEB + '#sala-BCDF'); assert.equal(await p.inputValue('#f-codigo'), 'BCDF'); },
    'en la portada, la versión nueva entra sola y borra la anterior': async () => {
      const { p, e } = await abrir('portada'); await p.evaluate(() => caches.open('ajedrez-1')); e.v = 'V2'; await actualizar(p);
      await p.waitForFunction(() => /^V2/.test(document.querySelector('.portada p')?.textContent)); assert.deepEqual((await p.evaluate(() => caches.keys())).sort(), ['ajedrez-1', 'secretwolf-V2']);
    },
    'mientras se preparan los jugadores no recarga; al volver al inicio, sí': async () => {
      const { p, e } = await abrir('jugadores'); await p.tap('#b-nueva'); await p.fill('#n0', 'Ana'); e.v = 'V2'; await actualizar(p); await p.waitForFunction(() => Instalar.nueva); await p.waitForTimeout(500);
      assert.equal(await p.inputValue('#n0'), 'Ana'); await p.tap('#b-inicio'); await p.waitForFunction(() => /^V2/.test(document.querySelector('.portada p')?.textContent));
    },
    'una versión a medias no sustituye a la buena': async () => {
      const { p, e } = await abrir('rota'); e.v = 'V2'; e.falta = 'js/sala.js'; await actualizar(p); await p.waitForTimeout(800); await p.reload(); assert.match(await lema(p), /^V1/); await p.waitForSelector('#b-nueva');
    },
    'si el servidor pide otra versión, «Actualizar» la trae': async () => {
      const { p, e } = await abrir('sala', 'Pixel 7', async p => { await p.routeWebSocket(/workers\.dev/, ws => { ws.send(JSON.stringify({ t: 'fuera', motivo: 'version' })); }); });
      await p.evaluate(() => localStorage.setItem('secretwolf.sala', JSON.stringify({ codigo: 'BCDF', llave: 'a'.repeat(32) }))); await p.reload(); await p.waitForSelector('#b-recargar'); if (dir) await p.screenshot({ path: dir + '/version.png' });
      e.v = 'V2'; await p.waitForTimeout(400); await p.tap('#b-recargar'); await p.waitForFunction(() => /^V2/.test(window.Textos?.lema)); await p.waitForSelector('#b-recargar');
      assert.match(await p.evaluate(() => localStorage.getItem('secretwolf.sala')), /BCDF/, 'conserva el sitio');
    },
    'el banco de pruebas no usa el código guardado': async () => {
      const { p } = await abrir('banco'); const guardados = []; p.on('response', r => r.fromServiceWorker() && /js\//.test(r.url()) && guardados.push(r.url())); await p.goto(WEB + 'prueba/'); await p.click('#crear'); await p.waitForFunction(() => window.banco?.moviles.length === 5 && banco.moviles.every(m => m.v));
      assert.deepEqual(guardados, []); await p.goto(WEB); assert.equal(await p.evaluate(() => performance.getEntriesByType('navigation')[0].workerStart > 0), true, 'el juego sí');
    },
    'Android: el botón sale cuando se puede y abre el diálogo': async () => {
      const { p } = await abrir('android'); assert.equal(await p.locator('#b-instalar').count(), 0); assert.equal(await ofrecer(p), true); await p.waitForSelector('#b-instalar'); if (dir) await p.screenshot({ path: dir + '/android.png' });
      await p.waitForTimeout(400); await p.tap('#b-instalar'); assert.equal(await p.evaluate(() => window.pedido), true); assert.equal(await p.locator('#b-instalar').count(), 0);
      await p.tap('#b-nueva'); await p.fill('#n0', 'An'); await ofrecer(p); assert.equal(await p.inputValue('#n0'), 'An', 'no repinta mientras se escribe');
    },
    'iPhone: explica los pasos; instalada, no ofrece nada': async () => {
      for (const disp of ['iPhone SE', 'iPhone 13']) {
        const { p } = await abrir('ios' + disp.replace(/ /g, ''), disp); const cabe = () => p.evaluate(() => [...document.querySelectorAll('button')].every(x => x.scrollWidth <= x.clientWidth + 1 && x.getBoundingClientRect().bottom <= innerHeight + 1) && document.documentElement.scrollWidth <= innerWidth);
        assert.ok(await cabe(), disp); if (dir) await p.screenshot({ path: `${dir}/${disp.replace(/ /g, '')}.png` }); await p.tap('#b-instalar'); assert.match(await p.textContent('.texto'), /pantalla de inicio/); assert.ok(await cabe(), disp); if (dir) await p.screenshot({ path: `${dir}/pasos-${disp.replace(/ /g, '')}.png` });
        await p.tap('#b-cerrarInstalar'); await p.waitForSelector('.portada');
      }
      const { p } = await abrir('instalada', 'iPhone 13', p => p.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))); assert.equal(await p.locator('#b-instalar').count(), 0);
    },
  };
  let mal = 0;
  await Promise.all(Object.entries(pruebas).map(async ([n, f]) => { try { await f(); console.log('ok   ' + n); } catch (e) { mal++; console.log('MAL  ' + n + '\n' + e.stack.split('\n').slice(0, 5).join('\n')); } }));
  await b.close(); web.closeAllConnections(); web.close(); fs.rmSync(tmp, { recursive: true }); console.log({ errores }); process.exit(mal || errores.length ? 1 : 0);
})();
