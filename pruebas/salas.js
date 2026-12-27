// Un móvil por persona, con varios móviles emulados contra el servidor de verdad en local.
// En otra terminal: npx wrangler dev --var ORIGENES:http://localhost:8123 --var SIN_LIMITE:1 --var CLAVE:clave-de-prueba
// node pruebas/salas.js [carpeta-capturas]
const { chromium, devices } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const dir = process.argv[2], WEB = 'http://localhost:8123', CLAVE = 'clave-de-prueba', raiz = path.resolve(__dirname, '..');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const web = http.createServer((q, r) => {
  const f = path.join(raiz, new URL(q.url, WEB).pathname.replace(/\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TIPOS[path.extname(f)] || 'text/plain' }); r.end(d); });
});
const NOMBRES = ['Ana', 'Bruno', 'Carla', 'Dani', 'Maximiliano JJ', 'Fran', 'Gara', 'Hugo', 'Inés', 'Yeray'];
const MOVILES = ['iPhone SE', 'iPhone 13', 'Pixel 7'], fotos = new Set(), fallos = new Set(), fines = {};
const pausa = ms => new Promise(r => setTimeout(r, ms)), al = n => Math.floor(Math.random() * n);

(async () => {
  await new Promise(r => web.listen(8123, r));
  const b = await chromium.launch();
  const movil = async k => {
    const { defaultBrowserType, ...d } = devices[MOVILES[k % 3]], cx = await b.newContext({ ...d, reducedMotion: 'reduce' }), p = await cx.newPage();
    p.setDefaultTimeout(6000); p.nombre = NOMBRES[k]; p.disp = MOVILES[k % 3]; p.recibido = [];
    p.on('pageerror', e => fallos.add('error: ' + e));
    await p.routeWebSocket(/\/sala\//, ws => { // pasa por aquí para anotar lo que recibe el móvil y poder dejarlo sin red
      if (p.sinRed) return ws.close();
      const s = ws.connectToServer(); p.cortar = () => { p.sinRed = true; ws.close(); s.close(); };
      ws.onMessage(m => s.send(m));
      s.onMessage(m => { if (m !== 'pong') { const v = JSON.parse(m); p.recibido.push(v); if (v.t === 'estado') p.v = v; } ws.send(m); });
    });
    return p;
  };
  const hay = (p, q) => p.locator(q).count(), texto = p => p.textContent('#app');
  const espera = async (f, que, ms = 6000) => { for (const t = Date.now(); Date.now() - t < ms; await pausa(25)) if (await f()) return; throw new Error('no llega: ' + que); };
  const toca = async (p, q) => { await pausa(360); await p.tap(q); }; // los toques justo tras un cambio que llega de la sala no cuentan
  const revisa = async p => {
    const r = await p.evaluate(() => ({ ancho: document.documentElement.scrollWidth > innerWidth, fuera: [...document.querySelectorAll('.pie button,.abajo button')].some(x => x.getBoundingClientRect().bottom > innerHeight + 1),
      corta: [...document.querySelectorAll('.carta,.orden,.et,button,.grande')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.textContent.slice(0, 30)), t: document.querySelector('h1')?.textContent, hueco: document.querySelector('.cuerpo')?.clientHeight }));
    if (r.ancho || r.fuera || r.corta.length || r.hueco < 120) fallos.add(`${p.disp} no cabe: ${JSON.stringify(r)}`);
  };
  const foto = async (p, n) => { await revisa(p); if (dir && !fotos.has(n)) { fotos.add(n); await p.screenshot({ path: `${dir}/${n}.png` }); } };
  const mantener = async p => { // pulsación real de 3 segundos
    const c = await p.locator('#tapa').boundingBox();
    await p.mouse.move(c.x + 50, c.y + 50); await p.mouse.down(); await p.waitForSelector('#tapa.ver'); const t = await p.textContent('#tapa'); await foto(p, 'tapa-' + p.v.s.fase); await p.mouse.up();
    assert.equal(await hay(p, '#tapa.ver'), 0); return t;
  };

  async function reunir(n, desde = 0) {
    const ps = await Promise.all(Array.from({ length: n }, (_, k) => movil(desde + k)));
    await ps[0].goto(WEB); await foto(ps[0], '01-portada'); await ps[0].tap('#b-salaEntrar'); await ps[0].tap('#b-irCrear'); await ps[0].fill('#f-clave', CLAVE); await ps[0].fill('#f-nombre', ps[0].nombre); await foto(ps[0], '02-crear'); await ps[0].tap('#b-entrarYa');
    await espera(() => ps[0].v, 'sala creada');
    const { codigo } = ps[0].v;
    for (const p of ps.slice(1)) {
      if (p === ps[1]) { await p.goto(WEB); await p.tap('#b-salaEntrar'); await p.fill('#f-codigo', codigo.toLowerCase()); } else await p.goto(`${WEB}/#sala-${codigo}`);
      assert.equal(await p.inputValue('#f-codigo'), codigo);
      await p.fill('#f-nombre', p.nombre); await foto(p, '03-entrar'); await p.tap('#b-entrarYa'); await espera(() => p.v, p.nombre + ' dentro');
    }
    await espera(() => ps.every(p => p.v.gente.length === n && p.v.gente.every(g => g.conectado)), 'todos en la lista');
    await foto(ps[0], '04-espera-anfitrion'); await foto(ps[1], '05-espera');
    return ps;
  }
  const quien = (ps, i) => ps.find(p => p.v.yo === i);

  /* Una acción de quien le toca. Devuelve false cuando la partida ha terminado. */
  async function paso(ps) {
    await Promise.all(ps.map(async p => { while (await hay(p, '#b-seguir')) { await foto(p, 'aviso-' + (await p.textContent('h1')).replace(/^.* (se va|ha registrado|cede|abre|ocupa|queda) .*$/, '$1').replace(/\W+/g, '-') + '-' + p.disp.replace(/ /g, '')); await toca(p, '#b-seguir'); } }));
    const { s, faltan } = ps[0].v, k = s.fase + (s.poder ? '-' + s.poder : '');
    await Promise.all(ps.filter(p => !faltan.includes(p.v.yo)).slice(0, 3).map(p => foto(p, `${k}-otros-${p.disp.replace(/ /g, '')}`)));
    if (s.fase === 'fin') { fines[s.motivo] = (fines[s.motivo] || 0) + 1; await foto(ps[0], 'fin-' + s.ganador); await foto(ps[1], 'fin-otros'); return false; }
    const antes = ps[0].v.paso;
    await Promise.all(faltan.map(async i => {
      const p = quien(ps, i);
      await pausa(360);
      if (await hay(p, '#b-abrirOrdenes')) { await foto(p, k + '-cubierta'); assert.equal(await hay(p, '.carta'), 0); await pausa(720); await p.tap('#b-abrirOrdenes'); }
      if (await hay(p, '#tapa')) { await foto(p, k + '-tapada'); await mantener(p); }
      else if (await hay(p, '.papeleta')) await p.tap('#p' + (Math.random() < .65 ? 1 : 0));
      else if (await hay(p, '[data-ac=elegir]:enabled')) { const l = p.locator('[data-ac=elegir]:enabled'); await l.nth(al(await l.count())).tap(); }
      await foto(p, k);
      if (await hay(p, '#b-pedirRechazo') && Math.random() < .5) await p.tap('#b-pedirRechazo');
      else await p.tap(await hay(p, '#b-aceptar') && Math.random() < .5 ? '#b-negar' : '.pie .ppal');
    }));
    await espera(() => ps.every(p => p.v.paso > antes && p.v.paso === ps[0].v.paso), 'el paso siguiente a ' + k);
    return true;
  }
  const jugar = async (ps, hasta = () => false) => { for (let k = 0; k < 250; k++) { if (hasta(ps[0].v)) return true; if (!await paso(ps)) return false; } throw new Error('no termina'); };
  const empezar = async ps => { await toca(ps[0], '#b-empezar'); await espera(() => ps.every(p => p.v.s), 'empieza'); };

  const pruebas = {
    'partida completa con 5 móviles, y otra con los mismos': async () => {
      const ps = await reunir(5); await empezar(ps); await jugar(ps);
      await toca(ps[0], '#b-otra'); await espera(() => ps.every(p => p.v.s.fase === 'reparto'), 'otra partida'); await jugar(ps, v => v.s.ronda > 1);
      // nada de lo recibido enseña papeles ajenos antes del final, ni cartas a quien no gobierna
      for (const p of ps) for (const v of p.recibido) if (v.s && v.s.fase !== 'fin') {
        assert.ok(!v.s.jugadores.some(j => 'papel' in j));
        if (v.mio.mano) assert.equal(v.yo, v.s.fase === 'sesionAlcalde' ? v.s.alcalde : v.s.alguacil);
        if (v.mio.proximas || v.mio.equipo) assert.equal(v.yo, v.s.alcalde);
        assert.deepEqual(v.s.votos, {});
      }
    },
    'un voto ajeno que llega con el dedo puesto no se come el toque': async () => {
      const ps = await reunir(5); await empezar(ps); await jugar(ps, v => v.s.fase === 'votacion'); await Promise.all(ps.map(async p => { while (await hay(p, '#b-seguir')) await toca(p, '#b-seguir'); }));
      const [a, b] = ps; await toca(a, '#p1'); await toca(b, '#p1'); await pausa(400);
      const c = await a.locator('#b-guardarVoto').boundingBox(); await a.mouse.move(c.x + 30, c.y + 20); await a.mouse.down(); await b.tap('#b-guardarVoto'); await espera(() => !a.v.faltan.includes(b.v.yo), 'el voto ajeno'); await pausa(150); await a.mouse.up();
      await espera(() => !a.v.faltan.includes(a.v.yo), 'el voto propio'); await espera(async () => /guardado/.test(await a.textContent('h1')), 'la pantalla al día');
    },
    'partida completa con 10 móviles': async () => { const ps = await reunir(10); await empezar(ps); await jugar(ps); },
    'partida completa con 7 móviles': async () => { const ps = await reunir(7); await empezar(ps); await jugar(ps); },
    'cortes: recargar, quedarse sin red y votar sin conexión': async () => {
      const ps = await reunir(6); await empezar(ps);
      await jugar(ps, v => v.s.fase === 'votacion');
      const p = ps[3], papel = p.v.mio.papel, { yo } = p.v;
      while (await hay(p, '#b-seguir')) await toca(p, '#b-seguir');
      await p.reload(); await espera(async () => await hay(p, '.papeleta'), 'vuelve a su sitio'); assert.equal(p.v.yo, yo); assert.equal(p.v.mio.papel, papel);
      // sin red: el voto se guarda en el móvil y sale al volver
      p.cortar();
      await espera(async () => /Sin conexión/.test(await texto(p)), 'aviso de sin conexión', 8000); await foto(p, '14-sin-conexion');
      await espera(() => !ps[0].v.gente[yo].conectado, 'los demás saben que falta');
      await p.tap('#p1'); await p.tap('#b-guardarVoto'); assert.ok(ps[0].v.faltan.includes(yo));
      await espera(async () => /no tiene conexión/.test(await texto(ps[0])), 'aviso a los demás', 13000);
      while (await hay(ps[0], '#b-seguir')) await toca(ps[0], '#b-seguir');
      await foto(ps[0], '15-falta-alguien');
      p.sinRed = false;
      await espera(() => !ps[0].v.faltan.includes(yo), 'el voto pendiente llega', 10000);
      assert.doesNotMatch(await texto(ps[0]), /no tiene conexión/);
    },
    'sin batería: el anfitrión deja libre el sitio y lo ocupa otro móvil': async () => {
      const ps = await reunir(6); await empezar(ps); await jugar(ps, v => v.s.fase === 'propuesta');
      const viejo = ps[2], { yo } = viejo.v, papel = viejo.v.mio.papel, { codigo } = ps[0].v;
      const intruso = await movil(8); await intruso.goto(`${WEB}/#sala-${codigo}`); await intruso.fill('#f-nombre', 'Intruso'); await intruso.tap('#b-entrarYa');
      await espera(async () => /ya ha empezado/.test(await intruso.textContent('#error')), 'no deja entrar a mitad');
      const a = ps[0]; while (await hay(a, '#b-seguir')) await toca(a, '#b-seguir');
      await toca(a, '#b-menu'); await foto(a, 'menu-anfitrion'); await a.tap('#b-liberar'); await foto(a, 'liberar-lista'); await a.tap('#j' + yo); await foto(a, '16-liberar'); await a.tap('#b-liberarSi');
      await espera(async () => /ha quedado libre/.test(await texto(viejo)), 'el móvil anterior se entera'); await foto(viejo, 'fuera-libre');
      await foto(a, 'invitar');
      const n = viejo.recibido.length;
      await intruso.tap('#b-entrarYa'); await espera(() => hay(intruso, '#j' + yo), 'sitios libres'); await toca(intruso, '#j' + yo); await foto(intruso, 'sitios'); await intruso.tap('#b-ocupar');
      await espera(() => intruso.v, 'ocupa'); assert.equal(intruso.v.yo, yo); assert.equal(intruso.v.mio.papel, papel);
      await espera(() => ps[1].v.avisos.some(x => x.tipo === 'ocupado'), 'aviso a todos');
      assert.equal(viejo.recibido.length, n, 'el móvil anterior ya no recibe nada');
      ps[2] = intruso; await a.tap('#b-volver'); await jugar(ps, v => v.s.ronda > 2);
    },
    'los secretos se tapan: órdenes cubiertas, al salir de la aplicación, y el papel al soltar': async () => {
      const ps = await reunir(5); await empezar(ps); await jugar(ps, v => v.s.fase === 'sesionAlcalde');
      const p = quien(ps, ps[0].v.s.alcalde); while (await hay(p, '#b-seguir')) await toca(p, '#b-seguir');
      await toca(p, '#b-abrirOrdenes').catch(() => {}); await pausa(750); if (await hay(p, '#b-abrirOrdenes')) await p.tap('#b-abrirOrdenes');
      assert.equal(await hay(p, '.carta'), 3); await p.evaluate(() => window.dispatchEvent(new Event('blur'))); assert.equal(await hay(p, '.carta'), 0);
      await toca(p, '#b-papel'); await foto(p, 'mi-papel'); assert.doesNotMatch(await texto(p), /Aprobad|Gánate/);
      // si llega un cambio mientras se mantiene pulsado, la tapa no se mueve
      const c = await p.locator('#tapa').boundingBox(); await p.mouse.move(c.x + 50, c.y + 50); await p.mouse.down(); await p.waitForSelector('#tapa.ver');
      await ps[4 === p.v.yo ? 3 : 4].reload(); await pausa(400); assert.equal(await hay(p, '#tapa.ver'), 1); await p.mouse.up(); assert.equal(await hay(p, '#tapa.ver'), 0);
    },
    'la misma sala en dos ventanas, expulsar, salir, cancelar y cerrar': async () => {
      const ps = await reunir(7), [a, b1, c] = ps;
      await toca(a, '#s6'); await foto(a, 'mover'); await a.tap('#s1'); await espera(() => b1.v.gente.map(g => g.nombre[0]).join('') === 'AGBCDMF', 'cambia el orden en todos los móviles');
      await toca(a, '#s1'); await a.tap('#s6'); await espera(() => b1.v.gente[6].nombre === 'Gara', 'y de vuelta');
      await toca(a, '#s2'); await a.tap('#s1'); await espera(() => a.v.gente[1].nombre === c.nombre, 'Carla pasa al segundo'); await foto(b1, 'orden-otros');
      await toca(a, '#q6'); await espera(async () => /Ya no estás/.test(await texto(ps[6])), 'expulsado'); await foto(ps[6], 'fuera-expulsado');
      const otra = await b1.context().newPage(); await otra.goto(WEB); await espera(async () => /otra ventana/.test(await texto(b1)), 'la primera ventana se aparta');
      await toca(b1, '#b-seguirAqui'); await espera(async () => /otra ventana/.test(await texto(otra)), 'y al revés'); await otra.close();
      await espera(() => a.v.gente.length === 6 && a.v.gente.every(g => g.conectado), 'todos'); await empezar(ps.slice(0, 6));
      await toca(a, '#b-menu'); await a.tap('#b-cancelar'); await foto(a, 'cancelar'); await a.tap('#b-cancelarSi'); await espera(async () => /Se ha cancelado/.test(await texto(c)), 'cancelada'); await foto(c, 'cancelada');
      await toca(a, '#b-salir'); await foto(a, 'salir'); await a.tap('#b-salirSi'); await espera(async () => await hay(a, '.portada'), 'fuera'); await espera(() => c.v.gente.length === 5 && c.v.anfitrion === c.v.yo, 'relevo del anfitrión');
      await toca(c, '#b-salir'); await c.tap('#b-cerrarSala'); await espera(async () => /ya no está abierta/.test(await texto(b1)), 'cerrada'); await foto(b1, 'fuera-cerrada');
      const { codigo } = b1.v; await a.goto(`${WEB}/#sala-${codigo}`); await a.fill('#f-nombre', 'Ana'); await toca(a, '#b-entrarYa'); await espera(async () => /No hay ninguna sala/.test(await a.textContent('#error')), 'ya no existe');
    },
    'a mitad de partida: quien deja su sitio lo libera y el anfitrión pasa el relevo': async () => {
      const ps = await reunir(6), [a] = ps; await empezar(ps); await jugar(ps, v => v.s.fase === 'propuesta');
      while (await hay(a, '#b-seguir')) await toca(a, '#b-seguir');
      await toca(a, '#b-menu'); await a.tap('#b-salir'); await foto(a, 'dejar-sitio'); await a.tap('#b-salirSi'); await espera(async () => await hay(a, '.portada'), 'fuera');
      await espera(() => ps[1].v.anfitrion === 1 && ps[1].v.gente[0].libre, 'relevo');
    },
    'el servidor solo atiende a la web del juego y solo crea salas quien tiene la clave': async () => {
      const post = (origin, ruta, body) => fetch('http://localhost:8787' + ruta, { method: 'POST', body, headers: origin ? { Origin: origin } : {} });
      const crear = clave => post(WEB, '/crear', JSON.stringify({ nombre: 'Ana', clave })).then(r => r.json());
      assert.equal((await post('https://otra.example', '/crear', JSON.stringify({ nombre: 'Ana', clave: CLAVE }))).status, 403);
      for (const c of [undefined, null, '', 'otra-clave-larga', CLAVE + ' ', [CLAVE, CLAVE], {}, true]) assert.equal((await crear(c)).llave, undefined);
      const { codigo, llave } = await crear(CLAVE); assert.match(llave, /^[0-9a-f]{32}$/);
      for (const x of ['', 'null', '[]', '{"nombre":7e9}', '{'.repeat(50), 'x'.repeat(500000)]) assert.ok((await post(WEB, '/entrar', x).then(r => r.json())).error);
      assert.match((await (await post(WEB, '/entrar', '{"codigo":"../x","nombre":"A"}')).json()).error, /No hay ninguna sala/);
      // conexiones directas, sin pasar por la web
      const p = await movil(0); await p.goto(WEB);
      const conecta = (c, ...pro) => p.evaluate(([c, pro]) => new Promise(ok => { const w = new window.WebSocket('ws://localhost:8787/sala/' + c, pro), r = []; w.onmessage = e => { r.push(JSON.parse(e.data)); if (r[0].t === 'estado') ok(r[0].t); }; w.onclose = () => ok(r[0]?.motivo || 'rechazada'); }), [c, pro]);
      assert.equal(await conecta(codigo, 'secretwolf', 'v1', '0'.repeat(32)), 'cerrada', 'una llave inventada no entra');
      assert.equal(await conecta(codigo === 'BCDF' ? 'BCDG' : 'BCDF', 'secretwolf', 'v1', llave), 'cerrada', 'una sala que no existe responde igual');
      assert.equal(await conecta(codigo, 'secretwolf', 'v0', llave), 'version');
      assert.equal(await conecta(codigo, 'otra'), 'rechazada');
      assert.equal(await conecta(codigo, 'secretwolf', 'v1', llave), 'estado');
      // bombardeo desde un sitio válido: se corta
      const motivo = await p.evaluate(([c, ll]) => new Promise(ok => { const w = new window.WebSocket('ws://localhost:8787/sala/' + c, ['secretwolf', 'v1', ll]); w.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'fuera') ok(m.motivo); }; w.onopen = () => { for (let i = 0; i < 100; i++) w.send('{"t":"jugar","ac":"empezar","paso":0}'); }; setTimeout(ok, 5000, 'no se corta'); }), [codigo, llave]);
      assert.equal(motivo, 'exceso');
      // en la web: una clave mala no se recuerda; una buena, sí
      const q = await movil(1); await q.goto(WEB); await q.tap('#b-salaEntrar'); await q.tap('#b-irCrear'); await q.fill('#f-nombre', 'Bruno'); await q.fill('#f-clave', 'no-es-la-clave'); await q.tap('#b-entrarYa');
      await espera(async () => /no es la clave/.test(await q.textContent('#error')), 'clave mala'); await foto(q, 'clave-mala'); await q.reload(); assert.equal(await hay(q, '#b-salaCrear'), 0);
      await q.tap('#b-salaEntrar'); await q.tap('#b-irCrear'); await q.fill('#f-nombre', 'Bruno'); await q.fill('#f-clave', CLAVE); await q.tap('#b-entrarYa'); await espera(() => q.v, 'sala creada');
      await toca(q, '#b-salir'); await q.tap('#b-salirSi'); await espera(() => hay(q, '#b-salaCrear'), 'portada con «Crear una sala»'); await foto(q, 'portada-con-clave');
    },
  };

  let mal = 0; const solo = process.argv[3];
  await Promise.all(Object.entries(pruebas).filter(([n]) => !solo || n.includes(solo)).map(async ([n, f]) => { const t = Date.now(); try { await f(); console.log(`ok   ${n} (${((Date.now() - t) / 1000).toFixed(0)} s)`); } catch (e) { mal++; console.log('MAL  ' + n + '\n' + e.stack.split('\n').slice(0, 4).join('\n')); } }));
  await b.close(); web.close(); console.log({ fines, fallos: [...fallos].slice(0, 12) }); process.exit(mal || fallos.size ? 1 : 0);
})();
