/* Banco de pruebas: crea una sala, sienta a todos y enseña la pantalla de cada móvil en la misma página. */
import * as simulado from './servidor.mjs';

const M = window.Motor, $ = id => document.getElementById(id), al = l => l[Math.floor(Math.random() * l.length)], pausa = ms => new Promise(r => setTimeout(r, ms));
const NOMBRES = ['Ana', 'Bruno', 'Carla', 'Dani', 'Eva', 'Fran', 'Gara', 'Hugo', 'Inés', 'Yeray'];
const FASES = { reparto: 'ver los papeles', propuesta: 'proponer Alguacil', votacion: 'votar', sesionAlcalde: 'descartar una orden', sesionAlguacil: 'aprobar una orden', rechazo: 'responder al rechazo', poder: 'usar el poder', fin: 'partida terminada' };
const banco = window.banco = { moviles: [], simulado };
let ocupado = false;

/* Cada móvil recuerda lo suyo aquí, sin tocar lo que guarda el juego en este navegador. */
function memoria() {
  const m = new Map();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } };
}
const decir = (t, mal = false) => { $('estado').textContent = t; $('estado').classList.toggle('mal', mal); };

async function servidorReal(ruta, datos) {
  const { SERVIDOR_SALAS } = window;
  const r = await fetch(SERVIDOR_SALAS + ruta, { method: 'POST', body: JSON.stringify(datos), signal: AbortSignal.timeout(10e3) });
  return r.json();
}

async function crear() {
  const real = $('modo').value === 'real', pedir = real ? servidorReal : simulado.pedir, n = Number($('cuantos').value);
  $('crear').disabled = true;
  decir('Creando la sala…');
  try {
    const sitios = [await pedir('/crear', { nombre: NOMBRES[0], clave: $('clave').value })];
    for (const nombre of NOMBRES.slice(1, n)) { if (sitios[0].error) break; sitios.push(await pedir('/entrar', { codigo: sitios[0].codigo, nombre })); }
    const mal = sitios.find(s => s.error);
    if (mal) return decir(mal.error, true);
    for (const m of banco.moviles) m.ws?.close();
    banco.simulado = real ? null : simulado;
    $('moviles').replaceChildren();
    banco.moviles = sitios.map((s, k) => movil(k, s));
    banco.moviles.forEach(m => m.cargar());
    $('mandos').hidden = false;
  } catch { decir('No se puede conectar con el servidor de Cloudflare.', true); } finally { $('crear').disabled = false; }
}

function movil(k, { codigo, llave }) {
  const caja = document.createElement('section'), m = { nombre: NOMBRES[k], memoria: memoria(), sinRed: false, v: null, ws: null };
  m.memoria.setItem('secretwolf.sala', JSON.stringify({ codigo, llave }));
  caja.className = 'movil';
  caja.innerHTML = `<div class="cab"><b>${m.nombre}</b><button data-que="red" aria-pressed="false">Sin red</button><button data-que="recargar">Recargar</button><button data-que="ampliar" aria-pressed="false">Ampliar</button></div><div class="marco"><iframe title="Móvil de ${m.nombre}"></iframe></div>`;
  $('moviles').append(caja);
  const marco = m.marco = caja.querySelector('iframe');
  m.cargar = () => { marco.src = `movil.html?n=${k}`; };
  m.llega = v => { m.v = v.t === 'estado' ? v : null; caja.classList.toggle('toca', !!m.v?.faltan.includes(m.v.yo)); resumen(); };
  m.jugar = (ac, x) => m.ws.send(JSON.stringify({ t: 'jugar', ac, x, paso: m.v.paso }));
  caja.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.que === 'recargar') marco.contentWindow.location.reload();
    if (b.dataset.que === 'red') { m.sinRed = !m.sinRed; b.setAttribute('aria-pressed', m.sinRed); if (m.sinRed) { m.ws?.close(); caja.classList.remove('toca'); } }
    if (b.dataset.que === 'ampliar') b.setAttribute('aria-pressed', caja.classList.toggle('grande'));
  });
  return m;
}

const activos = () => banco.moviles.filter(m => m.v && !m.sinRed);
const deben = () => activos().filter(m => m.v.faltan.includes(m.v.yo));
function resumen() {
  const [m] = activos();
  if (!m || ocupado) return;
  const { v } = m;
  if (!v.s) return decir(`Sala ${v.codigo}, ${v.gente.length} personas. Pulsa «Empezar» en el móvil de ${v.gente[v.anfitrion].nombre}, o «Avanzar».`);
  decir(`Ronda ${v.s.ronda}: ${FASES[v.s.fase]}.${v.faltan.length ? ` Le toca a ${v.faltan.map(i => v.gente[i].nombre).join(', ')} (borde amarillo).` : ''}`);
}

/* Pulsa «Continuar» en todos los móviles hasta que no queden avisos. */
async function cerrarAvisos() {
  for (let limpio = 0, k = 0; limpio < 2 && k < 40; k++) {
    const bs = activos().map(m => m.marco.contentDocument.getElementById('b-seguir')).filter(Boolean);
    bs.forEach(b => b.click());
    limpio = bs.length ? 0 : limpio + 1;
    await pausa(120);
  }
}

/* Una jugada válida al azar para quien tiene que actuar. */
function jugada({ v }) {
  const { s } = v, quienes = f => al(s.jugadores.map((_, i) => i).filter(f));
  switch (s.fase) {
    case 'reparto': return ['visto'];
    case 'propuesta': return ['proponer', quienes(i => M.puedeAlguacil(s, i))];
    case 'votacion': return ['votar', Math.random() < .65];
    case 'sesionAlcalde': return ['descartar', al([0, 1, 2])];
    case 'sesionAlguacil': return ['aprobar', al([0, 1])];
    case 'rechazo': return ['responderRechazo', Math.random() < .5];
    case 'poder': return s.poder === 'otear' || s.objetivo !== null ? ['cerrarPoder'] : ['usarPoder', quienes(i => M.puedeSerObjetivo(s, i))];
    default: return null;
  }
}
async function hacer(f) {
  if (ocupado) return;
  ocupado = true;
  const botones = $('mandos').querySelectorAll('button');
  botones.forEach(b => { b.disabled = true; });
  try { await cerrarAvisos(); await f(); await pausa(150); } finally { ocupado = false; botones.forEach(b => { b.disabled = false; }); resumen(); }
}
const avanzar = () => {
  const [m] = activos();
  if (!m) return;
  if (!m.v.s) return activos().find(x => x.v.yo === x.v.anfitrion)?.jugar('empezar');
  if (m.v.s.fase === 'fin') return activos().find(x => x.v.yo === x.v.anfitrion)?.jugar('otra');
  for (const x of deben()) x.jugar(...jugada(x));
};
const votar = x => () => { for (const m of deben()) if (m.v.s.fase === 'votacion') m.jugar('votar', x); };

$('crear').onclick = crear;
$('avanzar').onclick = () => hacer(avanzar);
$('si').onclick = () => hacer(votar(true));
$('no').onclick = () => hacer(votar(false));
$('leer').onclick = () => hacer(() => {});
$('modo').onchange = () => { $('con-clave').hidden = $('modo').value !== 'real'; };
/* «Pequeño» cabe siempre al menos dos veces a lo ancho; «Ampliar» nunca se sale de la pantalla. */
const ajustar = () => {
  const { style } = document.documentElement, ancho = document.documentElement.clientWidth, e = $('escala').value;
  style.setProperty('--escala', e === 'pequeno' ? Math.min(.5, (ancho - 28) / 2 / 375) : e);
  style.setProperty('--grande', Math.min(1, (ancho - 20) / 375));
};
$('escala').value = innerWidth > 1100 ? '.7' : 'pequeno';
$('escala').onchange = ajustar;
window.addEventListener('resize', ajustar);
ajustar();
