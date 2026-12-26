/* Motor de reglas de SecretWolf. Sin interfaz: recibe un estado (JSON puro), lo valida y lo cambia.
   La especificación está en REGLAS.md. */
(function (raiz) {
  'use strict';

  const BANDA_POR_JUGADORES = { 5: 1, 6: 1, 7: 2, 8: 2, 9: 3, 10: 3 }; // sin contar al jefe
  const PODERES = {
    pequena: [null, null, 'otear', 'desterrar', 'desterrar'],
    mediana: [null, 'registrar', 'ceder', 'desterrar', 'desterrar'],
    grande: ['registrar', 'registrar', 'ceder', 'desterrar', 'desterrar'],
  };
  const META_PUEBLO = 5, META_BANDA = 6, MAX_MAREJADA = 3;

  function azar(n) {
    const c = raiz.crypto;
    if (!c || !c.getRandomValues) return Math.floor(Math.random() * n);
    const tope = Math.floor(2 ** 32 / n) * n, v = new Uint32Array(1);
    do c.getRandomValues(v); while (v[0] >= tope);
    return v[0] % n;
  }

  function barajar(lista) {
    const a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = azar(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const poderes = n => PODERES[n <= 6 ? 'pequena' : n <= 8 ? 'mediana' : 'grande'];
  const equipo = j => (j.papel === 'pueblo' ? 'pueblo' : 'banda');
  const vivos = s => s.jugadores.map((_, i) => i).filter(i => s.jugadores[i].vivo);

  function exigir(condicion, texto) { if (!condicion) throw new Error(texto); }
  function enFase(s, fase) { exigir(s.fase === fase, `Se esperaba la fase ${fase}, no ${s.fase}`); }

  function crear(nombres, modoVoto) {
    const n = nombres.length;
    exigir(n >= 5 && n <= 10, 'Hacen falta entre 5 y 10 jugadores');
    const deBanda = BANDA_POR_JUGADORES[n];
    const papeles = barajar(['jefe', ...Array(deBanda).fill('banda'), ...Array(n - 1 - deBanda).fill('pueblo')]);
    const primero = azar(n);
    return {
      version: 1,
      modoVoto: modoVoto || 'pulgar',
      jugadores: nombres.map((nombre, i) => ({ nombre, papel: papeles[i], vivo: true, registrado: false })),
      mazo: barajar([...Array(6).fill('pueblo'), ...Array(11).fill('banda')]),
      descartes: [], mano: [],
      pueblo: 0, banda: 0, marejada: 0, ronda: 1,
      turno: primero,      // a quién le toca por orden de mesa
      alcaldia: primero,   // quién ocupa la Alcaldía ahora (distinto de turno si se cedió el mando)
      capitania: null,
      ultimo: null,        // último gobierno elegido: { a, c }
      rechazoNegado: false,
      poder: null, objetivo: null,
      fase: 'reparto', visto: 0,
      votos: {},
      avisos: [],          // momentos públicos pendientes de enseñar
      cronica: [],
      ganador: null, motivo: null,
    };
  }

  /* Lo que sabe un jugador de los demás al empezar. */
  function conoce(s, i) {
    const yo = s.jugadores[i], n = s.jugadores.length;
    if (yo.papel === 'pueblo' || (yo.papel === 'jefe' && n > 6)) return [];
    return s.jugadores.map((j, k) => ({ i: k, papel: j.papel })).filter(x => x.i !== i && x.papel !== 'pueblo');
  }

  function papelVisto(s) {
    enFase(s, 'reparto');
    if (++s.visto < s.jugadores.length) return;
    s.fase = 'propuesta';
    s.avisos.push({ tipo: 'inicio', a: s.alcaldia });
  }

  function puedeCapitania(s, i) {
    if (i === s.alcaldia || !s.jugadores[i].vivo) return false;
    if (!s.ultimo) return true;
    if (i === s.ultimo.c) return false;
    return !(i === s.ultimo.a && vivos(s).length > 5);
  }

  function proponer(s, i) {
    enFase(s, 'propuesta');
    exigir(puedeCapitania(s, i), 'Esa persona no puede ocupar la Capitanía');
    s.capitania = i;
    s.votos = {};
    s.fase = 'votacion';
  }

  function retirarPropuesta(s) {
    enFase(s, 'votacion');
    exigir(!Object.keys(s.votos).length, 'Ya hay votos');
    s.capitania = null;
    s.fase = 'propuesta';
  }

  function votar(s, votos) {
    enFase(s, 'votacion');
    const electores = vivos(s);
    exigir(electores.every(i => typeof votos[i] === 'boolean'), 'Faltan votos');
    const si = electores.filter(i => votos[i]), no = electores.filter(i => !votos[i]);
    const elegido = si.length > electores.length / 2;
    const entrada = { ronda: s.ronda, a: s.alcaldia, c: s.capitania, si, no, elegido, orden: null };
    s.cronica.push(entrada);
    s.votos = {};
    const aviso = { tipo: 'voto', a: s.alcaldia, c: s.capitania, si, no, elegido };
    s.avisos.push(aviso);
    if (!elegido) {
      subirMarejada(s);
      aviso.marejada = Math.min(MAX_MAREJADA, s.fase === 'fin' || s.marejada === 0 ? MAX_MAREJADA : s.marejada);
      return;
    }
    s.marejada = 0;
    s.ultimo = { a: s.alcaldia, c: s.capitania };
    if (s.banda >= 3) {
      if (s.jugadores[s.capitania].papel === 'jefe') return terminar(s, 'banda', 'jefe-elegido');
      aviso.descartadoJefe = true;
    }
    s.mano = s.mazo.splice(0, 3);
    s.rechazoNegado = false;
    s.fase = 'sesionAlcaldia';
  }

  function descartar(s, k) {
    enFase(s, 'sesionAlcaldia');
    exigir(k >= 0 && k < 3, 'Carta no válida');
    s.descartes.push(...s.mano.splice(k, 1));
    s.fase = 'sesionCapitania';
  }

  function aprobar(s, k) {
    enFase(s, 'sesionCapitania');
    exigir(k === 0 || k === 1, 'Carta no válida');
    const orden = s.mano[k];
    s.descartes.push(s.mano[1 - k]);
    s.mano = [];
    s.cronica[s.cronica.length - 1].orden = orden;
    colocar(s, orden);
    const poder = orden === 'banda' && !s.ganador ? poderes(s.jugadores.length)[s.banda - 1] : null;
    s.avisos.push({ tipo: 'orden', orden, total: s[orden], poder, a: s.alcaldia, rechazo: orden === 'banda' && s.banda === 5 });
    if (s.ganador) return;
    rebarajar(s);
    if (poder) { s.poder = poder; s.objetivo = null; s.fase = 'poder'; } else siguiente(s);
  }

  const puedePedirRechazo = s => s.fase === 'sesionCapitania' && s.banda >= 5 && !s.rechazoNegado;

  function pedirRechazo(s) {
    exigir(puedePedirRechazo(s), 'Ahora no se puede pedir el rechazo');
    s.fase = 'rechazo';
  }

  function responderRechazo(s, acepta) {
    enFase(s, 'rechazo');
    if (!acepta) { s.rechazoNegado = true; s.fase = 'sesionCapitania'; return; }
    s.descartes.push(...s.mano);
    s.mano = [];
    s.cronica[s.cronica.length - 1].orden = 'rechazada';
    s.avisos.push({ tipo: 'rechazo', a: s.alcaldia, c: s.capitania });
    rebarajar(s);
    subirMarejada(s);
  }

  function puedeSerObjetivo(s, i) {
    return i !== s.alcaldia && s.jugadores[i].vivo && !(s.poder === 'registrar' && s.jugadores[i].registrado);
  }

  /* Poderes con objetivo. «registrar» deja el resultado pendiente de ver hasta cerrarPoder(). */
  function usarPoder(s, i) {
    enFase(s, 'poder');
    exigir(s.poder !== 'otear' && s.objetivo === null && puedeSerObjetivo(s, i), 'Objetivo no válido');
    const ultima = s.cronica[s.cronica.length - 1];
    ultima.poder = s.poder;
    ultima.objetivo = i;
    if (s.poder === 'registrar') {
      s.jugadores[i].registrado = true;
      s.objetivo = i;
    } else if (s.poder === 'ceder') {
      s.poder = null;
      nuevaRonda(s, i);
    } else {
      s.jugadores[i].vivo = false;
      s.poder = null;
      const jefe = s.jugadores[i].papel === 'jefe';
      s.avisos.push({ tipo: 'destierro', i, jefe });
      if (jefe) terminar(s, 'pueblo', 'jefe-desterrado'); else siguiente(s);
    }
  }

  /* Fin de los poderes que consisten en mirar: registrar y otear. */
  function cerrarPoder(s) {
    enFase(s, 'poder');
    exigir(s.poder === 'otear' || s.objetivo !== null, 'El poder no se ha usado');
    if (s.poder === 'otear') s.cronica[s.cronica.length - 1].poder = 'otear';
    s.poder = null;
    s.objetivo = null;
    siguiente(s);
  }

  // ---------- internos ----------

  function colocar(s, orden) {
    s[orden]++;
    if (s.pueblo >= META_PUEBLO) terminar(s, 'pueblo', 'ordenes-pueblo');
    else if (s.banda >= META_BANDA) terminar(s, 'banda', 'ordenes-banda');
  }

  function rebarajar(s) {
    if (s.mazo.length >= 3) return;
    s.mazo = barajar([...s.mazo, ...s.descartes]);
    s.descartes = [];
  }

  function subirMarejada(s) {
    if (++s.marejada >= MAX_MAREJADA) {
      s.marejada = 0;
      s.ultimo = null;
      const orden = s.mazo.shift();
      colocar(s, orden);
      s.avisos.push({ tipo: 'temporal', orden, total: s[orden], rechazo: orden === 'banda' && s.banda === 5 });
      s.cronica.push({ ronda: s.ronda, temporal: true, orden });
      if (s.ganador) return;
      rebarajar(s);
    }
    siguiente(s);
  }

  function siguiente(s) {
    const n = s.jugadores.length;
    do s.turno = (s.turno + 1) % n; while (!s.jugadores[s.turno].vivo);
    nuevaRonda(s, s.turno);
  }

  function nuevaRonda(s, alcaldia) {
    s.alcaldia = alcaldia;
    s.capitania = null;
    s.ronda++;
    s.fase = 'propuesta';
  }

  function terminar(s, ganador, motivo) {
    s.ganador = ganador;
    s.motivo = motivo;
    s.fase = 'fin';
  }

  raiz.Motor = {
    META_PUEBLO, META_BANDA, MAX_MAREJADA, poderes, equipo, vivos, crear, conoce, papelVisto, puedeCapitania, proponer, retirarPropuesta,
    votar, descartar, aprobar, puedePedirRechazo, pedirRechazo, responderRechazo, puedeSerObjetivo, usarPoder, cerrarPoder,
  };
  if (typeof module !== 'undefined') module.exports = raiz.Motor;
})(typeof globalThis !== 'undefined' ? globalThis : this);
