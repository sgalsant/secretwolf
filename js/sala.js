/* Un móvil por persona: conexión con la sala y pantallas de este modo. Las piezas comunes llegan de app.js en `k`.
   Este móvil solo tiene lo que el servidor le manda (ver() en servidor/sala.mjs). Especificación en CONEXION.md. */
window.SERVIDOR_SALAS = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'http://localhost:8787' : 'https://secretwolf.sgalsant.workers.dev';
window.crearSala = function (k) {
  'use strict';
  const M = window.Motor, D = window.Dibujos, T = window.Textos;
  const VERSION = 1; // igual que en servidor/sala.mjs
  const SERVIDOR = window.SERVIDOR_SALAS;
  const CLAVE = 'secretwolf.sala', CREAR = 'secretwolf.clave', MIN = 5, PING = 10e3, SILENCIO = 25e3, AVISAR_CAIDA = 10e3;
  const { pantalla, h1, boton, esc, nom, lista, gobierno, tablero, gente, mano, tapa } = k;

  const CONSERVAN = ['version', 'otra', 'exceso']; // motivos de corte que no quitan el sitio

  let L = { pantalla: null };            // dónde está este móvil: null, crear, entrar, sitios, fuera o sala
  let sesion = null;                     // { codigo, llave, leido }: lo único que se guarda
  let V = null;                          // lo último que ha mandado el servidor
  let pendiente = null;                  // jugada enviada y aún sin respuesta
  let caidos = {};                       // desde cuándo falta cada persona
  let vibrado = -1;
  const C = { ws: null, viva: false, oido: 0, intentos: 0, reloj: 0, desde: 0 };

  const guardar = () => { try { if (sesion) localStorage.setItem(CLAVE, JSON.stringify(sesion)); else localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } };
  /* La clave para crear salas se recuerda solo en el móvil de quien la ha escrito. */
  const claveGuardada = () => { try { return localStorage.getItem(CREAR); } catch { return null; } };
  const guardarClave = c => { try { if (c) localStorage.setItem(CREAR, c); else localStorage.removeItem(CREAR); } catch { /* sin almacenamiento */ } };
  const olvidar = () => { sesion = null; V = null; pendiente = null; caidos = {}; guardar(); cortar(); };

  // ---------- conexión ----------
  async function pedir(ruta, datos) {
    const r = await fetch(SERVIDOR + ruta, { method: 'POST', body: JSON.stringify(datos), signal: AbortSignal.timeout?.(10e3) });
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }
  const mandar = m => { if (C.viva) C.ws.send(JSON.stringify(m)); };

  function cortar() {
    clearTimeout(C.reloj);
    const ws = C.ws;
    C.ws = null; C.viva = false;
    try { ws?.close(); } catch { /* ya cerrada */ }
  }
  function conectar() {
    cortar();
    if (!sesion) return;
    C.desde ||= Date.now();
    C.oido = Date.now();
    const ws = C.ws = new WebSocket(`${SERVIDOR.replace(/^http/, 'ws')}/sala/${sesion.codigo}`, ['secretwolf', `v${VERSION}`, sesion.llave]);
    ws.onclose = () => { if (ws === C.ws) reintentar(); };
    ws.onmessage = e => {
      if (ws !== C.ws) return;
      C.oido = Date.now();
      if (e.data === 'pong') return;
      const m = JSON.parse(e.data);
      if (m.t === 'fuera') fuera(m.motivo); else if (m.t === 'estado') recibir(m);
    };
  }
  function reintentar() {
    cortar();
    C.desde ||= Date.now();
    C.reloj = setTimeout(conectar, Math.min(8000, 500 * 2 ** C.intentos++));
    setTimeout(k.pintarRed, 1600); // el aviso de «sin conexión» no sale por un corte de un instante
  }
  setInterval(() => {
    if (!C.ws || !sesion) return;
    if (Date.now() - C.oido > SILENCIO) reintentar(); else if (C.viva) C.ws.send('ping');
  }, PING);
  /* Al volver a la aplicación, comprueba enseguida si la conexión sigue viva. */
  function revisar() {
    if (!sesion || L.pantalla !== 'sala') return;
    if (!C.viva) { C.intentos = 0; return conectar(); }
    const antes = C.oido, ws = C.ws;
    ws.send('ping');
    setTimeout(() => { if (ws === C.ws && C.oido === antes) conectar(); }, 3000);
  }

  function recibir(v) {
    const antes = V, U = k.U, primera = !C.viva;
    C.viva = true; C.intentos = 0; C.desde = 0;
    V = v;
    if (!v.s !== !antes?.s) k.limpiar();
    else if (antes?.paso !== v.paso) for (const x of ['sel', 'abierta', 'visto', 'cambiar', 'mueve']) delete U[x];
    if (primera && pendiente?.paso === v.paso) mandar(pendiente); // se cortó antes de saber si había llegado
    else { pendiente = null; delete k.U.enviando; }
    if (sesion.leido === undefined) { sesion.leido = v.ultimoAviso; guardar(); }
    v.gente.forEach((g, i) => {
      if (g.conectado) delete caidos[i];
      else if (!caidos[i]) { caidos[i] = Date.now(); setTimeout(k.pintarRed, AVISAR_CAIDA + 50); }
    });
    if (v.faltan.includes(v.yo) && vibrado !== v.paso) { vibrado = v.paso; try { navigator.vibrate?.(80); } catch { /* sin vibración */ } }
    if (antes?.s && antes.s.fase !== 'fin' && k.enVictoria()) window.Musica.tocar();
    k.musica();
    k.pintarRed();
  }
  function fuera(motivo) {
    window.Musica.callar();
    const { codigo } = sesion;
    if (CONSERVAN.includes(motivo)) cortar(); else olvidar();
    k.limpiar();
    L = motivo === 'salida' ? { pantalla: null } : { pantalla: 'fuera', motivo, codigo };
    k.pintarRed();
  }
  function jugar(ac, x) {
    pendiente = { t: 'jugar', ac, x, paso: V.paso };
    k.U.enviando = true;
    mandar(pendiente);
  }
  function dentro(r) {
    sesion = { codigo: r.codigo, llave: r.llave }; // «leido» se fija con el primer estado que llegue
    guardar();
    V = null; pendiente = null; caidos = {};
    L = { pantalla: 'sala' };
    C.intentos = 0;
    conectar();
  }
  async function solicitar(ruta, datos) {
    if (L.ocupado) return;
    const aqui = L;
    L.error = ''; L.ocupado = true;
    try {
      const r = await pedir(ruta, datos);
      if (L !== aqui) return;
      if (ruta === '/crear' && (r.llave || r.clave === false)) guardarClave(r.llave && datos.clave);
      if (r.llave) dentro(r);
      else if (r.libres) L = { pantalla: 'sitios', codigo: r.codigo, libres: r.libres };
      else L.error = r.error;
    } catch { L.error = 'No se puede conectar con el servidor de las salas. Comprobad la conexión, o jugad con un solo móvil.'; }
    L.ocupado = false;
    k.pintarRed();
  }

  // ---------- piezas ----------
  const persona = i => esc(V.gente[i].nombre);
  const soyAnfitrion = () => V.yo === V.anfitrion;
  const sentados = () => V.gente.filter(g => !g.libre).length;
  const letras = c => `<div class="grande codigo" aria-label="Código ${[...c].join(' ')}">${c}</div>`;
  const enlace = c => new URL(`./#sala-${c}`, document.baseURI).href;
  const invitacion = c => `<div class="invita">${window.QR.svg(enlace(c), `Código QR para entrar en la sala ${c}`)}<div><p>Escanead con la cámara, o entrad en la web y escribid</p>${letras(c)}</div></div>`;
  const alerta = (t, extra = '') => `<div class="alerta arriba" role="status"><span>${t}</span>${extra}</div>`;
  const barra = () => V.s && !(V.s.fase === 'reparto' && V.faltan.includes(V.yo))
    ? `<nav class="abajo">${boton('papel', 'Mi papel', '')}<span>Ronda ${V.s.ronda}</span>${boton('menu', 'Menú', '')}</nav>` : V.s ? `<nav class="abajo"><span></span>${boton('menu', 'Menú', '')}</nav>` : '';

  function alertas() {
    const U = k.U, r = [];
    if (!C.viva && C.desde && Date.now() - C.desde > 1500) r.push(alerta('Sin conexión. Volviendo a entrar…'));
    if (!V?.s || V.s.fase === 'fin') return r.join('');
    if ((U.menu || U.mirar) && V.faltan.includes(V.yo)) r.push(alerta('Te toca.'));
    if (C.viva && !U.menu) for (const i of V.faltan) {
      if (V.gente[i].libre) r.push(alerta(`El sitio de <b>${persona(i)}</b> está libre. Se ocupa con el código <b>${V.codigo}</b>.`));
      else if (i !== V.yo && caidos[i] && Date.now() - caidos[i] >= AVISAR_CAIDA) {
        r.push(alerta(`<b>${persona(i)}</b> no tiene conexión.${soyAnfitrion() ? '' : ' La partida le espera.'}`, soyAnfitrion() ? boton('liberarA', 'Dejar libre su sitio', '', `data-i="${i}"`) : ''));
      }
    }
    return r.join('');
  }

  // ---------- entrar ----------
  const campo = (id, etiqueta, extra) => `<label class="campo"><span>${etiqueta}</span><input id="f-${id}" data-sala="${id}" value="${esc(L[id] || '')}" autocomplete="off" ${extra}></label>`;
  function formulario() {
    const crear = L.pantalla === 'crear';
    return pantalla(`${h1(crear ? 'Crear una sala' : 'Entrar en una sala')}
      ${crear ? `<p class="suave">Un móvil por persona, de 5 a 10. Los demás entrarán con un código QR.</p>${claveGuardada() ? '' : `${campo('clave', 'Clave para crear salas', 'type="password" enterkeyhint="next"')}<p class="nota">Por ahora solo puede crearlas quien tiene la clave. Se recordará en este móvil.</p>`}` : campo('codigo', 'Código de la sala', 'class="grande" maxlength="4" autocapitalize="characters" spellcheck="false" enterkeyhint="next"')}
      ${campo('nombre', 'Tu nombre', 'maxlength="14" autocapitalize="words" enterkeyhint="go"')}`,
      `<p id="error" class="nota" role="alert">${esc(L.error || '')}</p>${boton('entrarYa', L.ocupado ? 'Conectando…' : crear ? 'Crear la sala' : 'Entrar', 'ppal', L.ocupado ? 'disabled' : '')}${crear || claveGuardada() ? '' : boton('irCrear', 'Crear una sala con clave', 'sec')}${boton('salirInicio', 'Volver', 'sec')}`);
  }
  const sitios = () => pantalla(`${h1('La partida ya ha empezado')}<p>Puedes ocupar un sitio que se ha quedado libre. Verás su papel y se avisará a toda la mesa.</p>
      <div class="gente">${L.libres.map(x => `<button type="button" id="j${x.i}" data-ac="sitio" data-i="${x.i}" aria-pressed="${L.sitio === x.i}">${esc(x.nombre)}</button>`).join('')}</div>`,
    `<p id="error" class="nota" role="alert">${esc(L.error || '')}</p>${boton('ocupar', L.sitio === undefined ? 'Elige un sitio' : 'Ocupar este sitio', 'ppal', L.sitio === undefined || L.ocupado ? 'disabled' : '')}${boton('salirInicio', 'Volver', 'sec')}`);

  function despedida() {
    const [titulo, texto, ac, b] = {
      cerrada: ['La sala ya no está abierta', 'Se ha cerrado o ha pasado demasiado tiempo sin usarse.'],
      expulsado: ['Ya no estás en la sala', 'El anfitrión te ha quitado de la lista. Si es un error, vuelve a entrar con el código.'],
      libre: ['Tu sitio ha quedado libre', `El anfitrión lo ha dejado libre para otro móvil. Si sigues jugando, vuelve a ocuparlo con el código ${L.codigo}.`, 'volverEntrar', 'Volver a entrar'],
      exceso: ['Se ha cortado la conexión', 'Han llegado demasiadas jugadas seguidas desde este móvil. Espera un momento.', 'seguirAqui', 'Volver a entrar'],
      version: ['Hay una versión nueva del juego', 'Actualízalo para seguir. Tu sitio está guardado.', 'recargar', 'Actualizar'],
      otra: ['La sala está abierta en otra ventana', 'Cada sitio solo puede estar abierto en una a la vez.', 'seguirAqui', 'Seguir aquí'],
    }[L.motivo] || ['Has salido de la sala', ''];
    return pantalla(`${h1(titulo)}<p>${texto}</p>`, (ac ? boton(ac, L.ocupado ? 'Actualizando…' : b, 'ppal', L.ocupado ? 'disabled' : '') : '') + boton('salirInicio', 'Ir al inicio', ac ? 'sec' : 'ppal'), { centro: true });
  }

  function espera() {
    const n = sentados(), an = soyAnfitrion();
    const { mueve } = k.U; // a quién se está cambiando de puesto
    const filas = V.gente.map((g, i) => {
      const ficha = `<b>${i + 1}. ${esc(g.nombre)}${i === V.yo ? ' (tú)' : ''}</b>${i === V.anfitrion ? '<small>Anfitrión</small>' : g.conectado ? '' : '<small>Sin conexión</small>'}`;
      return `<div class="fila">${an ? `<button type="button" id="s${i}" class="puesto" data-ac="mover" data-i="${i}" aria-pressed="${mueve === i}">${ficha}</button>` : `<span>${ficha}</span>`}
      ${an && i !== V.yo ? `<button type="button" id="q${i}" data-ac="expulsar" data-i="${i}" class="sec" aria-label="Quitar a ${esc(g.nombre)}">✕</button>` : ''}</div>`;
    }).join('');
    return pantalla(`${h1(an ? 'Que entren los demás' : 'Estás en la sala')}${V.nota ? `<p class="aviso">${esc(V.nota)}</p>` : ''}${invitacion(V.codigo)}
      <p class="suave">${an ? (mueve === undefined ? 'Ordena la lista como estáis sentados: toca a alguien y luego el puesto al que pasa.' : `Toca el puesto al que pasa <b>${persona(mueve)}</b>.`) : `Empieza cuando lo pulse ${persona(V.anfitrion)}. Comprobad que la lista sigue el orden de la mesa.`}</p><div class="filas">${filas}</div>`,
      (an ? boton('empezar', n < MIN ? `Sois ${n}; hacen falta ${MIN}` : `Empezar (${n})`, 'ppal', n < MIN ? 'disabled' : '') : '') + boton('salir', 'Salir de la sala', 'sec'));
  }

  // ---------- menú ----------
  function menu() {
    const U = k.U, s = V.s, an = soyAnfitrion(), fin = s?.fase === 'fin', enJuego = s && !fin;
    if (U.menu === 'cronica' && s) return k.cronica(s);
    if (U.menu === 'invitar') return pantalla(`${h1('Entrar desde otro móvil')}<p>Quien ocupe un sitio libre verá su papel. Se avisa a toda la mesa.</p>${invitacion(V.codigo)}`, boton('volver', 'Volver'));
    if (U.menu === 'cancelar') return pantalla(`${h1('¿Cancelar la partida?')}<p>Se borra para toda la mesa. No gana nadie y los papeles no se revelan. La sala sigue abierta.</p>`,
      boton('volver', 'Seguir jugando') + boton('cancelarSi', 'Sí, cancelar la partida', 'sec'), { centro: true });
    if (U.menu === 'salir') {
      const texto = enJuego ? 'La partida te esperará cuando te toque. Otro móvil podrá ocupar tu sitio con el código de la sala, y verá tu papel.' : 'Puedes volver a entrar con el código mientras no empiece una partida.';
      return pantalla(`${h1(enJuego ? '¿Dejar tu sitio?' : '¿Salir de la sala?')}<p>${texto}</p>${an && sentados() > 1 ? '<p class="suave">Otra persona pasará a ser el anfitrión.</p>' : ''}`,
        boton('volver', 'Quedarme') + boton('salirSi', enJuego ? 'Dejar mi sitio' : 'Salir', 'sec') + (an ? boton('cerrarSala', 'Cerrar la sala para todos', 'sec') : ''), { centro: true });
    }
    if (U.menu === 'liberar') {
      if (U.libera !== undefined) return pantalla(`${h1(`¿Dejar libre el sitio de ${persona(U.libera)}?`)}<p>Hacedlo si se ha quedado sin batería o cambia de móvil. Su móvil dejará de tener sitio, y quien lo ocupe verá su papel. Se avisará a toda la mesa.</p>`,
        boton('liberarSi', 'Dejarlo libre') + boton('volver', 'Seguir esperando', 'sec'), { centro: true });
      return pantalla(`${h1('¿Qué sitio dejas libre?')}<div class="gente">${V.gente.map((g, i) => i === V.yo ? '' : `<button type="button" id="j${i}" data-ac="liberarA" data-i="${i}" ${g.libre ? 'disabled' : ''}>${esc(g.nombre)}${g.libre ? '<small>Ya está libre</small>' : ''}</button>`).join('')}</div>`, boton('volver', 'Volver', 'sec'));
    }
    const libre = V.gente.some(g => g.libre);
    const filas = [['cronica', 'Crónica de la partida'], ['reglas', 'Cómo se juega'], enJuego && libre && ['invitar', 'Entrar desde otro móvil'], enJuego && an && ['liberar', 'Dejar libre un sitio']].filter(Boolean);
    return pantalla(h1('Menú') + filas.map(([ac, t]) => boton(ac, t, '')).join('') + (enJuego && an ? boton('cancelar', 'Cancelar partida', 'sec') : '') + boton('salir', enJuego ? 'Dejar mi sitio' : 'Salir de la sala', 'sec') +
      `<p class="nota">Sala ${V.codigo}. Anfitrión: ${persona(V.anfitrion)}.${enJuego ? ` Mazo: ${s.mazo} órdenes. Descartes: ${s.descartes}.` : ''}</p>`, boton('volver', fin ? 'Volver' : 'Volver a la partida'));
  }

  // ---------- partida ----------
  /* Quien usa un poder ya sabe lo que ha hecho: ese aviso es para los demás. */
  const pendientes = () => V.avisos.filter(a => a.n > sesion.leido && !(a.a === V.yo && (a.tipo === 'registrar' || a.tipo === 'ceder')));

  function aviso(a) {
    const seguir = boton('seguir', 'Continuar'), t = {
      registrar: () => [`${nom(a.a)} ha registrado a ${nom(a.i)}`, `Solo ${nom(a.a)} sabe de qué equipo es. Puede contarlo… o mentir.`, 'registrar'],
      ceder: () => [`${nom(a.a)} cede el mando a ${nom(a.i)}`, 'Presidirá la próxima ronda. Después, el turno sigue por donde iba.', 'ceder'],
      libre: () => [`El sitio de ${nom(a.i)} queda libre`, `Otro móvil puede ocuparlo con el código ${V.codigo}. Quien lo haga verá ese papel.`],
      ocupado: () => [`Otro móvil ocupa el sitio de ${nom(a.i)}`, 'Comprobad que lo tiene quien debe: ahora ve ese papel.'],
    }[a.tipo];
    if (!t) return k.aviso(V.s, a, V.yo);
    const [titulo, texto, dibujo] = t();
    return pantalla(`${dibujo ? `<div style="font-size:70px">${D[dibujo]}</div>` : ''}${h1(titulo)}<p>${texto}</p>`, seguir, { centro: true });
  }

  const esperando = (s, titulo, texto = '') => pantalla(`${h1(titulo)}${texto ? `<p class="suave">${texto}</p>` : ''}${s.jugadores[V.yo].vivo ? '' : '<p class="nota">Te han desterrado: puedes seguir la partida, pero no hablar, votar ni gobernar.</p>'}`, '', { arriba: tablero(s) });
  const quedan = () => `<div class="filas">${V.faltan.map(i => `<div class="fila"><span>${nom(i)}</span></div>`).join('')}</div>`;

  function fase(s) {
    const U = k.U, { yo, mio } = V, toca = V.faltan.includes(yo), al = nom(s.alcalde), elegida = U.sel === undefined;
    const elige = (ac, sin, con) => boton(ac, elegida ? sin : con, 'ppal', elegida ? 'disabled' : '');
    const cubierta = (titulo, texto) => pantalla(`${h1(titulo)}<p class="suave">${texto}</p>`, boton('abrirOrdenes', 'Ver mis órdenes'), { clase: 'privada', centro: true });
    switch (s.fase) {
      case 'reparto':
        if (!toca) return pantalla(`${h1('Esperando a los demás')}<p class="suave">Falta por ver su papel:</p>${quedan()}`, '');
        return pantalla(`${h1('Tu papel')}${tapa('para ver tu papel')}<p class="suave">Que nadie más mire. Podrás volver a verlo cuando quieras.</p>`, boton('papelVisto', 'Ya lo he visto', 'ppal', U.visto ? '' : 'disabled'), { clase: 'privada' });
      case 'propuesta': {
        if (toca) return pantalla(`${h1(`${al}, propón ${T.c.n}`)}${gente(s, i => M.puedeAlguacil(s, i), () => 'Último gobierno')}`, elige('proponer', 'Elige a alguien', elegida ? '' : `Proponer a ${nom(U.sel)}`), { arriba: tablero(s) });
        const no = M.vivos(s).filter(i => i !== s.alcalde && !M.puedeAlguacil(s, i));
        return esperando(s, `${al} está eligiendo ${T.c.n}`, no.length ? `Esta vez no se puede proponer a ${lista(no)}.` : 'Puede proponer a cualquiera.');
      }
      case 'votacion':
        if (toca || U.cambiar) return pantalla(`${h1('¿Apruebas este gobierno?')}${gobierno(s)}<p class="suave">Debatid antes en voz alta.</p><div class="dos papeleta">${[['1', 'Sí'], ['0', 'No']].map(([v, t]) => `<button type="button" id="p${v}" data-ac="papeleta" data-i="${v}" aria-pressed="${U.sel === v}">${t}</button>`).join('')}</div>`,
          elige('guardarVoto', 'Elige sí o no', 'Guardar voto') + (yo === s.alcalde && V.faltan.length === M.vivos(s).length ? boton('retirar', 'Cambiar la propuesta', 'sec') : ''), { clase: 'privada' });
        if (!s.jugadores[yo].vivo) return esperando(s, 'Votando el gobierno', `${T.a.n}: ${al}. ${T.c.n}: ${nom(s.alguacil)}. Faltan ${lista(V.faltan)}.`);
        return pantalla(`${h1('Tu voto está guardado')}<p class="suave">Los votos se enseñan cuando hayan votado todos. Faltan:</p>${quedan()}`, boton('cambiarVoto', 'Cambiar mi voto', 'sec'));
      case 'sesionAlcalde':
        if (!toca) return esperando(s, 'En sesión: silencio', `${al} está descartando una orden.`);
        if (!U.abierta) return cubierta('Tienes tres órdenes', 'Míralas sin que las vea nadie más. Durante la sesión no se habla.');
        return pantalla(`${h1('Descarta una')}${mano(mio.mano)}<p class="suave">Las otras dos pasan a ${nom(s.alguacil)}. Sin hablar ni hacer gestos.</p>`, elige('descartar', 'Toca la que descartas', 'Descartar esta'), { clase: 'privada' });
      case 'sesionAlguacil': {
        if (!toca) return esperando(s, 'En sesión: silencio', s.rechazoNegado ? `Rechazo denegado: ${nom(s.alguacil)} tiene que aprobar una orden.` : `${nom(s.alguacil)} está eligiendo qué orden se aprueba.`);
        if (!U.abierta) return cubierta('Tienes dos órdenes', s.rechazoNegado ? 'Rechazo denegado: tienes que aprobar una.' : 'Míralas sin que las vea nadie más. Durante la sesión no se habla.');
        return pantalla(`${h1('Aprueba una')}${mano(mio.mano)}<p class="suave">La otra se descarta sin que nadie la vea.</p>`,
          elige('aprobar', 'Toca la que apruebas', 'Aprobar esta') + (M.puedePedirRechazo(s) ? boton('pedirRechazo', 'Pedir que se rechacen las dos', 'sec') : ''), { clase: 'privada' });
      }
      case 'rechazo': {
        const titulo = `${nom(s.alguacil)} pide rechazar las órdenes`;
        if (!toca) return esperando(s, titulo, `Decide ${al}.`);
        return pantalla(`${h1(titulo)}<p>Si aceptas, se descartan las dos y avanza ${T.elContador}. Si te niegas, ${nom(s.alguacil)} tendrá que aprobar una.</p>`, boton('aceptar', 'Aceptar el rechazo') + boton('negar', 'Negarme', 'sec'), { centro: true });
      }
      case 'poder': {
        const p = T.poder[s.poder], otea = s.poder === 'otear';
        if (!toca) return esperando(s, `${al} usa su poder`, `${p.nombre}: ${p.hace}.`);
        if (otea || s.objetivo !== null) return pantalla(`${h1(otea ? 'Las tres próximas órdenes' : `Registras a ${nom(s.objetivo)}`)}${tapa(otea ? 'para verlas' : 'para ver su equipo')}<p class="suave">Después puedes decir la verdad… o no.</p>`,
          boton('cerrarPoder', 'Hecho', 'ppal', U.visto ? '' : 'disabled'), { clase: 'privada' });
        return pantalla(`${h1(`${al}, ${p.pregunta}`)}${gente(s, i => M.puedeSerObjetivo(s, i), () => 'Ya registrado/a')}<p class="nota">${p.nota}</p>`, elige('usarPoder', 'Elige a alguien', elegida ? '' : `${p.boton} ${nom(U.sel)}`));
      }
      default: {
        const n = sentados(), cr = boton('cronica', 'Ver la crónica', 'sec');
        return k.fin(s, soyAnfitrion() ? boton('otra', n < MIN ? `Quedáis ${n}; hacen falta ${MIN}` : 'Otra partida con los mismos', 'ppal', n < MIN ? 'disabled' : '') + `<div class="dos">${boton('reunir', 'Cambiar jugadores', 'sec')}${cr}</div>`
          : `<p class="nota">${persona(V.anfitrion)} puede empezar otra partida.</p>${cr}`);
      }
    }
  }

  function vista() {
    const U = k.U;
    if (L.pantalla === 'crear' || L.pantalla === 'entrar') return formulario();
    if (L.pantalla === 'sitios') return sitios();
    if (L.pantalla === 'fuera') return despedida();
    if (!V) return alertas() + pantalla(`${h1(`Entrando en la sala ${sesion.codigo}`)}<p class="suave">Un momento…</p>`, boton('salirInicio', 'Ir al inicio', 'sec'), { centro: true });
    const cuerpo = () => {
      if (U.menu) return menu();
      if (!V.s) return espera();
      if (U.mirar) return pantalla(h1('Tu papel') + tapa('para ver tu papel'), boton('volver', 'Hecho'), { clase: 'privada' });
      const [a] = pendientes();
      return a ? aviso(a) : fase(V.s);
    };
    return alertas() + cuerpo() + (U.menu || U.mirar ? '' : barra());
  }

  /* Lo que aparece en la tapa mientras se mantiene pulsada. */
  function secreto() {
    const { s, mio } = V;
    if (!mio) return '';
    if (k.U.mirar || s.fase === 'reparto') return k.fichaPapel(mio.papel, mio.conoce);
    if (mio.proximas) return k.proximas(mio.proximas);
    return mio.equipo ? k.fichaEquipo(mio.equipo, s.objetivo) : '';
  }

  const conSel = (ac, valor = x => x) => () => { const { sel } = k.U; if (sel !== undefined) jugar(ac, valor(sel)); };
  const A = {
    entrarYa() {
      if (L.pantalla === 'crear') return solicitar('/crear', { nombre: L.nombre, clave: claveGuardada() || L.clave });
      if ((L.codigo || '').length < 4) { L.error = 'El código tiene 4 letras.'; return; }
      return solicitar('/entrar', { codigo: L.codigo, nombre: L.nombre });
    },
    irCrear() { L = { pantalla: 'crear', nombre: L.nombre }; },
    sitio(i) { L.sitio = i; }, ocupar() { solicitar('/entrar', { codigo: L.codigo, sitio: L.sitio }); },
    salirInicio() { if (L.pantalla === 'fuera' && !CONSERVAN.includes(L.motivo)) olvidar(); cortar(); L = { pantalla: null }; k.limpiar(); },
    volverEntrar() { L = { pantalla: 'entrar', codigo: L.codigo }; },
    recargar() { L.ocupado = true; window.Instalar ? window.Instalar.recargar() : location.reload(); }, seguirAqui() { L = { pantalla: 'sala' }; V = null; conectar(); },
    mover(i) {
      const { U } = k, de = U.mueve;
      if (de === undefined) { U.mueve = i; return; }
      delete U.mueve;
      if (de !== i) jugar('mover', [de, i]);
    },
    expulsar(i) { delete k.U.mueve; jugar('expulsar', i); }, empezar() { jugar('empezar'); },
    papel() { k.limpiar(); k.U.mirar = { i: V.yo }; },
    volver() { const m = k.U.menu === 'cronica' && V.s && V.s.fase !== 'fin'; k.limpiar(); if (m) k.U.menu = 'menu'; },
    salir() { k.U.menu = 'salir'; }, invitar() { k.U.menu = 'invitar'; },
    salirSi() { if (C.viva) jugar('salir'); else { olvidar(); k.limpiar(); L = { pantalla: null }; } },
    cerrarSala() { jugar('cerrar'); }, cancelarSi() { jugar('cancelar'); },
    liberar() { k.U.menu = 'liberar'; }, liberarA(i) { k.U.menu = 'liberar'; k.U.libera = i; },
    liberarSi() { const i = k.U.libera; k.limpiar(); jugar('liberar', i); k.U.menu = 'invitar'; },
    seguir() { sesion.leido = pendientes()[0]?.n ?? sesion.leido; guardar(); k.limpiar(); },
    abrirOrdenes() { k.U.abierta = true; },
    papelVisto() { jugar('visto'); },
    proponer: conSel('proponer'), retirar() { jugar('retirar'); },
    guardarVoto() { conSel('votar', x => x === '1')(); delete k.U.sel; delete k.U.cambiar; }, cambiarVoto() { k.U.cambiar = true; },
    descartar: conSel('descartar'), aprobar: conSel('aprobar'), pedirRechazo() { jugar('pedirRechazo'); },
    aceptar() { jugar('responderRechazo', true); }, negar() { jugar('responderRechazo', false); },
    usarPoder: conSel('usarPoder'), cerrarPoder() { jugar('cerrarPoder'); },
    otra() { jugar('otra'); }, reunir() { jugar('reunir'); },
  };

  function escribir(campo, valor) {
    L[campo] = campo === 'codigo' ? valor.toUpperCase().replace(/[^A-Z]/g, '') : valor;
    L.error = '';
    return L[campo];
  }

  /* El QR abre la web con #sala-ABCD. */
  function porEnlace() {
    const m = location.hash.match(/^#sala-([a-z]{4})$/i);
    if (!m) return false;
    history.replaceState(null, '', location.pathname + location.search);
    const codigo = m[1].toUpperCase();
    if (L.pantalla === 'sala' || sesion?.codigo === codigo) return false;
    L = { pantalla: 'entrar', codigo };
    return true;
  }
  window.addEventListener('hashchange', () => { if (porEnlace()) { k.limpiar(); k.pintarRed(); } });
  window.addEventListener('online', revisar);

  return {
    get activa() { return L.pantalla !== null; }, get s() { return V?.s; }, get paso() { return V?.paso; }, get guardada() { return sesion?.codigo; }, get puedeCrear() { return !!claveGuardada(); },
    vista, secreto, acciones: A, escribir, revisar,
    entrada: {
      salaCrear() { L = { pantalla: 'crear' }; }, salaEntrar() { L = { pantalla: 'entrar' }; },
      salaVolver() { L = { pantalla: 'sala' }; V = null; conectar(); },
    },
    iniciar() {
      try { sesion = JSON.parse(localStorage.getItem(CLAVE)); } catch { /* sin almacenamiento */ }
      if (!porEnlace() && sesion) { L = { pantalla: 'sala' }; conectar(); }
    },
  };
};
