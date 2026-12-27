// Banco de pruebas (prueba/): node pruebas/banco.js [carpeta-capturas] [clave]. Con clave, usa también el servidor local (ver salas.js).
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const [,, dir, clave] = process.argv, raiz = path.resolve(__dirname, '..'), WEB = 'http://localhost:8123';
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const web = http.createServer((q, r) => { const f = path.join(raiz, new URL(q.url, WEB).pathname.replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TIPOS[path.extname(f)] || 'text/plain' }); r.end(d); }); });
(async () => {
  await new Promise(r => web.listen(8123, r));
  const b = await chromium.launch(), errores = [];
  const abrir = async (n, ancho = 1500) => {
    const p = await b.newPage({ viewport: { width: ancho, height: 950 } }); p.setDefaultTimeout(8000);
    p.on('pageerror', e => errores.push(String(e))); p.on('console', m => m.type() === 'error' && errores.push(m.text()));
    await p.goto(WEB + '/prueba/'); await p.selectOption('#cuantos', String(n)); return p;
  };
  const listos = (p, n) => p.waitForFunction(n => banco.moviles.length === n && banco.moviles.every(m => m.v && m.v.gente.length === n && m.v.gente.every(g => g.conectado)), n);
  const fase = p => p.evaluate(() => banco.moviles[0].v.s?.fase);
  const hastaElFinal = async p => { for (let k = 0; k < 220; k++) { if (await fase(p) === 'fin') return k; await p.click('#avanzar'); await p.waitForFunction(() => !document.getElementById('avanzar').disabled); } throw new Error('no termina'); };
  const pruebas = {
    'simulado: 5 móviles, a mano y con los mandos, hasta el final': async () => {
      const p = await abrir(5); await p.evaluate(() => localStorage.setItem('secretwolf.v1', 'intacto'));
      await p.click('#crear'); await listos(p, 5); if (dir) await p.screenshot({ path: dir + '/sala.png' });
      const ana = p.frameLocator('iframe').nth(0); await p.waitForTimeout(400); await ana.locator('#b-empezar').click(); await p.waitForFunction(() => banco.moviles.every(m => m.v.s));
      // mantener pulsado 3 segundos en uno de los móviles
      await p.waitForTimeout(400); const c = await ana.locator('#tapa').boundingBox(); await p.mouse.move(c.x + 40, c.y + 40); await p.mouse.down(); await ana.locator('#tapa.ver').waitFor(); if (dir) await p.screenshot({ path: dir + '/papel.png' }); await p.mouse.up();
      await ana.locator('#b-papelVisto').click(); await p.click('#avanzar'); await p.waitForFunction(() => banco.moviles[0].v.s.fase === 'propuesta');
      await p.waitForFunction(() => !document.getElementById('avanzar').disabled); await p.click('#avanzar'); await p.waitForFunction(() => banco.moviles[0].v.s.fase === 'votacion'); await p.waitForFunction(() => !document.getElementById('si').disabled); await p.waitForTimeout(400);
      if (dir) await p.screenshot({ path: dir + '/votacion.png', fullPage: true });
      await p.click('#si'); await p.waitForFunction(() => banco.moviles[0].v.s.fase === 'sesionAlcalde'); if (dir) { await p.waitForTimeout(500); await p.screenshot({ path: dir + '/sesion.png', fullPage: true }); }
      await hastaElFinal(p); await p.click('#leer'); await p.waitForTimeout(700); if (dir) await p.screenshot({ path: dir + '/fin.png', fullPage: true });
      assert.equal(await p.evaluate(() => localStorage.getItem('secretwolf.v1')), 'intacto', 'no toca lo guardado por el juego'); assert.equal(await p.evaluate(() => localStorage.length), 1);
    },
    'simulado: 10 móviles, sin red, recargar y pantalla estrecha': async () => {
      const p = await abrir(10, 390); await p.click('#crear'); await listos(p, 10); await p.click('#avanzar'); await p.waitForFunction(() => banco.moviles.every(m => m.v.s));
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); const fila = await p.evaluate(() => { const [a, b] = [...document.querySelectorAll('.movil')].map(e => e.getBoundingClientRect().top); return a === b; }); assert.ok(fila, 'caben dos por fila'); if (dir) await p.screenshot({ path: dir + '/estrecha.png' });
      const dos = p.locator('.movil').nth(2); await dos.locator('[data-que=red]').click(); await p.waitForFunction(() => !banco.moviles[0].v.gente[2].conectado);
      await dos.locator('[data-que=red]').click(); await p.waitForFunction(() => banco.moviles[0].v.gente[2].conectado); await dos.locator('[data-que=recargar]').click(); await p.waitForTimeout(600); await listos(p, 10);
      await dos.locator('[data-que=ampliar]').click(); { const { x, width } = await dos.boundingBox(); assert.ok(width > 360 && x >= 0 && x + width <= 390, `${x} ${width}`); } await hastaElFinal(p);
      await p.click('#avanzar'); await p.waitForFunction(() => banco.moviles[0].v.s.fase === 'reparto');
    },
    'abrir un móvil suelto lleva al juego': async () => { const p = await b.newPage(); await p.goto(WEB + '/prueba/movil.html?n=0'); await p.waitForURL(WEB + '/'); await p.waitForSelector('.portada'); },
  };
  if (clave) pruebas['con el servidor de verdad: clave mala, clave buena y partida'] = async () => {
    const p = await abrir(6); await p.selectOption('#modo', 'real'); await p.fill('#clave', 'no-es-la-clave'); await p.click('#crear'); await p.waitForSelector('#estado.mal'); assert.match(await p.textContent('#estado'), /no es la clave/);
    await p.fill('#clave', clave); await p.click('#crear'); await listos(p, 6); assert.match(await p.frameLocator('iframe').nth(0).locator('.codigo').textContent(), /^[A-Z]{4}$/); await hastaElFinal(p);
  };
  let mal = 0;
  await Promise.all(Object.entries(pruebas).map(async ([n, f]) => { try { await f(); console.log('ok   ' + n); } catch (e) { mal++; console.log('MAL  ' + n + '\n' + e.stack.split('\n').slice(0, 4).join('\n')); } }));
  await b.close(); web.close(); console.log({ errores: [...new Set(errores)].slice(0, 6) }); process.exit(mal || errores.length ? 1 : 0);
})();
