// Comprueba que nadie ve lo que no le toca: node pruebas/secretos.js
const { chromium, devices } = require('playwright'), path = require('path'), assert = require('node:assert/strict');
const M = require('../js/motor.js'), CLAVE = 'secretwolf.v1';
(async () => {
  const b = await chromium.launch(), { defaultBrowserType, ...d } = devices['iPhone 13'], url = 'file://' + path.resolve(__dirname, '../index.html');
  const abrir = async (prepara) => {
    const s = M.crear(['Ana', 'Bruno', 'Carla', 'Dani', 'Eva']);
    s.turno = s.alcalde = 0; s.fase = 'propuesta'; s.codigos = { 0: '1111', 1: '2222', 2: '3333', 3: '4444', 4: '5555' }; s.cambios = [];
    ['pueblo', 'pueblo', 'pueblo', 'banda', 'jefe'].forEach((x, i) => { s.jugadores[i].papel = x; });
    prepara?.(s);
    const cx = await b.newContext(d), p = await cx.newPage(); p.setDefaultTimeout(5000);
    await p.clock.install();
    await p.goto(url);
    await p.evaluate(([k, v]) => localStorage.setItem(k, v), [CLAVE, JSON.stringify({ pantalla: 'juego', partida: s })]);
    await p.reload();
    return p;
  };
  const marcar = async (p, c) => { for (const x of c) await p.tap('#k' + x); };
  const hay = (p, q) => p.locator(q).count();
  const sesion = s => { M.proponer(s, 1); M.votar(s, { 0: true, 1: true, 2: true, 3: true, 4: true }); };
  const pruebas = {
    'un doble toque en Continuar no abre la cortina': async () => {
      const p = await abrir(sesion);
      await p.tap('.pie .ppal'); await p.tap('.pie .ppal'); await p.tap('.pie .ppal');
      assert.equal(await hay(p, '.cortina') > 0, true); assert.equal(await hay(p, '.carta'), 0);
      await p.clock.runFor(800); await p.tap('#b-abrir'); assert.equal(await hay(p, '.teclas'), 1);
      assert.equal(await hay(p, '.carta'), 0);
      await marcar(p, '2222'); assert.equal(await hay(p, '.carta'), 0, 'el código de otra persona no sirve');
      await marcar(p, '1111'); assert.equal(await hay(p, '.carta'), 3);
      await p.clock.runFor(31000); assert.equal(await hay(p, '.carta'), 0, 'se tapa tras 30 s');
    },
    'salir de la aplicación tapa las órdenes, también al recargar': async () => {
      for (const salir of [p => p.evaluate(() => { window.dispatchEvent(new Event('blur')); }), p => p.reload()]) {
        const p = await abrir(s => { sesion(s); s.avisos = []; });
        await p.clock.runFor(800); await p.tap('#b-abrir'); await marcar(p, '1111'); assert.equal(await hay(p, '.carta'), 3);
        await salir(p); assert.equal(await hay(p, '.carta'), 0); assert.ok(await hay(p, '.cortina'));
      }
    },
    'el papel de otra persona pide su código y no está en la página hasta pulsar': async () => {
      const p = await abrir();
      await p.tap('#b-menu'); await p.tap('#b-papel'); await p.tap('#j4'); await p.clock.runFor(800); await p.tap('#b-abrir');
      await marcar(p, '1111'); assert.equal(await hay(p, '#tapa'), 0);
      await marcar(p, '5555'); assert.equal(await hay(p, '#tapa'), 1);
      const texto = () => p.evaluate(() => document.getElementById('app').textContent);
      assert.doesNotMatch(await texto(), /Alfa/);
      const c = await p.locator('#tapa').boundingBox(); 
      // con un dedo de verdad (eventos táctiles), no con el ratón
      const cdp = await p.context().newCDPSession(p), dedo = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
      const donde = [{ x: c.x + c.width / 2, y: c.y + c.height / 2 }];
      await dedo('touchStart', donde); assert.match(await texto(), /3No sueltes/);
      await p.clock.runFor(1050); assert.match(await texto(), /2No sueltes/);
      await p.clock.runFor(1000); assert.match(await texto(), /1No sueltes/); assert.doesNotMatch(await texto(), /Alfa/);
      await dedo('touchEnd', []); await p.clock.runFor(5000); assert.doesNotMatch(await texto(), /Alfa|sueltes/, 'soltar antes de tiempo no enseña nada');
      await dedo('touchStart', donde); await p.clock.runFor(3050); assert.match(await texto(), /Lobo Alfa/);
      await dedo('touchEnd', []); assert.doesNotMatch(await texto(), /Alfa/);
    },
    'no se puede pasar el móvil sin haber visto el papel': async () => {
      const p = await abrir(s => { s.fase = 'reparto'; }), b = () => p.locator('#b-papelVisto').isDisabled();
      await p.clock.runFor(800); await p.tap('#b-abrir'); await marcar(p, '1111');
      const c = await p.locator('#tapa').boundingBox(); 
      await p.mouse.move(c.x + 50, c.y + 50);
      await p.mouse.down(); await p.clock.runFor(1500); await p.mouse.up(); assert.equal(await b(), true);
      await p.mouse.down(); await p.clock.runFor(3100); await p.mouse.up(); assert.equal(await b(), false);
    },
    'cambiar un código ajeno deja aviso en el tablero': async () => {
      const p = await abrir();
      await p.tap('#b-menu'); await p.tap('#b-papel'); await p.tap('#j2'); await p.clock.runFor(800); await p.tap('#b-abrir');
      await p.tap('#b-olvido'); await p.tap('#b-olvidoSi'); await p.reload();
      assert.match(await p.textContent('.alerta'), /Carla/);
    },
    'al crear el código hay que repetirlo igual': async () => {
      const p = await abrir(s => { s.fase = 'reparto'; s.codigos = {}; });
      await p.clock.runFor(800); await p.tap('#b-abrir'); await marcar(p, '12341235'); assert.equal(await hay(p, '#tapa'), 0);
      await marcar(p, '12341234'); assert.equal(await hay(p, '#tapa'), 1);
    },
    'sin código personal, basta la cortina': async () => {
      const p = await abrir(s => { sesion(s); s.avisos = []; s.codigos = null; });
      await p.clock.runFor(800); await p.tap('#b-abrir'); assert.equal(await hay(p, '.carta'), 3);
    },
  };
  pruebas['recargar vuelve a la partida actual, y solo acaba al terminar o cancelar'] = async () => {
    const p = await abrir(), guardada = () => p.evaluate(k => JSON.parse(localStorage[k]).partida, CLAVE);
    await p.reload(); assert.equal(await hay(p, '.tablero'), 1);
    await p.tap('#b-menu'); await p.tap('#b-cancelar'); await p.tap('#b-volver'); assert.ok(await guardada(), 'arrepentirse no la borra');
    await p.tap('#b-menu'); await p.tap('#b-cancelar'); await p.tap('#b-cancelarSi');
    assert.equal(await guardada(), null); assert.equal(await hay(p, '.portada'), 1);
    await p.reload(); assert.equal(await hay(p, '#b-nueva'), 1); assert.doesNotMatch(await p.textContent('#app'), /Continuar/);
  };
  pruebas['se puede cancelar durante el reparto y volver atrás desde el teclado'] = async () => {
    const p = await abrir(s => { s.fase = 'reparto'; });
    await p.clock.runFor(800); await p.tap('#b-abrir'); await p.tap('#k1'); await p.tap('#b-atras'); assert.ok(await hay(p, '.cortina'));
    await p.tap('#b-menu'); assert.equal(await hay(p, '#b-papel'), 0); await p.tap('#b-cancelar'); await p.tap('#b-cancelarSi'); assert.equal(await hay(p, '.portada'), 1);
  };
  pruebas['una partida terminada no vuelve a abrirse'] = async () => {
    const p = await abrir(s => { s.fase = 'fin'; s.ganador = 'pueblo'; s.motivo = 'jefe-desterrado'; });
    assert.equal(await hay(p, '.portada'), 1);
  };
  pruebas['la orden aprobada se queda 2 segundos a la vista de todos'] = async () => {
    const p = await abrir(s => { sesion(s); s.avisos = []; M.descartar(s, 0); });
    await p.clock.runFor(800); await p.tap('#b-abrir'); await marcar(p, '2222'); await p.tap('#c0'); await p.tap('#b-aprobar');
    assert.match(await p.textContent('#app'), /Enseñad esta pantalla a toda la mesa/);
    const b = p.locator('#b-seguir'); assert.equal(await b.isDisabled(), true);
    await p.clock.runFor(1500); assert.equal(await b.isDisabled(), true);
    await p.clock.runFor(600); assert.equal(await b.isDisabled(), false);
    await b.tap(); assert.equal(await hay(p, '.orden'), 0);
  };
  let mal = 0;
  await Promise.all(Object.entries(pruebas).map(async ([n, f]) => { try { await f(); console.log('ok   ' + n); } catch (e) { mal++; console.log('MAL  ' + n + '\n' + e.message); } }));
  await b.close(); process.exitCode = mal ? 1 : 0;
})();
