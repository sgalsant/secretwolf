/* Interfaz de SecretWolf: pinta la pantalla que toca según el estado y traduce los toques en jugadas. */
{
  'use strict';
  const M = window.Motor, D = window.Dibujos, T = window.Textos, I = window.Instalar, Mu = window.Musica, app = document.getElementById('app');
  const CLAVE = 'secretwolf.v1', LETRAS_MAX = 14, CIFRAS = 4, REPOSO = 30000, ESPERA = 3; // ESPERA: segundos que hay que mantener pulsado
  const vacio = () => ({ pantalla: 'portada', nombres: ['', '', '', '', ''], modoVoto: 'pulgar', conCodigo: true, partida: null });
  let G = vacio();
  let U = {}; // lo efímero: qué está destapado o seleccionado. Nunca se guarda.
  let clavePantalla = '', pintada = 0, pintadaRed = -1e9;
  let S; // modo de un móvil por persona (js/sala.js)
  const partida = () => (S.activa ? S.s : G.partida);

  // ---------- guardado ----------
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(G)); } catch { /* sin almacenamiento */ } };
  /* Solo existe la partida actual: si la página se recarga, se vuelve a ella hasta que acabe o se cancele. */
  function cargar(copia) {
    try { G = Object.assign(vacio(), JSON.parse(localStorage.getItem(CLAVE)) || copia || {}); } catch { G = Object.assign(vacio(), copia || {}); }
    const s = G.partida;
    if (s && s.fase === 'fin' && !s.avisos.length) G.partida = null;
    if (G.partida) G.pantalla = 'juego'; else if (G.pantalla === 'juego') G.pantalla = 'portada';
  }

  // ---------- piezas ----------
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const nom = i => esc(partida().jugadores[i].nombre);
  const lista = is => is.length ? is.map(nom).join(', ').replace(/, ([^,]*)$/, ' y $1') : 'nadie';
  const boton = (ac, texto, clase = 'ppal', extra = '') => `<button type="button" id="b-${ac}" data-ac="${ac}" class="${clase}" ${extra}>${texto}</button>`;
  const pantalla = (cuerpo, pie, { clase = '', centro = false, arriba = '' } = {}) =>
    `<div class="${clase}" style="display:contents">${arriba}<div class="cuerpo ${centro ? 'centro' : ''} ${clase}">${cuerpo}</div><div class="pie ${clase}">${pie}</div></div>`;
  const h1 = t => `<h1 tabindex="-1">${t}</h1>`;
  const mayus = x => x[0].toUpperCase() + x.slice(1);
  const ordinal = n => n + '.ª';
  const gobierno = s => `<div class="gob"><div><small>${T.a.n}</small>${nom(s.alcalde)}</div><div><small>${T.c.n}</small>${nom(s.alguacil)}</div></div>`;
  const barra = s => `<div class="barra"><span>Ronda ${s.ronda}</span>${boton('menu', 'Menú', '')}</div>`;
  const puntos = n => `<span class="puntos" role="img" aria-label="${n} de 3">${[0, 1, 2].map(i => `<i class="${i < n ? 'si' : ''}"></i>`).join('')}</span>`;

  function tablero(s) {
    const p = M.poderes(s.jugadores.length), prox = p[s.banda];
    const casillas = (n, total, dentro) => Array.from({ length: total }, (_, i) => `<i class="${i < n ? 'si' : ''}">${dentro(i)}</i>`).join('');
    const siguiente = s.banda === 5 ? T.ganaCorto.banda : prox ? T.poder[prox].nombre.toLowerCase() : 'sin poder';
    return `<section class="tablero" aria-label="Tablero">${D.escena({ pueblo: s.pueblo, banda: s.banda, luna: s.luna, caja: '0 84 400 165' })}
      <div class="rutas"><div class="ruta o-pueblo" role="group" aria-label="${s.pueblo} de 5 ${T.ordenes.pueblo}">${T.equipo.pueblo}<div>${casillas(s.pueblo, 5, i => i === 4 ? D.fin : '')}</div></div>
      <div class="ruta o-banda" role="group" aria-label="${s.banda} de 6 ${T.ordenes.banda}">${T.equipo.banda}<div>${casillas(s.banda, 6, i => i === 5 ? D.fin : p[i] ? D[p[i]] : '')}</div></div>
      <div class="mar"><span>${T.contador}${puntos(s.luna)}</span><span>${ordinal(s.banda + 1)} ${T.orden.banda}: <b>${siguiente}</b></span></div>${cambiados(s, s.ronda - 1)}</div></section>`;
  }

  const cambiados = (s, desde) => s.cambios.filter(x => x.ronda >= desde).map(x => `<p class="alerta">Ronda ${x.ronda}: ${{ libre: 'queda libre el sitio', ocupado: 'otro móvil ocupa el sitio' }[x.tipo] || 'se ha cambiado el código'} de <b>${nom(x.i)}</b></p>`).join('');

  function gente(s, permitido, motivo) {
    return `<div class="gente">${s.jugadores.map((j, i) => {
      if (i === s.alcalde) return '';
      const ok = permitido(i);
      return `<button type="button" id="j${i}" data-ac="elegir" data-i="${i}" aria-pressed="${U.sel === i}" ${ok ? '' : 'disabled'}>${nom(i)}${ok ? '' : `<small>${j.vivo ? motivo(i) : 'Desterrado/a'}</small>`}</button>`;
    }).join('')}</div>`;
  }

  /* Todo secreto pasa por aquí: devuelve la cortina o el teclado, o null si quien mira ya se ha identificado. */
  function guardia(i, para) {
    if (U.abierta) return null;
    U.quien = i;
    if (U.olvido) return pantalla(`${h1(`¿Cambiar el código de ${nom(i)}?`)}<p>Hacedlo a la vista de toda la mesa. El cambio se avisa en el tablero y queda en la crónica, para que nadie lo haga a escondidas.</p>`,
      boton('olvidoSi', 'Cambiar el código') + boton('olvidoNo', 'Volver', 'sec'), { centro: true });
    if (!U.tecleando) return cortina(i, para);
    const tiene = G.partida.codigos[i], n = (U.cod || '').length;
    const titulo = tiene ? `Código de ${nom(i)}` : U.primero ? 'Repite el código' : `${nom(i)}, elige un código`;
    const nota = U.fallo || (tiene ? 'Tapa la pantalla con la mano al marcarlo.' : 'Cuatro cifras que solo sepas tú. No uses el PIN de tu móvil ni el de tu tarjeta.');
    const tecla = (d, x = d) => `<button type="button" id="k${d}" data-ac="tecla" data-i="${d}" ${d < 0 ? 'aria-label="Borrar"' : ''}>${x}</button>`;
    return pantalla(`${h1(titulo)}<p class="${U.fallo ? '' : 'suave'}" role="status">${nota}</p>
      <div class="cifras" role="img" aria-label="${n} de ${CIFRAS} cifras">${Array.from({ length: CIFRAS }, (_, k) => `<i class="${k < n ? 'si' : ''}"></i>`).join('')}</div>
      <div class="teclas">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => tecla(d)).join('')}<span></span>${tecla(0)}${tecla(-1, '⌫')}</div>`,
      (tiene ? boton('olvido', 'He olvidado mi código', 'sec') : '') + boton('atras', 'Volver', 'sec'), { clase: 'privada', centro: true });
  }

  const cortina = (i, para, ac = 'abrir') => pantalla(`<p>Pasa el móvil a</p><div class="grande" role="heading" aria-level="1" tabindex="-1">${nom(i)}</div><p class="suave">${para}</p>`,
    boton(ac, `Soy ${nom(i)}`), { clase: 'privada cortina', centro: true, arriba: barra(G.partida) });
  const tapa = texto => `<button type="button" id="tapa" class="tapa" data-tapa><span>Mantén pulsado ${ESPERA} segundos<br>${texto}</span></button>`;
  const carta = (o, extra = '') => `${D[o]}${T.equipo[o]}${extra}`;
  const mano = cartas => `<div class="cartas">${cartas.map((o, i) => `<button type="button" id="c${i}" class="carta" data-ac="elegir" data-i="${i}" aria-pressed="${U.sel === i}">${carta(o)}</button>`).join('')}</div>`;

  function fichaPapel(papel, sabe) {
    const t = T.papel[papel];
    const jefe = sabe.find(x => x.papel === 'jefe'), banda = sabe.filter(x => x.papel === 'banda').map(x => x.i);
    const datos = [jefe && `${T.jefe.El} es <b>${nom(jefe.i)}</b>.`, banda.length && `De tu equipo: <b>${lista(banda)}</b>.`].filter(Boolean);
    return `${D[papel]}<div class="grande">${t.nombre}</div><p>${t.meta}</p><p>${datos.join('<br>') || 'No sabes quién es nadie. Observa y desconfía.'}</p>`;
  }

  const fichaDe = (s, i) => fichaPapel(s.jugadores[i].papel, M.conoce(s, i));
  const proximas = ordenes => `<div class="mini">${ordenes.map((o, k) => `<div class="carta">${carta(o, `<small>${ordinal(k + 1)}</small>`)}</div>`).join('')}</div>`;
  const fichaEquipo = (e, i) => `${D[e]}<div class="grande">${T.equipo[e]}</div><p>Es el equipo de <b>${nom(i)}</b>.</p>`;

  /* Contenido secreto de la tapa. Solo existe en la página tras la cuenta atrás y mientras se mantiene pulsada. */
  function secreto() {
    if (S.activa) return S.secreto();
    const s = G.partida;
    if (U.mirar) return fichaDe(s, U.mirar.i);
    if (s.fase === 'reparto') return fichaDe(s, s.visto);
    return s.poder === 'otear' ? proximas(s.mazo.slice(0, 3)) : fichaEquipo(M.equipo(s.jugadores[s.objetivo]), s.objetivo);
  }

  // ---------- pantallas ----------
  /* La dirección que se comparte: la de esta misma web o, si se ha abierto desde un archivo, la pública. */
  const enlaceJuego = () => (location.protocol === 'file:' ? 'https://sgalsant.github.io/secretwolf/' : new URL('./', document.baseURI).href);
  function compartir() {
    const e = enlaceJuego();
    return pantalla(`${h1('Comparte el juego')}${D.luna(window.QR.trazo(e), 'Código QR con la dirección del juego')}<p>${T.compartir}</p><p class="enlace">${esc(e.replace(/^https?:\/\/|\/$/g, ''))}</p>`,
      `<p id="error" class="nota" role="status">${U.copiado || ''}</p>${boton('enviar', navigator.share ? 'Enviar el enlace' : 'Copiar el enlace')}${boton('cerrarCompartir', 'Volver', 'sec')}`, { centro: true });
  }
  async function enviar() {
    const url = enlaceJuego();
    if (navigator.share) { try { await navigator.share({ title: T.titulo, url }); } catch { /* se ha cancelado */ } return; }
    try { await navigator.clipboard.writeText(url); U.copiado = 'Enlace copiado.'; } catch { U.copiado = 'No se ha podido copiar. Mantén pulsada la dirección para copiarla.'; }
    if (U.compartir) pintar();
  }

  function portada() {
    return `<div class="portada" style="display:contents">${D.escena({ pueblo: 3, banda: 1, luna: 1, caja: '0 20 400 350', titulo: T.dibujo, portada: true, qr: window.QR.trazo(enlaceJuego()) })}
      <h1 tabindex="-1">${T.titulo}</h1><p>${T.lema} De 5 a 10 personas, cada una con su móvil o todas con uno.</p>
      <div class="pie">${S.guardada ? boton('salaVolver', `Volver a la sala ${S.guardada}`) : ''}${S.puedeCrear ? `<div class="dos">${boton('salaCrear', 'Crear una sala', S.guardada ? 'sec' : 'ppal')}${boton('salaEntrar', 'Entrar en una', S.guardada ? 'sec' : 'ppal')}</div>` : boton('salaEntrar', 'Entrar en una sala', S.guardada ? 'sec' : 'ppal')}${boton('nueva', 'Jugar con un solo móvil', 'sec')}${I?.puede ? `<div class="dos">${boton('reglas', 'Cómo se juega', 'sec')}${boton('instalar', 'Instalar', 'sec')}</div>` : boton('reglas', 'Cómo se juega', 'sec')}</div></div>`;
  }

  function jugadores() {
    const n = G.nombres.length;
    return pantalla(`${h1('¿Quién juega?')}<p class="suave">En el orden en que estáis sentados.</p>
      <div class="filas">${G.nombres.map((x, i) => `<div class="fila"><span class="n" style="flex:none">${i + 1}</span>
        <input id="n${i}" data-n="${i}" value="${esc(x)}" maxlength="${LETRAS_MAX}" placeholder="Nombre" aria-label="Nombre ${i + 1}" autocomplete="off" autocapitalize="words" enterkeyhint="next">
        ${i ? `<button type="button" id="s${i}" data-ac="subir" data-i="${i}" class="sec" aria-label="Subir a la posición ${i}">↑</button>` : ''}
        ${n > 5 ? `<button type="button" id="q${i}" data-ac="quitar" data-i="${i}" class="sec" aria-label="Quitar">✕</button>` : ''}</div>`).join('')}</div>
      ${n < 10 ? boton('anadir', 'Añadir a alguien', 'sec') : '<p class="suave">Sois 10, el máximo.</p>'}
      <h2>Cómo votáis</h2><div class="dos">${[['pulgar', 'Con el pulgar'], ['movil', 'Pasando el móvil']].map(([k, t]) => `<button type="button" id="v-${k}" data-ac="modo" data-i="${k}" aria-pressed="${G.modoVoto === k}">${t}</button>`).join('')}</div>
      <p class="nota">${G.modoVoto === 'pulgar' ? 'Cuenta atrás, pulgar arriba o abajo todos a la vez y se anota. Lo más rápido.' : 'Cada voto se marca en secreto y se revelan todos juntos. Más lento, sin despistes.'}</p>
      <h2>Código personal</h2><div class="dos">${[[1, 'Con código'], [0, 'Sin código']].map(([k, t]) => `<button type="button" id="g-${k}" data-ac="codigo" data-i="${k}" aria-pressed="${G.conCodigo === !!k}">${t}</button>`).join('')}</div>
      <p class="nota">${G.conCodigo ? 'Cada cual elige cuatro cifras al recibir su papel y las marca antes de ver cualquier secreto.' : 'Más rápido, pero cualquiera que coja el móvil puede decir que es otra persona y ver su papel.'}</p>`,
      `<p id="error" class="nota" role="alert">${U.error || ''}</p>${boton('repartir', `Repartir papeles (${n})`)}${boton('inicio', 'Volver', 'sec')}`);
  }

  function menu(s) {
    if (U.menu === 'cancelar') return pantalla(`${h1('¿Cancelar la partida?')}<p>Se borra y no se puede recuperar. No gana nadie y los papeles no se revelan.</p>`,
      boton('volver', 'Seguir jugando') + boton('cancelarSi', 'Sí, cancelar la partida', 'sec'), { centro: true });
    return pantalla(h1('Menú') + [s.fase === 'reparto' ? '' : 'papel:Ver mi papel otra vez', 'cronica:Crónica de la partida', 'reglas:Cómo se juega'].filter(Boolean).map(x => boton(...x.split(':'), '')).join('') +
      boton('cancelar', 'Cancelar partida', 'sec') +
      `<p class="nota">Mazo: ${s.mazo.length} órdenes. Descartes: ${s.descartes.length}.</p>`, boton('volver', 'Volver a la partida'));
  }

  function cronica(s) {
    const linea = e => {
      if (e.lunaLlena) return `<b>Ronda ${e.ronda}: ${T.caos}</b><span>Sale sola una ${T.orden[e.orden]}.</span>`;
      const res = !e.elegido ? 'Rechazado' : e.orden === 'rechazada' ? 'Órdenes rechazadas' : e.orden ? mayus(T.orden[e.orden]) : 'En sesión';
      const poder = e.poder ? `<span>${T.poder[e.poder].nombre}${e.objetivo !== undefined ? `: ${nom(e.objetivo)}` : ''}</span>` : '';
      return `<b>Ronda ${e.ronda}: ${res}</b><span>${T.a.n}: ${nom(e.a)}. ${T.c.n}: ${nom(e.c)}</span><span>Sí: ${lista(e.si)}</span><span>No: ${lista(e.no)}</span>${poder}`;
    };
    return pantalla(h1('Crónica') + cambiados(s, 0) + (s.cronica.slice().reverse().map(e => `<div class="cron">${linea(e)}</div>`).join('') || '<p class="suave">Aún no se ha votado ningún gobierno.</p>'), boton('volver', 'Volver'));
  }

  function mirarPapel(s) {
    if (U.mirar.i === undefined) return pantalla(`${h1('¿Quién eres?')}<div class="gente">${s.jugadores.map((_, i) => `<button type="button" id="j${i}" data-ac="soy" data-i="${i}">${nom(i)}</button>`).join('')}</div>`, boton('volver', 'Volver', 'sec'));
    return guardia(U.mirar.i, 'para ver su papel otra vez') || pantalla(h1(nom(U.mirar.i)) + tapa('para ver tu papel'), boton('volver', 'Hecho'), { clase: 'privada' });
  }

  /* `yo` solo llega cuando cada persona tiene su móvil. */
  function aviso(s, a, yo) {
    const enSala = yo !== undefined;
    const poder = a.poder ? `<div class="aviso">${D[a.poder]}<p><b>${nom(a.a)}</b> gana un poder. ${T.poder[a.poder].nombre}: ${T.poder[a.poder].hace}.</p></div>` : '';
    const rechazo = a.rechazo ? `<p class="nota">Desde ahora ${T.c.el} puede pedir que se rechacen las órdenes.</p>` : '';
    const textoSeguir = a.poder && (!enSala || yo === a.a) ? 'Usar el poder' : 'Continuar', seguir = boton('seguir', textoSeguir);
    if (a.tipo === 'inicio') return pantalla(`${h1(`${nom(a.a)} abre el concejo`)}<p class="suave">El sorteo le da el primer turno (${T.a.n}).${enSala ? '' : ' Dejad el móvil donde lo vea toda la mesa.'}</p>`, seguir, { centro: true });
    if (a.tipo === 'voto') {
      const pie = a.elegido ? (a.descartadoJefe ? `<div class="aviso">${D.jefe}<p><b>${nom(a.c)}</b> no es ${T.jefe.el}.</p></div>` : '') + (s.fase === 'sesionAlcalde' ? `<p class="suave">Empieza la sesión: ${T.a.n} y ${T.c.n}, en silencio.</p>` : '')
        : `<p>${T.contador} ${puntos(a.luna)}</p>`;
      return pantalla(`${h1(a.elegido ? 'Gobierno elegido' : 'Gobierno rechazado')}<p class="suave">${T.a.n}: ${nom(a.a)}. ${T.c.n}: ${nom(a.c)}</p>
        <div class="grande marcador"><span>${a.si.length}<small>Sí</small></span><span>${a.no.length}<small>No</small></span></div>
        <p><b>Sí:</b> ${lista(a.si)}<br><b>No:</b> ${lista(a.no)}</p>${pie}`, seguir, { centro: true });
    }
    if (a.tipo === 'orden' || a.tipo === 'lunaLlena') return pantalla(`${h1(a.tipo === 'orden' ? 'Orden aprobada' : T.caos)}
        ${a.tipo === 'lunaLlena' ? '<p class="suave">Habéis rechazado tres gobiernos seguidos. El pueblo se cansa de esperar y se aprueba una orden al azar.</p>' : enSala ? '' : '<p class="suave">Enseñad esta pantalla a toda la mesa.</p>'}
        <div class="grande orden o-${a.orden}">${D[a.orden]}${T.equipo[a.orden]}</div><p><b>${T.equipo[a.orden]}: ${a.total} de ${a.orden === 'pueblo' ? 5 : 6}</b></p>${a.tipo === 'lunaLlena' && a.orden === 'banda' ? `<p class="nota">Esta vez, ${T.a.el} no gana ningún poder.</p>` : ''}${poder}${rechazo}`,
      a.tipo === 'orden' && !enSala ? boton('seguir', textoSeguir, 'ppal', 'disabled data-espera') : seguir, { centro: true });
    if (a.tipo === 'rechazo') return pantalla(`${h1('Órdenes rechazadas')}<p>${nom(a.c)} lo pidió y ${nom(a.a)} aceptó. No se aprueba nada y avanza ${T.elContador}.</p>`, seguir, { centro: true });
    return pantalla(`<div style="font-size:70px">${D[a.jefe ? 'jefe' : 'desterrar']}</div>${h1(`${nom(a.i)} se va del pueblo`)}<p>${a.jefe ? `¡Era ${T.jefe.el}!` : `No era ${T.jefe.el}. Ya no habla, no vota y no gobierna; su papel sigue en secreto.`}</p>`, seguir, { centro: true });
  }

  function votacion(s) {
    const electores = M.vivos(s), empezada = Object.keys(s.votos).length > 0;
    if (s.modoVoto === 'movil' && (U.votando || empezada)) {
      const n = s.jugadores.length, i = electores.slice().sort((a, b) => (a - s.alcalde + n) % n - (b - s.alcalde + n) % n).find(k => !(k in s.votos));
      U.votante = i;
      if (!U.abierta) return cortina(i, `para votar (${Object.keys(s.votos).length + 1} de ${electores.length})`, 'abrirVoto');
      return pantalla(`${h1(`${nom(i)}, ¿apruebas este gobierno?`)}${gobierno(s)}<div class="dos papeleta">${[['1', 'Sí'], ['0', 'No']].map(([k, t]) => `<button type="button" id="p${k}" data-ac="papeleta" data-i="${k}" aria-pressed="${U.sel === k}">${t}</button>`).join('')}</div>`,
        boton('guardarVoto', 'Guardar voto', 'ppal', U.sel ? '' : 'disabled'), { clase: 'privada' });
    }
    const cambiar = empezada ? '' : boton('retirar', 'Cambiar la propuesta', 'sec');
    if (s.modoVoto === 'movil') return pantalla(`${h1('Gobierno propuesto')}${gobierno(s)}<p class="suave">Debatid lo que haga falta. Después, el móvil pasa por todos.</p>`, boton('empezarVoto', 'Empezar a votar') + cambiar, { arriba: barra(s) + tablero(s) });
    const faltan = electores.filter(i => !(i in s.votos)).length;
    return pantalla(`${h1('¿Aprobáis este gobierno?')}${gobierno(s)}<p class="suave">Debatid y votad todos a la vez con el pulgar. Después, anotad cada voto.</p>
      ${boton('cuenta', 'Cuenta atrás', '')}
      <div class="filas">${electores.map(i => `<div class="fila" role="group" aria-label="${nom(i)}"><span>${nom(i)}</span>${[[true, 'Sí'], [false, 'No']].map(([v, t]) => `<button type="button" id="v${i}${t}" data-ac="voto" data-i="${i}" data-v="${v ? 1 : 0}" aria-pressed="${s.votos[i] === v}">${t}</button>`).join('')}</div>`).join('')}</div>`,
      boton('contar', faltan ? `Faltan ${faltan} por anotar` : 'Contar votos', 'ppal', faltan ? 'disabled' : '') + cambiar, { arriba: barra(s) });
  }

  function poder(s) {
    const p = T.poder[s.poder];
    if (s.poder === 'otear' || s.objetivo !== null) {
      const otea = s.poder === 'otear';
      return guardia(s.alcalde, otea ? 'para ver las tres próximas órdenes' : `para registrar a ${nom(s.objetivo)}`) || pantalla(h1(otea ? 'Las tres próximas órdenes' : `Registras a ${nom(s.objetivo)}`) + tapa(otea ? 'para verlas' : 'para ver su equipo') + '<p class="suave">Después puedes decir la verdad… o no.</p>',
        boton('cerrarPoder', 'Hecho', 'ppal', U.visto ? '' : 'disabled'), { clase: 'privada' });
    }
    return pantalla(`${h1(`${nom(s.alcalde)}, ${p.pregunta}`)}${gente(s, i => M.puedeSerObjetivo(s, i), () => 'Ya registrado/a')}<p class="nota">${p.nota}</p>`,
      boton('usarPoder', U.sel === undefined ? 'Elige a alguien' : `${p.boton} ${nom(U.sel)}`, 'ppal', U.sel === undefined ? 'disabled' : ''), { arriba: barra(s) });
  }

  function fin(s, pie) {
    const g = s.ganador, jefe = s.jugadores.findIndex(j => j.papel === 'jefe');
    return pantalla(`${h1(T.gana[g])}<p>${T.motivo[s.motivo]}</p>
      <div class="alfa">${D.jefe}<div>${T.jefe.El} era<b class="grande">${nom(jefe)}</b></div></div>
      <div class="filas">${s.jugadores.map((j, i) => `<div class="fila${i === jefe ? ' es-alfa' : ''}"><span>${nom(i)}${j.vivo ? '' : ' <span class="nota">(fuera)</span>'}</span><span class="et o-${M.equipo(j)}">${j.papel === 'jefe' ? T.papel.jefe.nombre : T.equipo[j.papel]}</span></div>`).join('')}</div>${g === 'pueblo' ? `${boton('musica', Mu.suena ? 'Quitar la música' : 'Poner la música', 'sec')}<p class="nota">${T.musica}</p>` : ''}`,
      pie || boton('otra', 'Otra partida con los mismos') + `<div class="dos">${boton('nueva', 'Cambiar jugadores', 'sec')}${boton('cronica', 'Ver la crónica', 'sec')}</div>`,
      { arriba: D.escena({ pueblo: g === 'pueblo' ? 5 : 0, banda: g === 'pueblo' ? 0 : 6, luna: g === 'pueblo' ? 0 : 2, caja: '0 84 400 190' }) });
  }

  function juego(s) {
    if (U.mirar) return mirarPapel(s);
    if (U.menu) return U.menu === 'cronica' ? cronica(s) : menu(s);
    if (s.avisos.length) return aviso(s, s.avisos[0]);
    const elegida = U.sel === undefined;
    switch (s.fase) {
      case 'reparto':
        return guardia(s.visto, `para ver su papel (${s.visto + 1} de ${s.jugadores.length})`) || pantalla(h1(nom(s.visto)) + tapa('para ver tu papel') + '<p class="suave">Que nadie más mire. Podrás volver a verlo desde el menú.</p>', boton('papelVisto', 'Ya lo he visto', 'ppal', U.visto ? '' : 'disabled'), { clase: 'privada' });
      case 'propuesta':
        return pantalla(`${h1(`${nom(s.alcalde)} propone ${T.c.n}`)}${gente(s, i => M.puedeAlguacil(s, i), () => 'Último gobierno')}`,
          boton('proponer', elegida ? 'Elige a alguien' : `Proponer a ${nom(U.sel)}`, 'ppal', elegida ? 'disabled' : ''), { arriba: barra(s) + tablero(s) });
      case 'votacion': return votacion(s);
      case 'sesionAlcalde':
        return guardia(s.alcalde, `${T.a.n}: vas a recibir tres órdenes`) || pantalla(`${h1('Descarta una')}${mano(s.mano)}<p class="suave">Las otras dos pasan a ${nom(s.alguacil)}. Sin hablar ni hacer gestos.</p>`, boton('descartar', elegida ? 'Toca la que descartas' : 'Descartar esta', 'ppal', elegida ? 'disabled' : ''), { clase: 'privada' });
      case 'sesionAlguacil':
        return guardia(s.alguacil, s.rechazoNegado ? 'Rechazo denegado: tienes que aprobar una' : `${T.c.n}: vas a recibir dos órdenes`) || pantalla(`${h1('Aprueba una')}${mano(s.mano)}<p class="suave">La otra se descarta sin que nadie la vea.</p>`,
          boton('aprobar', elegida ? 'Toca la que apruebas' : 'Aprobar esta', 'ppal', elegida ? 'disabled' : '') + (M.puedePedirRechazo(s) ? boton('pedirRechazo', 'Pedir que se rechacen las dos', 'sec') : ''), { clase: 'privada' });
      case 'rechazo':
        return pantalla(`${h1(`${nom(s.alguacil)} pide rechazar las órdenes`)}<p>Decide <b>${nom(s.alcalde)}</b>. Si acepta, se descartan las dos y avanza ${T.elContador}. Si se niega, ${nom(s.alguacil)} tendrá que aprobar una.</p>`,
          boton('aceptar', 'Aceptar el rechazo') + boton('negar', 'Negarse', 'sec'), { centro: true, arriba: barra(s) });
      case 'poder': return poder(s);
      default: return fin(s);
    }
  }

  const vista = () => U.reglas ? pantalla(h1('Cómo se juega') + T.reglas, boton('cerrarReglas', 'Volver')).replace('class="cuerpo ', 'class="cuerpo texto ')
    : U.compartir ? compartir()
    : U.instalar ? pantalla(h1('Instalar en este móvil') + T.instalar, boton('cerrarInstalar', 'Volver')).replace('class="cuerpo ', 'class="cuerpo texto ')
    : S.activa ? S.vista() : G.pantalla === 'jugadores' ? jugadores() : G.pantalla === 'juego' && G.partida ? juego(G.partida) : portada();

  function pintar() {
    const foco = document.activeElement?.id, arriba = app.querySelector('.cuerpo')?.scrollTop || 0;
    app.innerHTML = vista();
    atrasada = false; pasoPintado = S.paso;
    const titulo = app.querySelector('h1,[role=heading]'), clave = G.pantalla + (titulo ? titulo.textContent : '') + !!U.abierta, igual = clave === clavePantalla;
    if (igual) {
      const c = app.querySelector('.cuerpo');
      if (c) c.scrollTop = arriba;
      if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
    } else { pintada = performance.now(); titulo?.focus({ preventScroll: true }); }
    clavePantalla = clave;
    const espera = app.querySelector('[data-espera]'); // da tiempo a que toda la mesa vea la orden
    if (espera) setTimeout(() => { espera.disabled = false; }, 2000);
    if (U.enviando) for (const b of app.querySelectorAll('.pie button')) b.disabled = true;
    return !igual;
  }

  /* Cambios que llegan de la sala: no quitan de debajo del dedo lo que se está pulsando (el toque se perdería),
     y un toque pensado para la pantalla anterior no cuenta en la nueva. */
  let atrasada = false, dedo = false, pasoPintado, levanta;
  function pintarRed() {
    if (destapada || dedo) { atrasada = true; return; }
    if (pintar()) pintadaRed = performance.now();
    if (S.activa) despierta();
  }

  /* Una versión nueva entra sola, pero nunca a mitad de una partida ni mientras se escriben los nombres. */
  const enPortada = () => G.pantalla === 'portada' && !S.activa && !U.reglas && !U.instalar && !U.compartir;
  function alDia() { if (I?.nueva && enPortada()) location.reload(); }

  /* La canción acaba al empezar otra partida o salir. */
  const enVictoria = () => partida()?.fase === 'fin' && partida().ganador === 'pueblo';
  function musica() { if (Mu.suena && !enVictoria()) Mu.callar(); }

  // ---------- acciones ----------
  const limpiar = () => { U = {}; };
  const jugar = f => (...a) => { f(G.partida, ...a); limpiar(); };

  function repartir() {
    const n = G.nombres.map(x => x.trim());
    if (n.some(x => !x)) { U.error = 'Falta algún nombre.'; return; }
    if (new Set(n.map(x => x.toLowerCase())).size < n.length) { U.error = 'Hay dos nombres iguales.'; return; }
    G.nombres = n;
    G.partida = M.crear(n, G.modoVoto);
    G.partida.codigos = G.conCodigo ? {} : null;
    G.partida.cambios = [];
    G.pantalla = 'juego';
    limpiar();
    despierta();
  }

  function cuentaAtras() {
    const caja = document.createElement('div');
    caja.className = 'cuenta grande'; caja.setAttribute('role', 'alert');
    app.append(caja);
    const paso = k => {
      if (!caja.isConnected) return;
      if (k === 4) return caja.remove();
      caja.textContent = ['3', '2', '1', '¡Ya!'][k];
      try { navigator.vibrate?.(k === 3 ? 250 : 60); } catch { /* sin vibración */ }
      setTimeout(paso, k === 3 ? 1600 : 800, k + 1);
    };
    paso(0);
  }

  const A = {
    nueva() { limpiar(); G.partida = null; G.pantalla = 'jugadores'; },
    inicio() { limpiar(); G.pantalla = 'portada'; },
    musica() { if (Mu.suena) Mu.callar(); else Mu.tocar(0); },
    reglas() { U.reglas = true; }, cerrarReglas() { U.reglas = false; },
    compartir() { U.compartir = true; }, cerrarCompartir() { limpiar(); }, enviar,
    instalar() { if (!I.pedir()) U.instalar = true; }, cerrarInstalar() { U.instalar = false; },
    anadir() { G.nombres.push(''); U.enfocar = 'n' + (G.nombres.length - 1); },
    quitar(i) { G.nombres.splice(i, 1); },
    subir(i) { [G.nombres[i - 1], G.nombres[i]] = [G.nombres[i], G.nombres[i - 1]]; U.enfocar = 's' + (i - 1); },
    modo(k) { G.modoVoto = k; },
    repartir, otra: repartir,
    menu() { limpiar(); U.menu = 'menu'; }, cronica() { U.menu = 'cronica'; },
    papel() { limpiar(); U.mirar = {}; }, soy(i) { U.mirar = { i }; },
    volver() { const m = U.menu === 'cronica' && G.partida.fase !== 'fin'; limpiar(); if (m) U.menu = 'menu'; },
    cancelar() { U.menu = 'cancelar'; }, cancelarSi() { limpiar(); G.partida = null; G.pantalla = 'portada'; },
    codigo(k) { G.conCodigo = !!k; },
    abrir() { if (G.partida.codigos) { U.tecleando = true; U.cod = ''; } else U.abierta = true; },
    abrirVoto() { U.abierta = true; }, // votar no enseña ningún secreto: basta la cortina
    tecla(d) {
      const c = G.partida.codigos, i = U.quien;
      U.fallo = '';
      U.cod = d < 0 ? U.cod.slice(0, -1) : U.cod + d;
      if (U.cod.length < CIFRAS) return;
      const cod = U.cod;
      U.cod = '';
      if (c[i]) { if (cod === c[i]) U.abierta = true; else U.fallo = `Ese no es el código de ${nom(i)}.`; }
      else if (!U.primero) U.primero = cod;
      else if (U.primero === cod) { c[i] = cod; U.abierta = true; }
      else { U.primero = ''; U.fallo = 'No coinciden. Elige el código de nuevo.'; }
    },
    olvido() { U.olvido = true; }, olvidoNo() { U.olvido = false; }, atras() { U.tecleando = false; U.cod = U.primero = U.fallo = ''; },
    olvidoSi() { const s = G.partida; delete s.codigos[U.quien]; s.cambios.push({ i: U.quien, ronda: s.ronda }); U.olvido = U.tecleando = false; },
    elegir(i) { U.sel = i; }, papeleta(k) { U.sel = String(k); },
    seguir: jugar(s => s.avisos.shift()),
    papelVisto: jugar(M.papelVisto),
    proponer() { M.proponer(G.partida, U.sel); limpiar(); },
    retirar: jugar(M.retirarPropuesta),
    voto(i, v) { G.partida.votos[i] = v === '1'; },
    contar: jugar(s => M.votar(s, s.votos)),
    empezarVoto() { U.votando = true; },
    guardarVoto() {
      const s = G.partida;
      s.votos[U.votante] = U.sel === '1';
      limpiar(); U.votando = true;
      if (M.vivos(s).every(i => i in s.votos)) { M.votar(s, s.votos); limpiar(); }
    },
    descartar() { M.descartar(G.partida, U.sel); limpiar(); },
    aprobar() { M.aprobar(G.partida, U.sel); limpiar(); },
    pedirRechazo: jugar(M.pedirRechazo),
    aceptar: jugar(s => M.responderRechazo(s, true)), negar: jugar(s => M.responderRechazo(s, false)),
    usarPoder() { M.usarPoder(G.partida, U.sel); limpiar(); },
    cerrarPoder: jugar(M.cerrarPoder),
  };

  app.addEventListener('click', e => {
    const b = e.target.closest('[data-ac]');
    if (!b || b.disabled) return;
    const { ac, i, v } = b.dataset;
    if (ac.startsWith('abrir') && performance.now() - pintada < 700) return; // un doble toque no abre la cortina
    if (performance.now() - pintadaRed < 350 || (atrasada && S.paso !== pasoPintado)) return;
    if (ac === 'cuenta') return cuentaAtras();
    const antes = enVictoria();
    ((S.activa && S.acciones[ac]) || A[ac])(i === undefined || ac === 'modo' ? i : Number(i), v);
    if (!S.activa && !antes && enVictoria()) Mu.tocar();
    musica();
    guardar();
    pintar();
    alDia();
    if (U.enfocar) { document.getElementById(U.enfocar)?.focus(); delete U.enfocar; }
  });

  app.addEventListener('input', e => {
    if (e.target.dataset.sala) {
      const v = S.escribir(e.target.dataset.sala, e.target.value);
      if (v !== e.target.value) e.target.value = v;
      document.getElementById('error').textContent = '';
      return;
    }
    if (e.target.dataset.n === undefined) return;
    G.nombres[e.target.dataset.n] = e.target.value;
    U.error = ''; document.getElementById('error').textContent = '';
    guardar();
  });
  app.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.dataset.sala) (e.target.dataset.sala !== 'nombre' ? document.getElementById('f-nombre').focus() : document.getElementById('b-entrarYa').click());
    if (e.key === 'Enter' && e.target.dataset.n !== undefined) document.getElementById('n' + (Number(e.target.dataset.n) + 1))?.focus();
    if ((e.key === ' ' || e.key === 'Enter') && e.target.id === 'b-compartir') { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    if ((e.key === ' ' || e.key === 'Enter') && e.target.dataset.tapa !== undefined) { e.preventDefault(); if (!e.repeat) destapar(e.target); }
  });

  // Mantener pulsado para ver
  let destapada = null, cubierta = '', reloj = 0;
  function destapar(t) {
    if (destapada) return;
    destapada = t; cubierta = t.innerHTML;
    t.classList.add('contando');
    contar(t, ESPERA);
  }
  function contar(t, quedan) {
    if (quedan) {
      t.innerHTML = `<div class="grande">${quedan}</div><span>No sueltes</span>`;
      reloj = setTimeout(contar, 1000, t, quedan - 1);
      return;
    }
    t.innerHTML = secreto();
    t.classList.replace('contando', 'ver');
    U.visto = true;
  }
  function tapar() {
    if (!destapada) return;
    clearTimeout(reloj);
    destapada.innerHTML = cubierta; destapada.classList.remove('ver', 'contando'); destapada = null;
    if (U.visto) app.querySelector('.pie .ppal')?.removeAttribute('disabled');
    if (atrasada) { atrasada = false; pintarRed(); }
  }
  app.addEventListener('pointerdown', e => { const t = e.target.closest('[data-tapa]'); if (t) destapar(t); });
  app.addEventListener('contextmenu', e => { if (e.target.closest('[data-tapa]')) e.preventDefault(); });
  for (const x of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(x, tapar);
  window.addEventListener('keyup', tapar);

  // Pantalla encendida durante la partida y secretos tapados al salir de la aplicación
  async function despierta() { try { await navigator.wakeLock?.request('screen'); } catch { /* no disponible */ } }
  function cubrir() {
    tapar();
    if (!U.abierta && !U.tecleando) return;
    U.abierta = U.tecleando = U.olvido = U.visto = false;
    U.sel = undefined; U.cod = U.primero = U.fallo = '';
    pintar();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) cubrir(); else { if (G.pantalla === 'juego' || S.activa) despierta(); S.revisar(); } });
  for (const x of ['blur', 'pagehide']) window.addEventListener(x, cubrir);
  document.addEventListener('visibilitychange', () => { if (document.hidden && Mu.suena) { Mu.callar(); pintar(); } });
  for (const x of ['pointerup', 'click']) window.addEventListener(x, () => { if (partida() || S.activa) Mu.preparar(); }, true);
  Mu.alCambiar(() => pintarRed());
  window.addEventListener('pointerdown', () => { clearTimeout(levanta); dedo = true; }, true);
  const soltar = () => { clearTimeout(levanta); dedo = false; if (atrasada) pintarRed(); };
  window.addEventListener('click', soltar); // el toque ya se ha atendido
  for (const x of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(x, () => { clearTimeout(levanta); levanta = setTimeout(soltar, 80); }); // o no lo ha habido
  let reposo;
  const vigilar = () => { clearTimeout(reposo); reposo = setTimeout(() => { if (destapada) vigilar(); else cubrir(); }, REPOSO); };
  for (const x of ['pointerdown', 'keydown']) window.addEventListener(x, vigilar, true);

  S = window.crearSala({
    pantalla, h1, boton, esc, nom, lista, gobierno, tablero, gente, mano, tapa, aviso, cronica, fin, fichaPapel, proximas, fichaEquipo, pintarRed,
    limpiar, musica, enVictoria, get U() { return U; },
  });
  Object.assign(A, S.entrada);
  I?.alCambiar(() => { if (enPortada()) { pintar(); alDia(); } });

  const hot = window.claude?.hot;
  hot?.snapshot?.(() => G);
  const arrancar = d => { cargar(d && d.pantalla ? d : null); S.iniciar(); pintar(); if (G.partida) despierta(); };
  hot?.ready ? hot.ready(arrancar) : arrancar(hot?.data);
}
