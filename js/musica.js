/* La canción de la victoria de los Campesinos. Los navegadores solo dejan sonar tras un toque: por eso se prepara
   con los toques de la partida, y en una sala suena después sin que haya que tocar nada. */
window.Musica = (function () {
  'use strict';
  const RUTA = 'audio/bella-ciao.mp3', MARGEN = 1500;
  let ctx = null, datos = null, fuente = null, turno = 0, suena = false, avisar = () => {};
  const sesion = tipo => { try { navigator.audioSession.type = tipo; } catch { /* solo existe en iPhone y iPad */ } };

  function preparar() {
    try { ctx ||= new AudioContext(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); } catch { /* sin sonido */ }
    datos ||= fetch(RUTA).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(() => { datos = null; });
  }
  function callar() {
    turno++;
    if (fuente) { fuente.onended = null; try { fuente.stop(); } catch { /* no había empezado */ } fuente = null; }
    if (suena) sesion('auto');
    suena = false;
  }
  /* Empieza tras un margen fijo, y quien tarda más en cargarla entra por donde va: así los móviles suenan a la vez. */
  async function tocar(margen = MARGEN) {
    callar();
    const mio = turno, inicio = performance.now() + margen;
    suena = true;
    sesion('playback'); // en iPhone suena aunque esté en silencio
    preparar();
    try {
      const pista = await ctx.decodeAudioData((await datos).slice(0));
      await ctx.resume();
      if (mio !== turno) return;
      const volumen = ctx.createGain(), falta = (inicio - performance.now()) / 1000;
      volumen.gain.value = window.VOLUMEN ?? 1;
      fuente = ctx.createBufferSource();
      fuente.buffer = pista;
      fuente.connect(volumen).connect(ctx.destination);
      fuente.onended = () => { callar(); avisar(); };
      fuente.start(ctx.currentTime + Math.max(0, falta), Math.max(0, -falta));
    } catch { if (mio === turno) { callar(); avisar(); } }
  }
  return { preparar, tocar, callar, alCambiar(f) { avisar = f; }, get suena() { return suena; } };
})();
