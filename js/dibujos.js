/* Ilustraciones originales en SVG. */
(function () {
  'use strict';
  const nube = (x, y, e) => `<path transform="translate(${x} ${y}) scale(${e})" d="M0 34C-6 14 18 6 30 14 36-6 72-8 80 10 96-4 126 2 126 20 146 14 160 26 154 38 120 46 30 48 0 34Z"/>`;
  const NUBES = [[-30, 214, 1.25], [120, 236, 1.15], [225, 205, 1.1], [20, 168, 1.3], [170, 160, 1.4], [40, 112, 1.9]];
  const ola = (y, a, c) => `<path fill="${c}" d="M-10 ${y}${Array.from({ length: 11 }, () => `q10 ${-a} 20 0t20 0`).join('')}V420H-10Z"/>`;

  /* faro: 0-5 ventanas encendidas · niebla: 0-6 bancos · marejada: 0-2 altura de las olas */
  function escenaFaro({ pueblo: faro = 0, banda: niebla = 0, marejada = 0, caja = '0 84 400 190', titulo = '' } = {}) {
    const a = 3 + marejada * 5, luz = .25 + faro * .13;
    const ventana = (i, y) => `<path fill="${i < faro ? '#ffe07a' : '#143a40'}" d="M285 ${y}v-7a5 5 0 0 1 10 0v7z"/>`;
    return `<svg class="escena" viewBox="${caja}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${titulo || `Faro con ${faro} ventanas encendidas y ${niebla} bancos de niebla`}">
<defs><linearGradient id="ci" x2="0" y2="1"><stop stop-color="#0d3b41"/><stop offset=".62" stop-color="#2f7f7c"/><stop offset="1" stop-color="#f58a63"/></linearGradient>
<linearGradient id="ha" x1="1" x2="0"><stop stop-color="#fff0ae"/><stop offset="1" stop-color="#fff0ae" stop-opacity="0"/></linearGradient>
<radialGradient id="ff"><stop stop-color="#ff7a55"/><stop offset="1" stop-color="#ff7a55" stop-opacity="0"/></radialGradient></defs>
<path fill="url(#ci)" d="M0-60h400v340H0z"/><circle cx="196" cy="252" r="46" fill="#ffb27f"/>
<path fill="#2a6d6d" d="M0 262q50-26 104-14 40-22 92 6 60-10 110 4 50-8 94 4v20H0z"/>
<g opacity="${luz}"><path fill="url(#ha)" d="M290 118-20 40v104z"/><path fill="url(#ha)" transform="matrix(-1 0 0 1 580 0)" d="M290 118 150 84v62z"/></g>
${ola(270, a * .6, '#1f6a6e')}
<g transform="translate(168 ${262 - marejada * 3}) rotate(${marejada * -5})"><path fill="#0b2a2f" d="M-26 8h54l-9 14h-36z"/><path fill="#fff6df" d="M2 4V-34q24 14 24 38z"/><path fill="#d9cdb4" d="M-2 4V-28q-16 14-18 32z"/><path stroke="#0b2a2f" stroke-width="2" d="M0 8v-46"/></g>
${ola(282, a, '#17575d')}
<path fill="#0b2a2f" d="M-10 420V206q22-10 40 4 24 0 32 26 22 14 24 44 18 30 14 140z"/><path fill="#134047" d="M-10 206q22-10 40 4 24 0 32 26-34-14-72-8z"/>
<circle cx="46" cy="190" r="34" fill="url(#ff)"/><path fill="#ff7a55" d="M41 184h10l2 14H39z"/><path stroke="#0b2a2f" stroke-width="2.5" fill="none" d="M39 184h14M46 184v-6M37 199h18"/>
<path fill="#071d21" d="M8 214q0-34 14-40 14 6 13 24l6-8 3 3-9 14v7z"/>
<path fill="#0b2a2f" d="M216 420q2-90 32-104 10-22 40-22 36-2 50 22 40 8 72 0v104z"/><path fill="#1a4b52" d="M248 316q10-22 40-22 36-2 50 22-20-10-46-8-26-4-44 8z"/>
<path fill="#fff6df" d="M270 302 276 134h28l6 168z"/><path fill="#ff5f45" d="M275 168h30l1 26h-32zM273 220h34l1 28h-36zM271 274h38l1 28h-40z"/><path fill="#0b2a2f" opacity=".2" d="M296 134h8l6 168h-12z"/>
<path fill="#0b2a2f" d="M268 128h44v7h-44zM274 100h32l-16-16z"/><path fill="${faro ? '#ffe07a' : '#b9a86a'}" d="M278 102h24v26h-24z"/><path stroke="#0b2a2f" stroke-width="2" d="M278 100v28M290 100v28M302 100v28"/>
${[288, 262, 236, 210, 162].map((y, i) => ventana(i, y)).join('')}
${ola(318, a, '#0f454b')}${ola(346, a, '#0b363c')}
<g fill="#ded6e6">${NUBES.slice(0, niebla).map(([x, y, e], i) => `<g opacity="${.8 - i * .04}">${nube(x, y, e)}</g>`).join('')}</g></svg>`;
  }

  const LOBO = 'M3 40Q-5 29 4 21 10 15 13 9L13 0 19 4Q25 1 32-8L35-5Q33 5 26 11 28 20 24 28L26 40H19L18 30 13 40ZM4 39Q-8 42-12 32-4 36 5 33Z';
  const LOBOS = [[16, 178, 1], [58, 160, 1.05], [104, 172, .95], [150, 190, .9], [190, 204, .8], [224, 212, .72]];
  const CASAS = [[352, 178, 1], [300, 166, 1.1], [326, 212, 1.05], [272, 206, .95], [374, 218, .95]];

  /* pueblo: 0-5 casas con luz · banda: 0-6 lobos · marejada: 0-2 fase de la luna */
  function escenaAldea({ pueblo = 0, banda = 0, marejada = 0, caja = '0 84 400 190', titulo = '', portada = false } = {}) {
    const sombra = [22, 40, 62][marejada], ly = portada ? 122 : 146;
    const casa = ([x, y, e], i) => `<g transform="translate(${x} ${y}) scale(${e})"><path fill="#f2dcc6" d="M-17 0h34v30h-34z"/><path fill="#c9a595" d="M5 0h12v30H5z"/><path fill="#7d2a2a" d="M9-22h6V0H9z"/><path fill="#e2573f" d="M-23 3 0-21 23 3z"/><path fill="#a93a30" d="M0-21 23 3H8z"/><path fill="${i < pueblo ? '#ffd866' : '#4a1f30'}" d="M-10 8h10v10h-10z"/><path stroke="#7a4238" stroke-width="1.5" d="M-5 8v10M-10 13H0"/><path fill="#4a1f30" d="M7 14h7v16H7z"/>${i < pueblo ? '<circle cx="-5" cy="13" r="15" fill="#ffd866" opacity=".22"/>' : ''}</g>`;
    const pino = (x, y, e, c) => `<path transform="translate(${x} ${y}) scale(${e})" fill="${c}" d="M0-70 14-42H8L20-18H12L26 8H-26L-12-18H-20L-8-42H-14Z"/>`;
    return `<svg class="escena" viewBox="${caja}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${titulo || `Aldea con ${pueblo} casas con luz y ${banda} lobos en el monte`}">
<defs><linearGradient id="ci" x2="0" y2="1"><stop stop-color="#3a1428"/><stop offset=".6" stop-color="#8c3447"/><stop offset="1" stop-color="#ee8a5f"/></linearGradient>
<mask id="lu"><path fill="#fff" d="M0-60h400v400H0z"/><circle cx="${206 + sombra}" cy="${ly - 2 - sombra * .2}" r="31" fill="#000"/></mask></defs>
<path fill="url(#ci)" d="M0-60h400v340H0z"/><circle cx="206" cy="${ly}" r="31" fill="#fff1cf" opacity=".16"/><circle cx="206" cy="${ly}" r="31" fill="#fff1cf" mask="url(#lu)"/>
<g fill="#fff1cf"><circle cx="60" cy="50" r="1.6"/><circle cx="130" cy="84" r="1.4"/><circle cx="260" cy="60" r="1.8"/><circle cx="330" cy="96" r="1.4"/><circle cx="372" cy="46" r="1.6"/><circle cx="24" cy="106" r="1.4"/></g>
<path fill="#74304a" d="M0 196q60-40 130-14 60-26 130 6 70-34 140-8v200H0z"/>
${[[4, 212, .8], [36, 200, .7], [84, 204, .75], [130, 210, .65], [172, 220, .6]].map(a => pino(...a, '#5b2239')).join('')}
<path fill="#4b1a30" d="M0 214q70-24 140 0 70 24 130 14 70-22 130-6v200H0z"/>
<g fill="#1d0812">${LOBOS.slice(0, banda).map(([x, y, e]) => `<g transform="translate(${x} ${y}) scale(${e})"><path d="${LOBO}"/><circle cx="21" cy="5" r="1.7" fill="#ffd866"/></g>`).join('')}</g>
${[1, 0, 3, 2, 4].map(i => casa(CASAS[i], i)).join('')}
<path fill="#33101f" d="M0 258q100-26 210-4 100 18 190-8v180H0z"/>
${portada ? `<g transform="translate(158 300)"><path fill="#1d0812" d="M-64 0q-34 4-40-24 16 12 42 2z"/><ellipse cx="0" cy="44" rx="78" ry="7" fill="#210814"/><path fill="#1d0812" d="M-40 14h11v30h-11zM-16 18h11v26h-11zM16 18h11v26H16zM38 12h11v32H38z"/>
<path fill="#dcc3b0" d="M-62 4Q-82-2-74-18-72-34-54-34-46-54-24-46-8-60 10-46 32-54 42-36 62-34 60-16 70 0 54 8 48 24 30 18 16 32 0 20-18 32-32 18-56 22-62 4Z"/><path fill="#fff4de" transform="translate(-1 -8) scale(.98 .9)" d="M-62 4Q-82-2-74-18-72-34-54-34-46-54-24-46-8-60 10-46 32-54 42-36 62-34 60-16 70 0 54 8 48 24 30 18 16 32 0 20-18 32-32 18-56 22-62 4Z"/><path fill="#1d0812" d="M50-34 48-58 60-46 72-60 76-36Q88-26 108-20L104-8Q84-2 70-6 52-12 50-34Z"/><path fill="#ffd866" d="M70-32l12 5-11 3z"/><path fill="#fff4de" d="M88-9l3 7 3-8zM96-10l2 6 3-7z"/></g>` : ''}</svg>`;
  }

  const ico = d => `<svg class="ico" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const comunes = {
    registrar: ico('<circle cx="20" cy="20" r="12"/><path d="M29 29l13 13"/>'),
    otear: ico('<path d="M4 24q20-24 40 0-20 24-40 0z"/><circle cx="24" cy="24" r="6"/>'),
    ceder: ico('<path d="M6 32q18-26 32-8M40 12v14H26"/>'),
    desterrar: ico('<path d="M26 8H10v32h16M20 24h22M33 15l9 9-9 9"/>'),
    fin: ico('<path d="M12 42V8q12-6 24 2v16q-12-8-24-2"/>'),
  };
  window.Dibujos = {
    aldea: Object.assign({
      escena: escenaAldea,
      pueblo: ico('<path d="M6 24L24 8l18 16M11 20v21h26V20M20 41V29h8v12"/>'),
      banda: ico('<path d="M24 23q-6 0-11 9-3 9 5 9 6-3 12 0 8 0 5-9-5-9-11-9z"/><ellipse cx="17" cy="13" rx="3.6" ry="5"/><ellipse cx="31" cy="13" rx="3.6" ry="5"/><ellipse cx="7.5" cy="23" rx="3" ry="4.4"/><ellipse cx="40.5" cy="23" rx="3" ry="4.4"/>'),
      jefe: ico('<path d="M9 5l9 9h12l9-9 1 20-7 5-5 11h-8l-5-11-7-5z"/><path d="M16 22l5 3M32 22l-5 3M22 35h4"/>'),
    }, comunes),
    faro: Object.assign({
      escena: escenaFaro,
      pueblo: ico('<path d="M18 42l3-24h6l3 24zM19 18h10M20 18v-7h8v7M24 11V6M20 28h8M14 12L5 8M14 17l-9 3M34 12l9-4M34 17l9 3"/>'),
      banda: ico('<path d="M5 15q6-7 12 0t12 0 12 0M9 25q6-7 12 0t12 0 11 0M5 35q6-7 12 0t12 0 12 0"/>'),
      jefe: ico('<path d="M14 24C10 4 38 4 34 24M14 24q-1 12-9 10 3 7 10 1M34 24q1 12 9 10-3 7-10 1M20 27q0 12-7 15M28 27q0 12 7 15M24 28v14"/><circle cx="20" cy="19" r="1.5"/><circle cx="28" cy="19" r="1.5"/>'),
    }, comunes),
  };
})();
