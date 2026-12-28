// Reglas de la sala y, sobre todo, qué recibe cada móvil: node --test pruebas/sala.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../servidor/sala.mjs';
import M from '../js/motor.js';

const NOMBRES = ['Ana', 'Bruno', 'Carla', 'Dani', 'Eva', 'Fran', 'Gara', 'Hugo', 'Inés', 'Yeray'];
const al = n => Math.floor(Math.random() * n), una = l => l[al(l.length)];
const todos = sala => new Set(sala.gente.map(g => g.id));
const llena = n => { const sala = S.nueva('BCDF', 0); NOMBRES.slice(0, n).forEach(x => S.sentar(sala, x, 0)); return sala; };
const hace = (sala, i, ac, x) => S.jugar(sala, sala.gente[i].id, ac, x, sala.paso, 1);
const empezada = n => hace(llena(n), 0, 'empezar');
const repartida = n => { let sala = empezada(n); for (let i = 0; i < n; i++) sala = hace(sala, i, 'visto'); return sala; };
const ve = (sala, i) => S.ver(sala, sala.gente[i].id, todos(sala));

/* Jugada válida al azar: [quién, qué, con qué]. */
function jugada(sala) {
  const s = sala.partida, i = una(S.faltan(sala)), otros = f => una(s.jugadores.map((_, k) => k).filter(f));
  switch (s.fase) {
    case 'reparto': return [i, 'visto'];
    case 'propuesta': return [i, 'proponer', otros(k => M.puedeAlguacil(s, k))];
    case 'votacion': return [i, 'votar', Math.random() < .62];
    case 'sesionAlcalde': return [i, 'descartar', al(3)];
    case 'sesionAlguacil': return M.puedePedirRechazo(s) && Math.random() < .5 ? [i, 'pedirRechazo'] : [i, 'aprobar', al(2)];
    case 'rechazo': return [i, 'responderRechazo', Math.random() < .5];
    case 'poder': return s.poder === 'otear' || s.objetivo !== null ? [i, 'cerrarPoder'] : [i, 'usarPoder', otros(k => M.puedeSerObjetivo(s, k))];
  }
}
function partida(n, cadaPaso) {
  let sala = empezada(n);
  for (let k = 0; sala.partida.fase !== 'fin'; k++) { assert.ok(k < 3000, 'no termina'); cadaPaso?.(sala); sala = hace(sala, ...jugada(sala)); }
  cadaPaso?.(sala);
  return sala;
}

const barajar = l => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = al(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/* Cambia todo lo que la persona `yo` no puede saber, respetando lo que sí sabe. */
function otraVerdad(original, yo) {
  const sala = structuredClone(original), s = sala.partida, sabe = new Set([yo, ...M.conoce(s, yo).map(x => x.i)]);
  const mira = s.fase === 'poder' && yo === s.alcalde;
  if (mira && s.poder === 'registrar' && s.objetivo !== null) sabe.add(s.objetivo);
  const ajenos = s.jugadores.map((_, i) => i).filter(i => !sabe.has(i));
  if (!M.conoce(s, yo).length) { // quien conoce a su equipo ya deduce el resto
    const papeles = barajar(ajenos.map(i => s.jugadores[i].papel));
    ajenos.forEach((i, k) => { s.jugadores[i].papel = papeles[k]; });
  }
  const tiene = (s.fase === 'sesionAlcalde' && yo === s.alcalde) || (s.fase === 'sesionAlguacil' && yo === s.alguacil);
  const vistas = mira && s.poder === 'otear' ? 3 : 0, fijo = s.mazo.slice(0, vistas);
  const resto = barajar([...s.mazo.slice(vistas), ...s.descartes, ...(tiene ? [] : s.mano)]);
  if (!tiene) s.mano = resto.splice(0, s.mano.length);
  s.descartes = resto.splice(0, s.descartes.length);
  s.mazo = [...fijo, ...resto];
  for (const i in s.votos) s.votos[i] = Math.random() < .5;
  for (const g of sala.gente) if (g.llave) g.llave = 'x' + Math.random();
  return sala;
}

test('ningún móvil recibe nada que dependa de lo que esa persona no sabe', () => {
  let comparaciones = 0, distintas = 0;
  for (let r = 0; r < 80; r++) partida(5 + r % 6, sala => {
    if (sala.partida.fase === 'fin') return;
    for (let i = 0; i < sala.gente.length; i++) {
      const otra = otraVerdad(sala, i);
      assert.deepEqual(ve(otra, i), ve(sala, i), `${sala.partida.fase}, jugador ${i}`);
      comparaciones++;
      if (JSON.stringify(otra.partida) !== JSON.stringify(sala.partida)) distintas++;
    }
  });
  assert.ok(distintas > comparaciones * .8 && comparaciones > 15000, `${distintas} de ${comparaciones}`);
});

test('cada secreto llega a quien le toca y a nadie más', () => {
  const vistos = {};
  for (let r = 0; r < 60; r++) partida(5 + r % 6, sala => {
    const s = sala.partida;
    sala.gente.forEach((g, i) => {
      const v = ve(sala, i), texto = JSON.stringify(v);
      for (const x of sala.gente) if (x.llave) assert.ok(!texto.includes(x.llave), 'una llave sale del servidor');
      assert.equal(v.mio.papel, s.jugadores[i].papel);
      assert.equal(v.s.jugadores.some(j => 'papel' in j), s.fase === 'fin');
      const debe = {
        mano: (s.fase === 'sesionAlcalde' && i === s.alcalde) || (s.fase === 'sesionAlguacil' && i === s.alguacil),
        proximas: s.fase === 'poder' && s.poder === 'otear' && i === s.alcalde,
        equipo: s.fase === 'poder' && s.poder === 'registrar' && s.objetivo !== null && i === s.alcalde,
      };
      for (const k in debe) { assert.equal(k in v.mio, debe[k], `${k} en ${s.fase}`); if (debe[k]) vistos[k] = true; }
    });
  });
  assert.deepEqual(Object.keys(vistos).sort(), ['equipo', 'mano', 'proximas']);
});

test('fuera de turno, repetidas o mal formadas, las jugadas no cambian nada', () => {
  const jugadas = ['visto', 'proponer', 'retirar', 'votar', 'descartar', 'aprobar', 'pedirRechazo', 'responderRechazo', 'usarPoder', 'cerrarPoder', '__proto__', 'constructor', undefined, 7];
  const raros = [undefined, null, -1, 99, 1.5, '0', true, false, 0, 1, 2, {}, [0], NaN];
  for (let r = 0; r < 18; r++) partida(5 + r % 6, sala => {
    const s = sala.partida, antes = JSON.stringify(sala), debe = S.faltan(sala);
    for (let k = 0; k < 40; k++) {
      const i = al(sala.gente.length), ac = una(jugadas);
      const permitida = debe.includes(i) || (s.fase === 'votacion' && s.jugadores[i].vivo && ac === 'votar') || (ac === 'visto' && s.fase === 'reparto') || (ac === 'retirar' && i === s.alcalde);
      if (!permitida) assert.throws(() => hace(sala, i, ac, una(raros)), `${ac} de ${i} en ${s.fase}`);
      else try { hace(sala, i, ac, una(raros)); } catch { /* datos no válidos */ }
      assert.throws(() => S.jugar(sala, sala.gente[i].id, ac, 0, sala.paso - 1, 1), /otro momento/);
      assert.throws(() => S.jugar(sala, 9999, ac, 0, sala.paso, 1));
    }
    assert.equal(JSON.stringify(sala), antes);
  });
});

test('votar: se puede cambiar, no se sabe qué ha votado nadie y se cuenta al votar el último', () => {
  let sala = repartida(5);
  const a = sala.partida.alcalde, c = (a + 1) % 5;
  sala = hace(sala, a, 'proponer', c);
  const paso = sala.paso;
  for (const i of [0, 1, 2, 3]) sala = hace(sala, i, 'votar', false);
  assert.deepEqual(S.faltan(sala), [4]);
  assert.equal(sala.paso, paso, 'votar no invalida lo que hacen los demás');
  assert.deepEqual(ve(sala, 4).s.votos, {});
  assert.doesNotMatch(JSON.stringify(ve(sala, 0)), /"si"|"votado"/);
  sala = hace(sala, 0, 'votar', true);
  sala = hace(sala, 4, 'votar', false);
  assert.deepEqual(sala.avisos.at(-1).si, [0]);
  assert.throws(() => S.jugar(sala, sala.gente[0].id, 'votar', true, paso, 1), 'un voto que llega tarde no cuenta para la siguiente');
});

test('entrar: nombres, sala llena y partida empezada', () => {
  const sala = llena(9);
  assert.throws(() => S.sentar(sala, ' ana ', 0), /ese nombre/);
  assert.throws(() => S.sentar(sala, ' \u200b ', 0), /Escribe/);
  assert.throws(() => S.sentar(sala, 'x'.repeat(15), 0), /letras/);
  S.sentar(sala, '  Luz   María ', 0);
  assert.equal(sala.gente[9].nombre, 'Luz María');
  assert.throws(() => S.sentar(sala, 'Otra', 0), /llena/);
  assert.throws(() => S.sentar(empezada(5), 'Otra', 0), /empezado/);
  assert.throws(() => hace(llena(4), 0, 'empezar'), /al menos 5/);
});

test('solo el anfitrión ordena, expulsa, empieza, cancela, libera y cierra', () => {
  for (const [ac, x] of [['mover', [2, 0]], ['expulsar', 2], ['empezar'], ['cerrar']]) assert.throws(() => hace(llena(6), 1, ac, x), /anfitrión/);
  for (const [ac, x] of [['cancelar'], ['liberar', 2], ['cerrar'], ['otra'], ['reunir']]) assert.throws(() => hace(repartida(6), 1, ac, x), /anfitrión/);
  const orden = s => s.gente.map(g => g.nombre[0]).join('');
  for (const x of [undefined, 2, [2], [2, 6], [-1, 0], [0, 1, 2], ['0', 1], [1.5, 0]]) assert.throws(() => hace(llena(6), 0, 'mover', x));
  let sala = hace(llena(6), 0, 'mover', [5, 1]);
  assert.equal(orden(sala), 'AFBCDE');
  sala = hace(sala, 0, 'mover', [0, 3]);
  assert.equal(orden(sala), 'FBCADE');
  assert.equal(ve(sala, 3).anfitrion, 3, 'el anfitrión lo sigue siendo en cualquier puesto');
  const jugada = hace(sala, 3, 'empezar');
  assert.equal(jugada.partida.jugadores.map(j => j.nombre[0]).join(''), 'FBCADE', 'el turno sigue ese orden');
  assert.throws(() => hace(jugada, 3, 'mover', [0, 1]), /empezado/);
  sala = hace(hace(sala, 3, 'mover', [3, 0]), 0, 'mover', [2, 1]);
  sala = hace(sala, 0, 'expulsar', 1);
  assert.equal(sala.gente.length, 5);
  assert.throws(() => hace(sala, 0, 'expulsar', 0));
  sala = hace(hace(sala, 0, 'empezar'), 0, 'cancelar');
  assert.equal(sala.partida, null);
  assert.equal(ve(sala, 1).mio, null, 'al cancelar no se revela nada');
});

test('dejar libre un sitio: el móvil anterior pierde el suyo, otro lo ocupa y se avisa', () => {
  let sala = repartida(6);
  const id = sala.gente[3].id, llave = sala.gente[3].llave, papel = sala.partida.jugadores[3].papel;
  assert.throws(() => S.ocupar(structuredClone(sala), 3, 0), /no está libre/);
  const paso = sala.paso;
  sala = hace(sala, 0, 'liberar', 3);
  assert.equal(sala.paso, paso);
  assert.ok(!sala.gente.some(g => g.id === id || g.llave === llave));
  assert.deepEqual(S.libres(sala), [{ i: 3, nombre: 'Dani' }]);
  S.ocupar(sala, 3, 0);
  assert.equal(ve(sala, 3).mio.papel, papel);
  assert.deepEqual(sala.avisos.slice(-2).map(a => a.tipo), ['libre', 'ocupado']);
  assert.equal(ve(sala, 1).s.cambios.length, 2);
  assert.throws(() => S.ocupar(sala, 3, 0), /no está libre/);
});

test('irse: en la sala se quita, en partida deja el sitio libre, y el anfitrión pasa el relevo', () => {
  let sala = hace(llena(6), 0, 'salir');
  assert.equal(sala.gente.length, 5);
  assert.equal(sala.gente.findIndex(g => g.id === sala.anfitrion), 0);
  sala = hace(repartida(6), 0, 'salir');
  assert.equal(sala.gente.length, 6);
  assert.equal(sala.gente.findIndex(g => g.id === sala.anfitrion), 1);
  assert.deepEqual(S.libres(sala).map(x => x.i), [0]);
  assert.equal(hace(llena(1), 0, 'salir').cerrada, true);
});

test('quien creó la sala recupera el mando al volver, pero no si dejó su sitio', () => {
  const sala = S.nueva('BCDF', 0); for (const n of ['Ana', 'Bruno', 'Carla', 'Dani', 'Eva']) S.sentar(sala, n, 0);
  const ids = sala.gente.map(g => g.id); for (const id of ids) S.llega(sala, id);
  assert.equal(sala.anfitrion, ids[0]);
  sala.gente[0].desde = 1000; S.vigilar(sala, new Set(ids.slice(1)), 1000 + 61e3); assert.equal(sala.anfitrion, ids[1]);
  S.llega(sala, ids[2]); assert.equal(sala.anfitrion, ids[1], 'otra persona que vuelve no cambia nada');
  S.llega(sala, ids[0]); assert.equal(sala.anfitrion, ids[0]); assert.equal(sala.gente[0].desde, null);
  const otra = S.jugar(sala, ids[0], 'salir', undefined, sala.paso, 0); assert.equal(otra.anfitrion, ids[1]);
  S.llega(otra, ids[1]); assert.equal(otra.anfitrion, ids[1]);
});

test('relevo del anfitrión al minuto sin conexión, solo a alguien conectado', () => {
  const sala = llena(5), con = new Set(sala.gente.slice(2).map(g => g.id));
  sala.gente[0].desde = 1000;
  assert.equal(S.vigilar(sala, con, 60000), false);
  assert.equal(S.vigilar(sala, new Set(), 62000), false);
  assert.equal(S.vigilar(sala, con, 62000), true);
  assert.equal(sala.anfitrion, sala.gente[2].id);
});

test('al acabar, otra con los mismos o volver a la sala; quien se fue ya no está', () => {
  let sala = partida(7);
  assert.equal(S.caduca(sala) - sala.actividad, 30 * 60e3);
  sala = hace(sala, 6, 'salir');
  const otra = hace(sala, 0, 'otra');
  assert.equal(otra.partida.jugadores.length, 6);
  assert.equal(otra.partida.fase, 'reparto');
  assert.ok(otra.ultimoAviso >= sala.ultimoAviso);
  assert.equal(hace(sala, 0, 'reunir').partida, null);
});

test('los códigos usan solo letras claras', () => {
  const v = new Set();
  for (let i = 0; i < 3000; i++) { const c = S.codigoAlAzar(); assert.match(c, S.CODIGO); [...c].forEach(x => v.add(x)); }
  assert.equal(v.size, 17);
});
