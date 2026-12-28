// Juega partidas completas en un móvil emulado: node pruebas/interfaz.js [carpeta-capturas]
const { chromium, devices } = require('playwright'), path = require('path');
const dir = process.argv[2], mitad = process.argv[3]; // mitad: 0 o 1, para repartir en dos procesos
(async () => {
  const b = await chromium.launch(), fallos = [], hechas = new Set(), fines = {};
  const partidas = [[5, 'pulgar', 'iPhone SE'], [7, 'movil', 'iPhone 13'], [10, 'pulgar', 'Pixel 7'], [8, 'pulgar', 'iPhone 13'], [6, 'movil', 'iPhone SE'], [9, 'pulgar', 'iPhone SE'], [7, 'pulgar', 'iPhone 13'], [10, 'pulgar', 'iPhone 13']];
  const jugar = async ([n, modo, disp]) => {
    const { defaultBrowserType, ...d } = devices[disp], cx = await b.newContext(d), p = await cx.newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => fallos.push(String(e)));
    await p.clock.install();
    await p.goto('file://' + path.resolve(__dirname, '../index.html'));
    const revisa = async () => {
      const r = await p.evaluate(() => ({ t: (document.querySelector('h1,[role=heading]')?.textContent || '') + '|' + [...document.querySelectorAll('.pie button')].map(x => x.id).join(), ancho: document.documentElement.scrollWidth > innerWidth, alto: document.documentElement.scrollHeight > innerHeight + 1,
        fuera: [...document.querySelectorAll('.pie button')].some(x => x.getBoundingClientRect().bottom > innerHeight + 1) }));
      const cortado = await p.evaluate(() => [...document.querySelectorAll('.carta,.orden,.ruta,.et,button,.grande')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.className + ':' + e.textContent.slice(0, 30)));
      if (cortado.length) fallos.push(disp + ' texto cortado: ' + cortado);
      if (r.ancho || r.alto || r.fuera) fallos.push(disp + ' desborda: ' + JSON.stringify(r));
      return r.t;
    };
    const foto = async c => { const k = c; if (dir && !hechas.has(k)) { hechas.add(k); await p.waitForTimeout(500); await p.screenshot({ path: `${dir}/${k}.png` }); } };
    await revisa(); await foto('portada');
    await p.tap('#b-compartir'); await revisa(); await foto('compartir-' + disp.replace(/ /g, '')); if (await p.evaluate(() => { const c = document.querySelector('.cuerpo'); return c.scrollHeight > c.clientHeight + 1 || !document.querySelector('.lunaqr'); })) fallos.push(disp + ' compartir no cabe'); await p.tap('#b-cerrarCompartir');
    await p.tap('#b-reglas'); await revisa(); await p.evaluate(() => document.querySelector('table').scrollIntoView({ block: 'center' })); await foto('reglas-' + disp.replace(/ /g, ''));
    if (await p.evaluate(() => [...document.querySelectorAll('th,td')].some(e => e.scrollWidth > e.clientWidth + 1))) fallos.push(disp + ' tabla cortada');
    await p.tap('#b-cerrarReglas');
    await p.tap('#b-nueva');
    for (let i = 5; i < n; i++) await p.tap('#b-anadir');
    const nombres = ['Ana', 'Bruno', 'Carla', 'Dani', 'Maximiliano JJ', 'Fran', 'Gara', 'Hugo', 'Inés', 'Yeray'];
    for (let i = 0; i < n; i++) await p.fill('#n' + i, nombres[i]);
    await p.tap('#v-' + modo); await p.tap('#g-' + (n === 8 ? 0 : 1)); await revisa(); await foto('jugadores'); await p.tap('#b-repartir');
    let pasos = 0;
    for (; pasos < 1500; pasos++) {
      const t = await revisa(), s = await p.evaluate(() => JSON.parse(localStorage['secretwolf.v1']).partida);
      const k = s.avisos.length ? 'aviso-' + s.avisos[0].tipo + (s.avisos[0].poder ? '-poder' : '') : s.fase + (s.poder ? '-' + s.poder : '');
      if (s.fase === 'fin' && !s.avisos.length) { await foto('fin-' + s.ganador); fines[s.motivo] = (fines[s.motivo] || 0) + 1; await p.tap('#b-cronica'); await foto('cronica'); await p.tap('#b-volver'); break; }
      if (pasos % 37 === 36) { await p.reload(); continue; }
      const esta = q => p.locator(q).count();
      if (await esta('.teclas')) { await foto('codigo'); for (let j = 0; j < 8 && await esta('.teclas'); j++) await p.tap('#k' + (j % 4 + 1)); await foto('codigo-abierto'); continue; }
      if (await esta('.cortina')) await p.clock.runFor(710);
      if (await esta('[data-espera]')) await p.clock.runFor(2050);
      if (await esta('#tapa')) {
        await foto(k + '-tapada');
        const c = await p.locator('#tapa').boundingBox(); await p.mouse.move(c.x + 60, c.y + 60); await p.mouse.down(); await foto(k + '-contando'); await p.clock.runFor(3100); if (!await p.locator('#tapa.ver').count()) fallos.push('no se destapa');
        const des = await p.evaluate(() => { const e = document.querySelector('#tapa'); return [...e.querySelectorAll('.carta')].some(c => c.scrollWidth > c.clientWidth + 1) || e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1; });
        if (des) fallos.push(disp + ' secreto cortado en ' + k);
        await foto(k + (s.fase === 'reparto' ? '-' + s.jugadores[s.visto].papel : ''));
        await p.mouse.up();
        if (await p.locator('#tapa.ver').count()) fallos.push('no se tapa');
      } else if (await esta('[data-ac=voto]')) {
        await foto('voto-pulgar');
        for (const i of s.jugadores.map((_, i) => i).filter(i => s.jugadores[i].vivo)) await p.tap(`#v${i}${Math.random() < .6 ? 'Sí' : 'No'}`);
        await revisa();
      } else if (await esta('.papeleta')) await p.tap('#p' + (Math.random() < .6 ? 1 : 0));
      else if (await esta('[data-ac=elegir]:enabled')) { const l = p.locator('[data-ac=elegir]:enabled'); await l.nth(Math.floor(Math.random() * await l.count())).tap(); }
      await foto(k + (await esta('.cortina') ? '-cortina' : ''));
      if (await esta('#b-pedirRechazo') && Math.random() < .5) await p.tap('#b-pedirRechazo');
      else if (await esta('#b-aceptar')) await p.tap(Math.random() < .5 ? '#b-aceptar' : '#b-negar');
      else await p.locator('.pie .ppal').first().tap();
    }
    if (pasos >= 1500) fallos.push('no termina');
    await cx.close();
  };
  for (let i = mitad ? mitad * 4 : 0; i < (mitad ? mitad * 4 + 4 : partidas.length); i += 4) await Promise.all(partidas.slice(i, i + 4).map(jugar)); // de cuatro en cuatro
  await b.close(); console.log({ fines, fallos: [...new Set(fallos)].slice(0, 12) }); process.exitCode = fallos.length ? 1 : 0;
})();
