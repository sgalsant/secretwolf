/* Prepara el juego para funcionar como uno de los móviles del banco: con su propia memoria, y con la conexión
   que le da la página. El juego que se carga después es el mismo que usan los jugadores. */
(function () {
  'use strict';
  const movil = parent !== window && parent.banco && parent.banco.moviles[new URLSearchParams(location.search).get('n')];
  if (!movil) { location.replace('./'); return; }
  Object.defineProperty(window, 'localStorage', { value: movil.memoria });
  const { simulado } = parent.banco, Real = simulado ? simulado.Conexion : window.WebSocket;
  window.VOLUMEN = 1 / parent.banco.moviles.length; // suenan todos a la vez en el mismo altavoz
  const traer = window.fetch.bind(window);
  if (simulado) window.fetch = async (url, o) => {
    if (!o) return traer(url);
    const r = await simulado.pedir(new URL(url).pathname, JSON.parse(o.body)); return { ok: true, json: async () => r }; };
  window.WebSocket = function (url, protocolos) {
    if (movil.sinRed) { const nada = { send() {}, close() {} }; setTimeout(() => nada.onclose?.({}), 50); return nada; }
    const ws = new Real(url, protocolos);
    let recibe;
    Object.defineProperty(ws, 'onmessage', { get: () => recibe, set(f) {
      recibe = e => { if (e.data !== 'pong') movil.llega(JSON.parse(e.data)); f(e); };
      if (!simulado) ws.addEventListener('message', recibe);
    } });
    movil.ws = ws;
    return ws;
  };
})();
