/* Servidor simulado dentro de la página: mismas reglas que el de verdad (servidor/sala.mjs), sin Internet. */
import * as S from '../servidor/sala.mjs';

const salas = new Map(); // código → { sala, conexiones }

function difundir(t, motivo = 'cerrada') {
  const sitios = new Set(t.sala.gente.map(g => g.id));
  for (const c of [...t.conexiones]) if (!sitios.has(c.id)) echar(t, c, motivo);
  const conectados = new Set([...t.conexiones].map(c => c.id));
  for (const c of t.conexiones) c.recibir(JSON.stringify(S.ver(t.sala, c.id, conectados)));
}
function echar(t, c, motivo) { t.conexiones.delete(c); c.recibir(JSON.stringify({ t: 'fuera', motivo })); c.terminar(); }
function destruir(t) { for (const c of [...t.conexiones]) echar(t, c, 'cerrada'); salas.delete(t.sala.codigo); }

setInterval(() => {
  for (const t of salas.values()) {
    if (Date.now() >= S.caduca(t.sala)) destruir(t);
    else if (S.vigilar(t.sala, new Set([...t.conexiones].map(c => c.id)), Date.now())) difundir(t);
  }
}, 5000);

export async function pedir(ruta, d) {
  try {
    if (ruta === '/crear') {
      const codigo = S.codigoAlAzar(), sala = S.nueva(codigo, Date.now()), llave = S.sentar(sala, d.nombre, Date.now());
      salas.set(codigo, { sala, conexiones: new Set() });
      return { codigo, llave };
    }
    const t = salas.get(d.codigo);
    if (!t) return { error: 'No hay ninguna sala con ese código.' };
    if (t.sala.partida && d.sitio === undefined) {
      const libres = S.libres(t.sala);
      return libres.length ? { codigo: d.codigo, libres } : { error: 'La partida ya ha empezado.' };
    }
    const llave = d.sitio === undefined ? S.sentar(t.sala, d.nombre, Date.now()) : S.ocupar(t.sala, d.sitio, Date.now());
    difundir(t);
    return { codigo: d.codigo, llave };
  } catch (e) { return { error: e.message }; }
}

/* Lo que el juego usa de un WebSocket. */
export class Conexion {
  constructor(url, [, version, llave]) {
    this.abierta = true;
    setTimeout(() => {
      const t = this.t = salas.get(url.slice(-4)), g = t?.sala.gente.find(x => x.llave && x.llave === llave);
      if (!this.abierta) return;
      const motivo = version !== `v${S.VERSION}` ? 'version' : !g ? 'cerrada' : '';
      if (motivo) { this.recibir(JSON.stringify({ t: 'fuera', motivo })); this.terminar(); return; }
      for (const c of [...t.conexiones]) if (c.id === g.id) echar(t, c, 'otra');
      this.id = g.id;
      S.llega(t.sala, g.id);
      t.conexiones.add(this);
      difundir(t);
    }, 20);
  }
  recibir(data) { setTimeout(() => this.onmessage?.({ data }), 0); }
  terminar() { this.abierta = false; setTimeout(() => this.onclose?.({}), 0); }
  send(texto) {
    if (!this.abierta) return;
    if (texto === 'ping') return this.recibir('pong');
    const m = JSON.parse(texto), { t } = this;
    let sala;
    try { sala = S.jugar(t.sala, this.id, m.ac, m.x, m.paso, Date.now()); } catch { return difundir(t); }
    t.sala = sala;
    if (sala.cerrada) { echar(t, this, 'salida'); return destruir(t); }
    difundir(t, { salir: 'salida', expulsar: 'expulsado', liberar: 'libre' }[m.ac]);
  }
  close() {
    if (!this.abierta) return;
    this.terminar();
    if (!this.t?.conexiones.delete(this)) return;
    const g = this.t.sala.gente.find(x => x.id === this.id);
    if (g) g.desde ??= Date.now();
    difundir(this.t);
  }
}
