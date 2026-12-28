/* Servidor de SecretWolf en Cloudflare: un Worker que atiende la entrada y un Durable Object por sala.
   No escribe registros: podrían contener secretos de una partida. */
import { DurableObject } from 'cloudflare:workers';
import * as S from './sala.mjs';

const VIGILANCIA = 20e3, SIN_SENALES = 35e3, MAX_MENSAJE = 400, MAX_RITMO = 40, MIN_CLAVE = 12;
const PROTOCOLO = 'secretwolf';

/* La versión y la llave llegan en la cabecera de la conexión, no en la dirección, para que no queden escritas en ningún sitio. */
function credenciales(req) {
  const [protocolo, version, llave] = (req.headers.get('Sec-WebSocket-Protocol') ?? '').split(',').map(x => x.trim());
  return protocolo === PROTOCOLO && /^[0-9a-f]{32}$/.test(llave ?? '') ? { version, llave } : {};
}

export class Sala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ritmo = new WeakMap();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => { this.sala = await ctx.storage.get('sala') ?? null; });
  }

  async crear(codigo, nombre) {
    if (this.sala) return null; // código en uso: el Worker prueba con otro
    const sala = S.nueva(codigo, Date.now()), llave = S.sentar(sala, nombre, Date.now());
    await this.guardar(sala);
    await this.ctx.storage.setAlarm(S.caduca(sala));
    return llave;
  }

  async entrar(nombre, sitio) {
    if (!this.sala) return { error: 'No hay ninguna sala con ese código.' };
    const sala = structuredClone(this.sala), ahora = Date.now();
    try {
      if (sala.partida && sitio === undefined) {
        const libres = S.libres(sala);
        return libres.length ? { libres } : { error: 'La partida ya ha empezado.' };
      }
      const llave = sitio === undefined ? S.sentar(sala, nombre, ahora) : S.ocupar(sala, sitio, ahora);
      sala.actividad = ahora;
      await this.guardar(sala);
      this.difundir();
      return { llave };
    } catch (e) { return { error: e.message }; }
  }

  /* Solo se acepta la conexión de quien tiene sitio: sin él no se guarda nada ni queda nada abierto. */
  async fetch(req) {
    const { llave } = credenciales(req), g = llave && this.sala?.gente.find(x => x.llave === llave);
    if (!g) return new Response(null, { status: 404 });
    for (const otro of this.abiertas()) if (otro.deserializeAttachment().id === g.id) this.echar(otro, 'otra');
    const [cliente, servidor] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(servidor);
    servidor.serializeAttachment({ id: g.id, t: Date.now() });
    S.llega(this.sala, g.id);
    this.sala.actividad = Date.now();
    await this.guardar(this.sala);
    await this.ctx.storage.setAlarm(Date.now() + VIGILANCIA);
    this.difundir();
    return new Response(null, { status: 101, webSocket: cliente, headers: { 'Sec-WebSocket-Protocol': PROTOCOLO } });
  }

  async webSocketMessage(ws, texto) {
    if (typeof texto !== 'string' || texto.length > MAX_MENSAJE || this.excede(ws)) return this.echar(ws, 'exceso');
    let m;
    try { m = JSON.parse(texto); } catch { return; }
    const { id } = ws.deserializeAttachment();
    if (m?.t !== 'jugar' || !id || !this.sala) return;
    let sala;
    try { sala = S.jugar(this.sala, id, m.ac, m.x, m.paso, Date.now()); } catch { return this.enviar(ws); }
    const motivos = { salir: 'salida', expulsar: 'expulsado', liberar: 'libre' };
    if (sala.cerrada) { this.echar(ws, 'salida'); return this.destruir(); }
    await this.guardar(sala);
    this.difundir(motivos[m.ac]);
  }

  /* Un móvil nunca necesita más de unas pocas jugadas seguidas. */
  excede(ws) {
    const ahora = Date.now(), r = this.ritmo.get(ws);
    if (!r || ahora - r.t > 10e3) { this.ritmo.set(ws, { t: ahora, n: 1 }); return false; }
    return ++r.n > MAX_RITMO;
  }

  async webSocketClose(ws) { await this.perder(ws); }
  async webSocketError(ws) { await this.perder(ws); }

  async perder(ws) {
    try { ws.close(); } catch { /* ya cerrada */ }
    await this.marcar(ws.deserializeAttachment()?.id);
  }

  async marcar(id) {
    const g = id && this.sala?.gente.find(x => x.id === id);
    if (!g || this.conectados().has(id)) return;
    g.desde ??= Date.now();
    await this.guardar(this.sala);
    this.difundir();
  }

  async alarm() {
    const ahora = Date.now();
    if (!this.sala || ahora >= S.caduca(this.sala)) return this.destruir();
    for (const ws of this.abiertas()) if (ahora - this.senal(ws) > SIN_SENALES) await this.perder(ws);
    if (S.vigilar(this.sala, this.conectados(), ahora)) { await this.guardar(this.sala); this.difundir(); }
    const fin = S.caduca(this.sala);
    await this.ctx.storage.setAlarm(this.abiertas().length ? Math.min(ahora + VIGILANCIA, fin) : fin);
  }

  // ---------- piezas ----------
  abiertas() { return this.ctx.getWebSockets().filter(ws => ws.readyState === WebSocket.OPEN); }
  senal(ws) { return Math.max(ws.deserializeAttachment().t, this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0); }
  conectados() { return new Set(this.abiertas().map(ws => ws.deserializeAttachment().id).filter(Boolean)); }
  async guardar(sala) { this.sala = sala; await this.ctx.storage.put('sala', sala); }

  enviar(ws, conectados = this.conectados()) {
    const { id } = ws.deserializeAttachment();
    if (id) ws.send(JSON.stringify(S.ver(this.sala, id, conectados)));
  }

  /* Manda a cada móvil lo suyo. Quien ha dejado de tener sitio recibe solo el motivo. */
  difundir(motivo = 'cerrada') {
    const sitios = new Set(this.sala.gente.map(g => g.id));
    for (const ws of this.abiertas()) { const { id } = ws.deserializeAttachment(); if (id && !sitios.has(id)) this.echar(ws, motivo); }
    const conectados = this.conectados();
    for (const ws of this.abiertas()) this.enviar(ws, conectados);
  }

  echar(ws, motivo) {
    ws.serializeAttachment({ id: null, t: 0 });
    try { ws.send(JSON.stringify({ t: 'fuera', motivo })); ws.close(1000, motivo); } catch { /* ya cerrada */ }
  }

  async destruir() {
    for (const ws of this.abiertas()) this.echar(ws, 'cerrada');
    this.sala = null;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
}

const sala = (env, codigo) => env.SALA.get(env.SALA.idFromName(codigo));

/* Límite por conexión a Internet, antes de tocar ninguna sala. SIN_LIMITE solo se usa en las pruebas. */
const dentroDelLimite = async (limite, req, env) => !!env.SIN_LIMITE || (await limite.limit({ key: req.headers.get('CF-Connecting-IP') ?? '' })).success;

/* Lee como mucho MAX_MENSAJE letras: el resto ni se descarga. */
async function leer(req) {
  const lector = req.body?.getReader(), d = new TextDecoder();
  let t = '';
  while (lector && t.length <= MAX_MENSAJE) { const { done, value } = await lector.read(); if (done) return t; t += d.decode(value, { stream: true }); }
  await lector?.cancel();
  return '';
}

/* Crear salas exige la clave secreta CLAVE del Worker. Si falta o es corta, no puede crear nadie. */
async function claveValida(env, clave) {
  if (typeof env.CLAVE !== 'string' || env.CLAVE.length < MIN_CLAVE) return false;
  const resumen = x => crypto.subtle.digest('SHA-256', new TextEncoder().encode(x));
  return crypto.subtle.timingSafeEqual(await resumen(String(clave ?? '')), await resumen(env.CLAVE));
}

async function peticion(req, env, ruta) {
  if (!await dentroDelLimite(env.LIMITE, req, env)) return { error: 'Demasiados intentos seguidos. Esperad un minuto.' };
  const texto = await leer(req);
  let d;
  try { d = JSON.parse(texto) ?? {}; } catch { return { error: 'Petición no válida.' }; }
  if (ruta === '/crear') {
    if (!await claveValida(env, d.clave)) return { error: 'Esa no es la clave para crear salas.', clave: false };
    try { S.limpiarNombre(d.nombre); } catch (e) { return { error: e.message }; }
    for (let k = 0; k < 8; k++) {
      const codigo = S.codigoAlAzar(), llave = await sala(env, codigo).crear(codigo, d.nombre);
      if (llave) return { codigo, llave };
    }
    return { error: 'No se ha podido crear la sala. Probad otra vez.' };
  }
  const codigo = String(d.codigo ?? '').toUpperCase();
  if (!S.CODIGO.test(codigo)) return { error: 'No hay ninguna sala con ese código.' };
  if (d.sitio !== undefined && !Number.isInteger(d.sitio)) return { error: 'Petición no válida.' };
  return { codigo, ...await sala(env, codigo).entrar(d.nombre, d.sitio) };
}

async function conectar(req, env, codigo) {
  const { version, llave } = credenciales(req);
  let motivo = 'cerrada';
  if (!llave) return new Response('Petición no válida', { status: 400 });
  if (!await dentroDelLimite(env.LIMITE_CONEXION, req, env)) return new Response('Demasiadas conexiones', { status: 429 });
  if (version !== `v${S.VERSION}`) motivo = 'version';
  else {
    const r = await sala(env, codigo).fetch(req);
    if (r.status === 101) return r;
  }
  // el navegador no enseña el motivo de un rechazo: se acepta aquí, sin tocar la sala, solo para decirlo
  const [cliente, servidor] = Object.values(new WebSocketPair());
  servidor.accept();
  servidor.send(JSON.stringify({ t: 'fuera', motivo }));
  servidor.close(1000, motivo);
  return new Response(null, { status: 101, webSocket: cliente, headers: { 'Sec-WebSocket-Protocol': PROTOCOLO } });
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url), origen = req.headers.get('Origin');
    if (!env.ORIGENES.split(' ').includes(origen)) return new Response('Servidor de SecretWolf. Se juega en https://sgalsant.github.io/secretwolf/', { status: origen ? 403 : 200 });
    const conexion = pathname.match(/^\/sala\/([A-Z]{4})$/);
    if (conexion && S.CODIGO.test(conexion[1]) && req.headers.get('Upgrade') === 'websocket') return conectar(req, env, conexion[1]);
    if (req.method === 'POST' && (pathname === '/crear' || pathname === '/entrar')) {
      return Response.json(await peticion(req, env, pathname), { headers: { 'Access-Control-Allow-Origin': origen, Vary: 'Origin', 'Cache-Control': 'no-store' } });
    }
    return new Response('No encontrado', { status: 404 });
  },
};
