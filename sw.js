/* Guarda el juego en el móvil para abrirlo sin conexión. Cada versión se guarda entera, con su nombre, para no mezclar
   archivos de dos versiones; montar.sh pone la etiqueta de la release. */
const VERSION = 'desarrollo', NOMBRE = 'secretwolf-', CACHE = NOMBRE + VERSION;
const ARCHIVOS = ['index.html', 'css/estilos.css', 'css/fuentes/figtree.woff2', 'css/fuentes/passion-one.woff2',
  'js/motor.js', 'js/dibujos.js', 'js/textos.js', 'js/qr.js', 'js/sala.js', 'js/instalar.js', 'js/musica.js', 'js/app.js', 'audio/bella-ciao.mp3'];
const BASE = new URL('./', self.location).href;

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(ARCHIVOS.map(async f => {
    const r = await fetch(`${f}?v=${VERSION}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`${f}: ${r.status}`);
    await c.put(f, r);
  }));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith(NOMBRE) && n !== CACHE) await caches.delete(n);
  await self.clients.claim();
})()));

/* Lo demás (el servidor de las salas, el banco de pruebas) va siempre por la red. */
self.addEventListener('fetch', e => {
  const { method, url, referrer } = e.request, limpia = url.split(/[?#]/)[0];
  if (method !== 'GET' || !limpia.startsWith(BASE) || referrer.startsWith(BASE + 'prueba/')) return;
  const f = limpia.slice(BASE.length) || 'index.html';
  if (ARCHIVOS.includes(f)) e.respondWith(caches.open(CACHE).then(c => c.match(f)).then(r => r || fetch(e.request)));
});
