// La canción de la victoria: node pruebas/musica.js [carpeta-capturas]
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const M = require('../js/motor.js'), dir = process.argv[2], raiz = path.resolve(__dirname, '..'), WEB = 'http://localhost:8125';
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const web = http.createServer((q, r) => { const f = path.join(raiz, new URL(q.url, WEB).pathname.replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TIPOS[path.extname(f)] || 'text/plain' }); r.end(e ? '' : d); }); });
// apunta a qué hora empezaría el segundo cero de la canción en cada móvil
const espia = () => { const { start } = AudioBufferSourceNode.prototype; window.sonado = []; AudioBufferSourceNode.prototype.start = function (cuando, desde) { window.sonado.push({ cero: performance.timeOrigin + performance.now() + (cuando - this.context.currentTime - desde) * 1000, estado: this.context.state, dura: this.buffer.duration }); return start.call(this, cuando, desde); }; };
(async () => {
  await new Promise(r => web.listen(8125, r));
  const b = await chromium.launch(), errores = [];
  const unMovil = async (carta, sinCancion) => {
    const { defaultBrowserType, ...d } = devices['iPhone SE'], p = await (await b.newContext(d)).newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errores.push(String(e))); await p.addInitScript(espia); if (sinCancion) await p.route('**/*.mp3', x => x.abort());
    const s = M.crear(['Ana', 'Bruno', 'Carla', 'Dani', 'Eva']); Object.assign(s, { codigos: null, cambios: [], fase: 'propuesta', pueblo: 4, banda: carta === 'banda' ? 5 : 0 });
    s.jugadores.forEach((j, i) => { j.papel = ['banda', 'pueblo', 'pueblo', 'pueblo', 'jefe'][(i - s.alcalde + 5) % 5]; }); // el Alguacil no es el Lobo Alfa
    M.proponer(s, (s.alcalde + 1) % 5); M.votar(s, { 0: true, 1: true, 2: true, 3: true, 4: true }); s.mano = [carta, carta, carta]; M.descartar(s, 0); s.avisos = [];
    await p.goto(WEB); await p.evaluate(x => localStorage.setItem('secretwolf.v1', x), JSON.stringify({ pantalla: 'juego', nombres: s.jugadores.map(j => j.nombre), partida: s })); await p.reload();
    await p.waitForTimeout(800); await p.tap('#b-abrir'); await p.tap('#c0'); await p.tap('#b-aprobar'); return p;
  };
  const hastaElFin = async p => { for (let k = 0; k < 4 && !await p.locator('.filas').count(); k++) { await p.waitForTimeout(2200); await p.tap('.pie .ppal'); } };
  const pruebas = {
    'un solo móvil: suena al ganar los Campesinos, se quita, se pone y acaba con otra partida': async () => {
      const p = await unMovil('pueblo'); await p.waitForFunction(() => sonado.length === 1); const [x] = await p.evaluate(() => sonado); assert.equal(x.estado, 'running'); assert.ok(x.dura > 147 && x.dura < 150);
      await hastaElFin(p); assert.equal(await p.textContent('#b-musica'), 'Quitar la música'); assert.equal(await p.getAttribute('.nota a', 'href'), 'https://www.fiftysounds.com');
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); await p.locator('#b-musica').scrollIntoViewIfNeeded(); if (dir) await p.screenshot({ path: dir + '/fin.png' });
      await p.tap('#b-musica'); assert.equal(await p.evaluate(() => Musica.suena), false); assert.equal(await p.textContent('#b-musica'), 'Poner la música');
      await p.tap('#b-musica'); await p.waitForFunction(() => sonado.length === 2); await p.tap('#b-otra'); assert.equal(await p.evaluate(() => Musica.suena), false);
    },
    'no suena si ganan los Lobos': async () => { const p = await unMovil('banda'); await hastaElFin(p); await p.waitForTimeout(500); assert.deepEqual(await p.evaluate(() => [sonado.length, Musica.suena, !!document.getElementById('b-musica')]), [0, false, false]); },
    'sala: suena en todos los móviles a la vez, sin tocar el último paso': async () => {
      const p = await b.newPage({ viewport: { width: 1500, height: 950 } }); p.setDefaultTimeout(15000); p.on('pageerror', e => errores.push(String(e))); await p.addInitScript(espia); await p.goto(WEB + '/prueba/');
      await p.click('#crear'); await p.waitForFunction(() => banco.moviles.length === 5 && banco.moviles.every(m => m.v));
      const pueblo = () => p.evaluate(() => banco.moviles[0].v.s?.ganador), cuantas = () => p.evaluate(() => banco.moviles.map(m => m.marco.contentWindow.sonado.length));
      let g; for (let k = 0; k < 500 && (g = await pueblo()) !== 'pueblo'; k++) { if (g) assert.deepEqual(await cuantas(), [0, 0, 0, 0, 0]); 
        // en la sesión se favorece a los Campesinos, para que ganen pronto; lo demás, al azar
        const sesion = await p.evaluate(() => { const m = banco.moviles.find(m => /^sesion/.test(m.v.s?.fase) && m.v.faltan.includes(m.v.yo)); if (!m) return null; const { fase } = m.v.s, i = m.v.mio.mano.indexOf(fase === 'sesionAlcalde' ? 'banda' : 'pueblo'); m.jugar(fase === 'sesionAlcalde' ? 'descartar' : 'aprobar', Math.max(0, i)); return fase; });
        if (sesion) { await p.waitForFunction(f => banco.moviles.every(m => m.v.s.fase !== f), sesion); continue; }
        await p.click('#avanzar'); await p.waitForFunction(() => !document.getElementById('avanzar').disabled); } assert.equal(g, 'pueblo');
      await p.waitForFunction(() => banco.moviles.every(m => m.marco.contentWindow.sonado.length === 1)); const ceros = await p.evaluate(() => banco.moviles.map(m => m.marco.contentWindow.sonado[0].cero)), dif = Math.max(...ceros) - Math.min(...ceros); console.log(`     diferencia entre móviles: ${dif.toFixed(0)} ms`); assert.ok(dif < 60);
      await p.click('#avanzar'); await p.waitForFunction(() => banco.moviles.every(m => m.v.s.fase === 'reparto' && !m.marco.contentWindow.Musica.suena));
    },
    'sin la canción, la partida acaba igual': async () => { const p = await unMovil('pueblo', true); await hastaElFin(p); await p.waitForFunction(() => !Musica.suena); assert.equal(await p.textContent('#b-musica'), 'Poner la música'); },
  };
  let mal = 0; const una = async ([n, f]) => { try { await f(); console.log('ok   ' + n); } catch (e) { mal++; console.log('MAL  ' + n + '\n' + e.stack.split('\n').slice(0, 5).join('\n')); } };
  await Promise.all(Object.entries(pruebas).map(una));
  await b.close(); web.close(); console.log({ errores }); process.exit(mal || errores.length ? 1 : 0);
})();
