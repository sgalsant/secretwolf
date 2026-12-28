/* Ilustraciones originales en SVG. */
(function () {
  'use strict';
  const LOBO = 'M3 40Q-5 29 4 21 10 15 13 9L13 0 19 4Q25 1 32-8L35-5Q33 5 26 11 28 20 24 28L26 40H19L18 30 13 40ZM4 39Q-8 42-12 32-4 36 5 33Z';
  const LOBOS = [[16, 178, 1], [58, 160, 1.05], [104, 172, .95], [150, 190, .9], [190, 204, .8], [224, 212, .72]];
  const CASAS = [[352, 178, 1], [300, 166, 1.1], [326, 212, 1.05], [272, 206, .95], [374, 218, .95]];

  /* Luna llena con el código QR del juego dentro. */
  function lunaQR({ n, d }, x, y, r) {
    const m = r * 1.36 / (n + 2); // tamaño de cada cuadro: el código, con un cuadro de margen, cabe dentro del círculo
    return `<circle cx="${x}" cy="${y}" r="${r + 7}" fill="#fff1cf" opacity=".14"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff1cf"/><path fill="#2a0e1c" shape-rendering="crispEdges" transform="translate(${x - n * m / 2} ${y - n * m / 2}) scale(${m})" d="${d}"/>`;
  }

  /* pueblo: 0-5 casas con luz · banda: 0-6 lobos · luna: 0-2 fase de la luna */
  function escena({ pueblo = 0, banda = 0, luna = 0, caja = '0 84 400 190', titulo = '', portada = false, qr = '' } = {}) {
    const sombra = [22, 40, 62][luna], ly = portada ? 134 : 146;
    const casa = ([x, y, e], i) => `<g transform="translate(${x} ${y}) scale(${e})"><path fill="#f2dcc6" d="M-17 0h34v30h-34z"/><path fill="#c9a595" d="M5 0h12v30H5z"/><path fill="#7d2a2a" d="M9-22h6V0H9z"/><path fill="#e2573f" d="M-23 3 0-21 23 3z"/><path fill="#a93a30" d="M0-21 23 3H8z"/><path fill="${i < pueblo ? '#ffd866' : '#4a1f30'}" d="M-10 8h10v10h-10z"/><path stroke="#7a4238" stroke-width="1.5" d="M-5 8v10M-10 13H0"/><path fill="#4a1f30" d="M7 14h7v16H7z"/>${i < pueblo ? '<circle cx="-5" cy="13" r="15" fill="#ffd866" opacity=".22"/>' : ''}</g>`;
    const pino = (x, y, e, c) => `<path transform="translate(${x} ${y}) scale(${e})" fill="${c}" d="M0-70 14-42H8L20-18H12L26 8H-26L-12-18H-20L-8-42H-14Z"/>`;
    return `<svg class="escena" viewBox="${caja}" preserveAspectRatio="xMidYMid slice" role="${qr ? 'group' : 'img'}" aria-label="${titulo || `Aldea con ${pueblo} casas con luz y ${banda} lobos en el monte`}">
<defs><linearGradient id="ci" x2="0" y2="1"><stop stop-color="#3a1428"/><stop offset=".6" stop-color="#8c3447"/><stop offset="1" stop-color="#ee8a5f"/></linearGradient>
<mask id="lu"><path fill="#fff" d="M0-60h400v400H0z"/><circle cx="${206 + sombra}" cy="${ly - 2 - sombra * .2}" r="31" fill="#000"/></mask></defs>
<path fill="url(#ci)" d="M0-60h400v340H0z"/>${qr ? '' : `<circle cx="206" cy="${ly}" r="31" fill="#fff1cf" opacity=".16"/><circle cx="206" cy="${ly}" r="31" fill="#fff1cf" mask="url(#lu)"/>`}
<g fill="#fff1cf"><circle cx="60" cy="50" r="1.6"/><circle cx="130" cy="84" r="1.4"/><circle cx="260" cy="60" r="1.8"/><circle cx="330" cy="96" r="1.4"/><circle cx="372" cy="46" r="1.6"/><circle cx="24" cy="106" r="1.4"/></g>
<path fill="#74304a" d="M0 196q60-40 130-14 60-26 130 6 70-34 140-8v200H0z"/>
${[[4, 212, .8], [36, 200, .7], [84, 204, .75], [130, 210, .65], [172, 220, .6]].map(a => pino(...a, '#5b2239')).join('')}
<path fill="#4b1a30" d="M0 214q70-24 140 0 70 24 130 14 70-22 130-6v200H0z"/>
<g fill="#1d0812">${LOBOS.slice(0, banda).map(([x, y, e]) => `<g transform="translate(${x} ${y}) scale(${e})"><path d="${LOBO}"/><circle cx="21" cy="5" r="1.7" fill="#ffd866"/></g>`).join('')}</g>
${[1, 0, 3, 2, 4].map(i => casa(CASAS[i], i)).join('')}
${qr ? `<g id="b-compartir" data-ac="compartir" role="button" tabindex="0" aria-label="Compartir el juego con un código QR">${lunaQR(qr, 206, ly, 62)}</g>` : ''}<path fill="#33101f" d="M0 258q100-26 210-4 100 18 190-8v180H0z"/>
${portada ? `<g transform="translate(158 300)"><path fill="#1d0812" d="M-64 0q-34 4-40-24 16 12 42 2z"/><ellipse cx="0" cy="44" rx="78" ry="7" fill="#210814"/><path fill="#1d0812" d="M-40 14h11v30h-11zM-16 18h11v26h-11zM16 18h11v26H16zM38 12h11v32H38z"/>
<path fill="#dcc3b0" d="M-62 4Q-82-2-74-18-72-34-54-34-46-54-24-46-8-60 10-46 32-54 42-36 62-34 60-16 70 0 54 8 48 24 30 18 16 32 0 20-18 32-32 18-56 22-62 4Z"/><path fill="#fff4de" transform="translate(-1 -8) scale(.98 .9)" d="M-62 4Q-82-2-74-18-72-34-54-34-46-54-24-46-8-60 10-46 32-54 42-36 62-34 60-16 70 0 54 8 48 24 30 18 16 32 0 20-18 32-32 18-56 22-62 4Z"/><path fill="#1d0812" d="M50-34 48-58 60-46 72-60 76-36Q88-26 108-20L104-8Q84-2 70-6 52-12 50-34Z"/><path fill="#ffd866" d="M70-32l12 5-11 3z"/><path fill="#fff4de" d="M88-9l3 7 3-8zM96-10l2 6 3-7z"/></g>` : ''}</svg>`;
  }

  const ico = d => `<svg class="ico" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  window.Dibujos = {
    escena,
    luna: (qr, titulo) => `<svg class="lunaqr" viewBox="0 0 200 200" role="img" aria-label="${titulo}">${lunaQR(qr, 100, 100, 92)}</svg>`,
    pueblo: ico('<path d="M6 24L24 8l18 16M11 20v21h26V20M20 41V29h8v12"/>'),
    banda: ico('<path d="M24 23q-6 0-11 9-3 9 5 9 6-3 12 0 8 0 5-9-5-9-11-9z"/><ellipse cx="17" cy="13" rx="3.6" ry="5"/><ellipse cx="31" cy="13" rx="3.6" ry="5"/><ellipse cx="7.5" cy="23" rx="3" ry="4.4"/><ellipse cx="40.5" cy="23" rx="3" ry="4.4"/>'),
    jefe: ico('<path d="M9 5l9 9h12l9-9 1 20-7 5-5 11h-8l-5-11-7-5z"/><path d="M16 22l5 3M32 22l-5 3M22 35h4"/>'),
    registrar: ico('<circle cx="20" cy="20" r="12"/><path d="M29 29l13 13"/>'),
    otear: ico('<path d="M4 24q20-24 40 0-20 24-40 0z"/><circle cx="24" cy="24" r="6"/>'),
    ceder: ico('<path d="M6 32q18-26 32-8M40 12v14H26"/>'),
    desterrar: ico('<path d="M26 8H10v32h16M20 24h22M33 15l9 9-9 9"/>'),
    fin: ico('<path d="M12 42V8q12-6 24 2v16q-12-8-24-2"/>'),
  };
})();
