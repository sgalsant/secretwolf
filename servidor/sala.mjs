/* La sala: quién está, qué jugada puede hacer cada cual y qué ve cada móvil. Sin red ni almacenamiento.
   La especificación está en CONEXION.md. Una sala es JSON puro. */
import M from '../js/motor.js';

export const VERSION = 1; // cambia cuando los móviles y el servidor dejan de entenderse; igual que en js/sala.js
export const MIN = 5, MAX = 10, LETRAS_NOMBRE = 14;
const RELEVO = 60e3, TRAS_ACABAR = 30 * 60e3, SIN_ACTIVIDAD = 2 * 3600e3, AVISOS = 6;
const LETRAS = 'BCDFGHJKLMNPRSTXZ'; // sin vocales, para que no salgan palabras, ni letras que se confundan
export const CODIGO = new RegExp(`^[${LETRAS}]{4}$`);

const octetos = n => crypto.getRandomValues(new Uint8Array(n));
export function codigoAlAzar() {
  let c = '';
  while (c.length < 4) { const [x] = octetos(1); if (x < 255 - 255 % LETRAS.length) c += LETRAS[x % LETRAS.length]; }
  return c;
}
const llaveNueva = () => Array.from(octetos(16), x => x.toString(16).padStart(2, '0')).join('');

function exigir(condicion, texto) { if (!condicion) throw new Error(texto); }
const indice = (sala, id) => sala.gente.findIndex(g => g.id === id);
const cuantos = sala => sala.gente.length;

export const nueva = (codigo, ahora) => ({
  codigo, siguiente: 1, gente: [], creador: null, anfitrion: null, partida: null, vistos: [], cambios: [],
  avisos: [], ultimoAviso: 0, // momentos públicos numerados: cada móvil recuerda hasta cuál ha leído
  paso: 0,                    // cambia con cada situación nueva: una jugada pensada para otra no cuenta
  nota: '', cerrada: false, actividad: ahora,
});

export function avisar(sala, aviso) {
  sala.avisos = [...sala.avisos, { ...aviso, n: ++sala.ultimoAviso }].slice(-AVISOS);
}

// ---------- entrar y salir ----------
export function limpiarNombre(x) {
  const n = String(x ?? '').normalize('NFC').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim();
  exigir(n, 'Escribe tu nombre.');
  exigir(n.length <= LETRAS_NOMBRE, `El nombre puede tener ${LETRAS_NOMBRE} letras como mucho.`);
  return n;
}

export function sentar(sala, nombre, ahora) {
  const n = limpiarNombre(nombre);
  exigir(!sala.partida, 'La partida ya ha empezado.');
  exigir(cuantos(sala) < MAX, 'La sala está llena: sois 10.');
  exigir(!sala.gente.some(g => g.nombre.toLowerCase() === n.toLowerCase()), 'Ya hay alguien con ese nombre.');
  const g = { id: sala.siguiente++, nombre: n, llave: llaveNueva(), desde: ahora }; // sin conexión hasta que salude
  sala.gente.push(g);
  sala.creador ??= g.id;
  sala.anfitrion ??= g.id;
  sala.paso++;
  sala.nota = '';
  return g.llave;
}

export const libres = sala => sala.gente.flatMap((g, i) => g.llave ? [] : [{ i, nombre: g.nombre }]);

/* Otro móvil ocupa un sitio que se dejó libre. Verá su papel, así que se avisa a toda la mesa. */
export function ocupar(sala, i, ahora) {
  const g = sala.gente[i];
  exigir(g && !g.llave && sala.partida, 'Ese sitio no está libre.');
  g.llave = llaveNueva();
  g.desde = ahora;
  sala.cambios.push({ i, ronda: sala.partida.ronda, tipo: 'ocupado' });
  avisar(sala, { tipo: 'ocupado', i });
  return g.llave;
}

/* Alguien se conecta. Quien creó la sala recupera el mando al volver: es normal que salga un rato a pasar el código. */
export function llega(sala, id) {
  sala.gente[indice(sala, id)].desde = null;
  if (id === sala.creador) sala.anfitrion = id;
}

function relevar(sala, conectados) {
  const n = cuantos(sala), i = Math.max(0, indice(sala, sala.anfitrion));
  const orden = sala.gente.map((_, k) => sala.gente[(i + 1 + k) % n]).filter(g => g.llave && g.id !== sala.anfitrion);
  const g = orden.find(x => !conectados || conectados.has(x.id));
  if (g) sala.anfitrion = g.id;
  return !!g;
}

function vaciarSitio(sala, i) {
  const g = sala.gente[i];
  g.llave = null;
  g.id = sala.siguiente++; // así el móvil anterior deja de tener sitio
  g.desde = null;
  sala.cambios.push({ i, ronda: sala.partida.ronda, tipo: 'libre' });
  avisar(sala, { tipo: 'libre', i });
}

/* Pasa el tiempo: si el anfitrión lleva un minuto sin conexión, le releva la siguiente persona. */
export function vigilar(sala, conectados, ahora) {
  const a = sala.gente[indice(sala, sala.anfitrion)];
  if (!a || conectados.has(a.id) || !a.desde || ahora - a.desde < RELEVO) return false;
  return relevar(sala, conectados);
}
export const caduca = sala => sala.actividad + (sala.partida?.fase === 'fin' ? TRAS_ACABAR : SIN_ACTIVIDAD);

// ---------- a quién se espera ----------
export function faltan(sala) {
  const s = sala.partida;
  switch (s?.fase) {
    case 'reparto': return s.jugadores.map((_, i) => i).filter(i => !sala.vistos.includes(i));
    case 'votacion': return M.vivos(s).filter(i => !(i in s.votos));
    case 'propuesta': case 'sesionAlcalde': case 'rechazo': case 'poder': return [s.alcalde];
    case 'sesionAlguacil': return [s.alguacil];
    default: return [];
  }
}

// ---------- jugadas ----------
function empezar(sala) {
  exigir(cuantos(sala) >= MIN, `Hacen falta al menos ${MIN} personas.`);
  sala.partida = M.crear(sala.gente.map(g => g.nombre), 'sala');
  sala.vistos = []; sala.cambios = []; sala.avisos = []; sala.nota = '';
}
const aLaSala = (sala, nota) => {
  sala.partida = null; sala.vistos = []; sala.cambios = []; sala.avisos = []; sala.nota = nota;
  sala.gente = sala.gente.filter(g => g.llave);
};
const entero = (x, n) => exigir(Number.isInteger(x) && x >= 0 && x < n, 'Elección no válida');

/* Cada jugada dice quién puede hacerla y en qué momento. `f` devuelve false si la situación sigue siendo la misma. */
const deAlcalde = (s, yo) => yo === s.alcalde, deAlguacil = (s, yo) => yo === s.alguacil;
const JUGADAS = {
  visto: { puede: (s, yo) => s.fase === 'reparto', f(sala, s, yo) {
    if (!sala.vistos.includes(yo)) sala.vistos.push(yo);
    if (sala.vistos.length < s.jugadores.length) return false;
    while (s.fase === 'reparto') M.papelVisto(s);
  } },
  proponer: { puede: deAlcalde, f(sala, s, yo, x) { entero(x, cuantos(sala)); M.proponer(s, x); } },
  retirar: { puede: deAlcalde, f(sala, s) { M.retirarPropuesta(s); } },
  votar: { puede: (s, yo) => s.fase === 'votacion' && s.jugadores[yo].vivo, f(sala, s, yo, x) {
    exigir(typeof x === 'boolean', 'Voto no válido');
    s.votos[yo] = x;
    if (faltan(sala).length) return false;
    M.votar(s, s.votos);
  } },
  descartar: { puede: deAlcalde, f(sala, s, yo, x) { entero(x, 3); M.descartar(s, x); } },
  aprobar: { puede: deAlguacil, f(sala, s, yo, x) { entero(x, 2); M.aprobar(s, x); } },
  pedirRechazo: { puede: deAlguacil, f(sala, s) { M.pedirRechazo(s); } },
  responderRechazo: { puede: deAlcalde, f(sala, s, yo, x) { exigir(typeof x === 'boolean', 'Respuesta no válida'); M.responderRechazo(s, x); } },
  usarPoder: { puede: deAlcalde, f(sala, s, yo, x) {
    entero(x, cuantos(sala));
    const { poder } = s;
    M.usarPoder(s, x);
    if (poder !== 'desterrar') s.avisos.push({ tipo: poder, a: yo, i: x }); // el destierro ya tiene su aviso
  } },
  cerrarPoder: { puede: deAlcalde, f(sala, s) { M.cerrarPoder(s); } },
};

const ANFITRION = {
  mover(sala, yo, x) { // [quién, a qué puesto]: los demás se corren
    exigir(!sala.partida, 'Ya ha empezado');
    exigir(Array.isArray(x) && x.length === 2, 'Movimiento no válido');
    for (const k of x) entero(k, cuantos(sala));
    sala.gente.splice(x[1], 0, ...sala.gente.splice(x[0], 1));
  },
  expulsar(sala, yo, x) { exigir(!sala.partida, 'Ya ha empezado'); entero(x, cuantos(sala)); exigir(x !== yo, 'No puedes expulsarte'); sala.gente.splice(x, 1); },
  empezar(sala) { exigir(!sala.partida, 'Ya ha empezado'); empezar(sala); },
  otra(sala) { exigir(sala.partida?.fase === 'fin', 'La partida no ha terminado'); aLaSala(sala, ''); empezar(sala); },
  reunir(sala) { exigir(sala.partida?.fase === 'fin', 'La partida no ha terminado'); aLaSala(sala, ''); },
  cancelar(sala) { exigir(sala.partida && sala.partida.fase !== 'fin', 'No hay partida'); aLaSala(sala, 'Se ha cancelado la partida.'); },
  liberar(sala, yo, x) {
    exigir(sala.partida && sala.partida.fase !== 'fin', 'No hay partida');
    entero(x, cuantos(sala)); exigir(x !== yo && sala.gente[x].llave, 'Ese sitio no se puede dejar libre');
    vaciarSitio(sala, x);
    return false;
  },
  cerrar(sala) { sala.cerrada = true; },
};

/* Irse: antes de empezar o al acabar se deja la sala; a mitad de partida el sitio queda libre para otro móvil. */
function salir(sala, yo) {
  const eraAnfitrion = sala.gente[yo].id === sala.anfitrion, enJuego = sala.partida && sala.partida.fase !== 'fin';
  if (eraAnfitrion && !relevar(sala)) { sala.cerrada = true; return; }
  if (enJuego) { vaciarSitio(sala, yo); return false; }
  if (sala.partida) { sala.gente[yo].llave = null; sala.gente[yo].id = sala.siguiente++; return false; }
  sala.gente.splice(yo, 1);
}

/* Aplica una jugada y devuelve la sala resultante. Si no es válida lanza un error y la original no cambia. */
export function jugar(original, id, ac, x, paso, ahora) {
  const sala = structuredClone(original), yo = indice(sala, id), s = sala.partida;
  exigir(yo >= 0, 'No tienes sitio en la sala');
  exigir(paso === sala.paso, 'Esa jugada era para otro momento');
  let misma;
  if (Object.hasOwn(JUGADAS, ac)) {
    exigir(s && JUGADAS[ac].puede(s, yo), 'No te toca');
    misma = JUGADAS[ac].f(sala, s, yo, x) === false;
    for (const a of s.avisos.splice(0)) avisar(sala, a);
  } else if (ac === 'salir') misma = salir(sala, yo) === false;
  else {
    exigir(Object.hasOwn(ANFITRION, ac), 'Jugada desconocida');
    exigir(id === sala.anfitrion, 'Solo puede hacerlo el anfitrión');
    misma = ANFITRION[ac](sala, yo, x) === false;
  }
  if (!misma) sala.paso++;
  sala.actividad = ahora;
  return sala;
}

// ---------- lo que ve cada móvil ----------
/* Única salida de datos hacia un móvil. Se construye dato a dato con lo que esa persona puede saber:
   lo que no aparece aquí no sale del servidor. */
export function ver(sala, id, conectados) {
  const yo = indice(sala, id), s = sala.partida;
  const v = {
    t: 'estado', codigo: sala.codigo, yo, anfitrion: indice(sala, sala.anfitrion), paso: sala.paso, nota: sala.nota,
    gente: sala.gente.map(g => ({ nombre: g.nombre, conectado: conectados.has(g.id), libre: !g.llave })),
    avisos: sala.avisos, ultimoAviso: sala.ultimoAviso, faltan: faltan(sala), s: null, mio: null,
  };
  if (!s) return v;
  const fin = s.fase === 'fin';
  v.s = {
    jugadores: s.jugadores.map(j => ({ nombre: j.nombre, vivo: j.vivo, registrado: j.registrado, ...(fin ? { papel: j.papel } : {}) })),
    fase: s.fase, ronda: s.ronda, alcalde: s.alcalde, alguacil: s.alguacil, ultimo: s.ultimo,
    pueblo: s.pueblo, banda: s.banda, luna: s.luna, mazo: s.mazo.length, descartes: s.descartes.length,
    poder: s.poder, objetivo: s.objetivo, rechazoNegado: s.rechazoNegado,
    cronica: s.cronica, cambios: sala.cambios, avisos: [], votos: {}, ganador: s.ganador, motivo: s.motivo,
  };
  const mio = v.mio = { papel: s.jugadores[yo].papel, conoce: M.conoce(s, yo) };
  if (s.fase === 'sesionAlcalde' && yo === s.alcalde) mio.mano = s.mano;
  if (s.fase === 'sesionAlguacil' && yo === s.alguacil) mio.mano = s.mano;
  if (s.fase === 'poder' && yo === s.alcalde) {
    if (s.poder === 'otear') mio.proximas = s.mazo.slice(0, 3);
    if (s.poder === 'registrar' && s.objetivo !== null) mio.equipo = M.equipo(s.jugadores[s.objetivo]);
  }
  return v;
}
