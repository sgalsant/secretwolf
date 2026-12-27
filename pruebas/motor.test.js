// node --test pruebas/
const test = require('node:test'), assert = require('node:assert/strict');
const M = require('../js/motor.js');
const nombres = n => Array.from({ length: n }, (_, i) => 'J' + i);
const lista = (n, papeles) => { // partida ya repartida, empieza J0
  const s = M.crear(nombres(n)); s.fase = 'propuesta'; s.turno = s.alcalde = 0;
  if (papeles) papeles.forEach((p, i) => { s.jugadores[i].papel = p; });
  return s;
};
const F = 'pueblo', N = 'banda', K = 'jefe';
const siete = [F, F, F, F, N, N, K], cinco = [F, F, F, N, K];
const todos = (s, v) => Object.fromEntries(M.vivos(s).map(i => [i, v]));
const gobierno = (s, c, mano) => { s.mazo.unshift(...mano); s.mazo.length = Math.max(3, 17 - s.pueblo - s.banda - s.descartes.length); M.proponer(s, c); M.votar(s, todos(s, true)); };
const sacar = (s, c, orden) => { gobierno(s, c, [orden, orden, orden]); M.descartar(s, 0); M.aprobar(s, 0); };

test('reparto de papeles por número de jugadores', () => {
  for (const [n, f, b] of [[5, 3, 1], [6, 4, 1], [7, 4, 2], [8, 5, 2], [9, 5, 3], [10, 6, 3]]) {
    const p = M.crear(nombres(n)).jugadores.map(j => j.papel);
    assert.deepEqual([F, N, K].map(x => p.filter(y => y === x).length), [f, b, 1]);
  }
  assert.throws(() => M.crear(nombres(4))); assert.throws(() => M.crear(nombres(11)));
});
test('tabla de poderes por número de jugadores', () => {
  const D = 'desterrar', tabla = { 5: [null, null, 'otear', D, D], 7: [null, 'registrar', 'ceder', D, D], 9: ['registrar', 'registrar', 'ceder', D, D] };
  for (const n of [5, 6, 7, 8, 9, 10]) assert.deepEqual(M.poderes(n), tabla[n - (n + 1) % 2]);
});
test('quién conoce a quién', () => {
  const a = lista(5, cinco), b = lista(7, siete);
  assert.deepEqual([0, 3, 4].map(i => M.conoce(a, i).map(x => x.i)), [[], [4], [3]]);
  assert.deepEqual([0, 4, 6].map(i => M.conoce(b, i).map(x => x.i)), [[], [5, 6], []]);
});
test('el empate rechaza y el turno avanza', () => {
  const s = lista(6); M.proponer(s, 1);
  M.votar(s, { 0: true, 1: true, 2: true, 3: false, 4: false, 5: false });
  assert.deepEqual([s.fase, s.alcalde, s.luna, s.avisos[0].elegido], ['propuesta', 1, 1, false]);
});
test('tres rechazos traen la Luna llena, sin poder y sin exclusiones', () => {
  const s = lista(9); s.ultimo = { a: 7, c: 8 }; s.mazo.unshift(N); s.mazo.pop();
  for (let i = 0; i < 3; i++) { M.proponer(s, i + 1); M.votar(s, todos(s, false)); }
  assert.deepEqual([s.banda, s.luna, s.ultimo, s.fase, s.alcalde], [1, 0, null, 'propuesta', 3]);
  assert.equal(s.avisos.at(-1).tipo, 'lunaLlena'); assert.equal(s.avisos.at(-2).luna, 3);
});
test('exclusión de el cargo de Alguacil según jugadores', () => {
  const s = lista(7, siete); sacar(s, 3, F);
  assert.deepEqual([0, 1, 2, 3].map(i => M.puedeAlguacil(s, i)), [false, false, true, false]);
  const t = lista(5, cinco); sacar(t, 3, F);
  assert.deepEqual([0, 1, 2, 3].map(i => M.puedeAlguacil(t, i)), [true, false, true, false]);
});
test('el jefe como Alguacil gana solo desde la tercera de la banda', () => {
  const s = lista(7, siete); s.banda = 2; M.proponer(s, 6); M.votar(s, todos(s, true));
  assert.equal(s.fase, 'sesionAlcalde');
  const t = lista(7, siete); t.banda = 3; M.proponer(t, 6); M.votar(t, todos(t, true));
  assert.deepEqual([t.ganador, t.motivo], [N, 'jefe-elegido']);
  const u = lista(7, siete); u.banda = 3; M.proponer(u, 1); M.votar(u, todos(u, true));
  assert.equal(u.avisos[0].descartadoJefe, true);
});
test('victorias por órdenes', () => {
  const s = lista(7, siete); s.pueblo = 4; sacar(s, 1, F); assert.equal(s.motivo, 'ordenes-pueblo');
  const t = lista(7, siete); t.banda = 5; sacar(t, 1, N); assert.equal(t.motivo, 'ordenes-banda');
});
test('registrar: una sola vez por persona', () => {
  const s = lista(7, siete); s.banda = 1; sacar(s, 1, N);
  assert.equal(s.poder, 'registrar'); M.usarPoder(s, 6); assert.equal(M.equipo(s.jugadores[s.objetivo]), N);
  M.cerrarPoder(s); assert.equal(s.alcalde, 1);
  s.fase = 'poder'; s.poder = 'registrar'; assert.equal(M.puedeSerObjetivo(s, 6), false);
});
test('ceder el mando y volver al orden de mesa', () => {
  const s = lista(7, siete); s.banda = 2; sacar(s, 1, N); M.usarPoder(s, 5);
  assert.equal(s.alcalde, 5); M.proponer(s, 2); M.votar(s, todos(s, false)); assert.equal(s.alcalde, 1);
});
test('desterrar: jefe, o turno saltado', () => {
  const s = lista(7, siete); s.banda = 3; sacar(s, 2, N); M.usarPoder(s, 1);
  assert.deepEqual([s.alcalde, s.ganador, M.vivos(s).length], [2, null, 6]);
  const t = lista(7, siete); t.banda = 3; sacar(t, 2, N); M.usarPoder(t, 6); assert.equal(t.motivo, 'jefe-desterrado');
});
test('rechazo de órdenes', () => {
  const s = lista(7, siete); s.banda = 5; gobierno(s, 1, [F, N, N]); M.descartar(s, 0);
  M.pedirRechazo(s); M.responderRechazo(s, false);
  assert.equal(M.puedePedirRechazo(s), false); assert.throws(() => M.pedirRechazo(s));
  const t = lista(7, siete); t.banda = 5; gobierno(t, 1, [F, N, N]); M.descartar(t, 0);
  M.pedirRechazo(t); M.responderRechazo(t, true);
  assert.deepEqual([t.luna, t.fase, t.alcalde, t.banda], [1, 'propuesta', 1, 5]);
});
test('12.000 partidas al azar terminan y conservan las 17 cartas', () => {
  const r = n => Math.floor(Math.random() * n), uno = a => a[r(a.length)], fines = {};
  for (let p = 0; p < 12000; p++) {
    let s = M.crear(nombres(5 + p % 6)), pasos = 0;
    while (s.fase !== 'fin') {
      assert.ok(++pasos < 3000);
      const todosI = s.jugadores.map((_, i) => i);
      if (s.fase === 'reparto') M.papelVisto(s);
      else if (s.fase === 'propuesta') { const c = todosI.filter(i => M.puedeAlguacil(s, i)); assert.ok(c.length, 'sin candidatos'); assert.ok(s.mazo.length >= 3); M.proponer(s, uno(c)); }
      else if (s.fase === 'votacion') M.votar(s, Object.fromEntries(M.vivos(s).map(i => [i, Math.random() < .55])));
      else if (s.fase === 'sesionAlcalde') M.descartar(s, r(3));
      else if (s.fase === 'sesionAlguacil') M.puedePedirRechazo(s) && r(2) ? M.pedirRechazo(s) : M.aprobar(s, r(2));
      else if (s.fase === 'rechazo') M.responderRechazo(s, !!r(2));
      else if (s.poder === 'otear') { assert.ok(s.mazo.length >= 3); M.cerrarPoder(s); }
      else if (s.objetivo !== null) M.cerrarPoder(s);
      else { const c = todosI.filter(i => M.puedeSerObjetivo(s, i)); assert.ok(c.length); M.usarPoder(s, uno(c)); }
      const cartas = [...s.mazo, ...s.descartes, ...s.mano];
      assert.equal(cartas.length + s.pueblo + s.banda, 17); assert.equal(cartas.filter(x => x === F).length + s.pueblo, 6);
      assert.ok(s.jugadores[s.alcalde].vivo || s.fase === 'fin');
      s = JSON.parse(JSON.stringify(s));
    }
    fines[s.motivo] = (fines[s.motivo] || 0) + 1;
  }
  console.log(fines); assert.equal(Object.keys(fines).length, 4);
});
