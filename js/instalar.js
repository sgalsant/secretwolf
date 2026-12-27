/* Instalar el juego como aplicación y mantenerlo al día. */
window.Instalar = (function () {
  'use strict';
  const { userAgent, platform, maxTouchPoints } = navigator, sw = navigator.serviceWorker, HORA = 3600e3;
  const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
  const local = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  let oferta = null, registro = null, nueva = false, mirado = Date.now(), avisar = () => {};

  // Android y ordenador: el navegador avisa de que se puede instalar. En iPhone y iPad solo se puede a mano.
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); oferta = e; avisar(); });
  window.addEventListener('appinstalled', () => { oferta = null; avisar(); });

  if (sw && !local) {
    let habia = !!sw.controller; // la primera vez que se guarda el juego no es un cambio de versión
    sw.register('sw.js', { updateViaCache: 'none' }).then(r => { registro = r; }, () => { /* sin almacenamiento: se juega igual */ });
    sw.addEventListener('controllerchange', () => { if (habia) { nueva = true; avisar(); } habia = true; });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || !registro || Date.now() - mirado < HORA) return;
      mirado = Date.now();
      registro.update().catch(() => {});
    });
  }

  return {
    get puede() { return !instalada && (ios || !!oferta); },
    /* Hay una versión nueva ya guardada: basta con recargar. */
    get nueva() { return nueva; },
    alCambiar(f) { avisar = f; },
    /* Devuelve false si hay que explicar cómo se hace a mano. */
    pedir() {
      if (!oferta) return false;
      oferta.prompt();
      oferta = null; // cada oferta sirve una sola vez
      return true;
    },
    /* Trae la última versión antes de recargar. */
    async recargar() {
      try {
        await registro?.update();
        const w = registro?.installing || registro?.waiting;
        if (w) await new Promise(listo => { w.addEventListener('statechange', () => /activated|redundant/.test(w.state) && listo()); setTimeout(listo, 10e3); });
      } catch { /* sin red */ }
      location.reload();
    },
  };
})();
