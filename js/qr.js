/* Código QR en SVG, sin librerías ni servicios externos. Solo lo que necesita el juego: texto corto
   (hasta 106 letras), corrección L y versiones 1 a 5, que llevan un único bloque de datos. */
(function (raiz) {
  'use strict';
  const DATOS = [19, 34, 55, 80, 108], CORRECCION = [7, 10, 15, 20, 26];

  const EXP = [], LOG = [];
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
  const por = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

  function correccion(datos, n) {
    let g = [1];
    for (let i = 0; i < n; i++) g = [...g, 0].map((c, k) => c ^ (k ? por(g[k - 1], EXP[i]) : 0));
    const resto = [...datos, ...Array(n).fill(0)];
    for (let i = 0; i < datos.length; i++) { const f = resto[i]; if (f) g.forEach((c, k) => { resto[i + k] ^= por(c, f); }); }
    return resto.slice(datos.length);
  }

  const MASCARAS = [(f, c) => (f + c) % 2, f => f % 2, (f, c) => c % 3, (f, c) => (f + c) % 3, (f, c) => (Math.floor(f / 2) + Math.floor(c / 3)) % 2,
    (f, c) => f * c % 2 + f * c % 3, (f, c) => (f * c % 2 + f * c % 3) % 2, (f, c) => ((f + c) % 2 + f * c % 3) % 2];

  /* Cuánto cuesta leerlo: rachas, bloques del mismo color, dibujos parecidos a las esquinas y desequilibrio. */
  function penalizacion(m) {
    const n = m.length;
    let p = 0, oscuros = 0;
    for (const linea of [...m, ...m.map((_, c) => m.map(f => f[c]))]) {
      const t = linea.join('');
      for (const r of t.match(/0{5,}|1{5,}/g) || []) p += r.length - 2;
      for (let i = 0; i + 11 <= n; i++) if (/^(10111010000|00001011101)$/.test(t.slice(i, i + 11))) p += 40;
    }
    for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) {
      oscuros += m[f][c];
      if (f && c && m[f][c] === m[f - 1][c] && m[f][c] === m[f][c - 1] && m[f][c] === m[f - 1][c - 1]) p += 3;
    }
    return p + Math.floor(Math.abs(oscuros / (n * n) - .5) * 20) * 10;
  }

  function matriz(texto) {
    const bytes = [...new TextEncoder().encode(texto)], v = DATOS.findIndex(d => bytes.length + 2 <= d);
    if (v < 0) throw new Error('Texto demasiado largo para el QR');
    let bits = '0100' + bytes.length.toString(2).padStart(8, '0') + bytes.map(b => b.toString(2).padStart(8, '0')).join('');
    bits = bits.padEnd(Math.min(bits.length + 4, DATOS[v] * 8), '0');
    const datos = (bits.padEnd(Math.ceil(bits.length / 8) * 8, '0').match(/.{8}/g)).map(b => parseInt(b, 2));
    for (let i = 0; datos.length < DATOS[v]; i++) datos.push(i % 2 ? 17 : 236);
    const flujo = [...datos, ...correccion(datos, CORRECCION[v])].map(b => b.toString(2).padStart(8, '0')).join('');

    const n = 21 + v * 4, m = Array.from({ length: n }, () => Array(n).fill(null));
    const cuadro = (f0, c0, r, color) => { for (let f = -r; f <= r; f++) for (let c = -r; c <= r; c++) if (m[f0 + f]?.[c0 + c] !== undefined) m[f0 + f][c0 + c] = color(Math.max(Math.abs(f), Math.abs(c))); };
    for (const [f, c] of [[3, 3], [3, n - 4], [n - 4, 3]]) cuadro(f, c, 4, d => (d === 2 || d === 4 ? 0 : 1));
    if (v) cuadro(n - 7, n - 7, 2, d => (d === 1 ? 0 : 1));
    for (let i = 8; i < n - 8; i++) m[6][i] = m[i][6] = 1 - i % 2;
    const formato = Array.from({ length: 15 }, (_, i) => [i < 6 ? [8, i] : i < 8 ? [8, i + 1] : i === 8 ? [7, 8] : [14 - i, 8], i < 7 ? [n - 1 - i, 8] : [8, n - 15 + i]]);
    formato.flat().forEach(([f, c]) => { m[f][c] = 0; });
    m[n - 8][8] = 1;

    const libres = [];
    for (let c = n - 1, sube = true; c > 0; c -= 2, sube = !sube) {
      if (c === 6) c--;
      for (let k = 0; k < n; k++) for (const x of [c, c - 1]) { const f = sube ? n - 1 - k : k; if (m[f][x] === null) libres.push([f, x]); }
    }
    let mejor, menor = Infinity;
    MASCARAS.forEach((mascara, k) => {
      const q = m.map(f => f.slice());
      libres.forEach(([f, c], i) => { q[f][c] = Number(flujo[i] || 0) ^ (mascara(f, c) === 0 ? 1 : 0); });
      const tipo = 8 | k; // corrección L y máscara
      let r = tipo << 10;
      for (let i = 14; i >= 10; i--) if (r >> i & 1) r ^= 0x537 << (i - 10);
      const f15 = (tipo << 10 | r) ^ 0x5412;
      formato.forEach((sitios, i) => sitios.forEach(([f, c]) => { q[f][c] = f15 >> (14 - i) & 1; }));
      const p = penalizacion(q);
      if (p < menor) { menor = p; mejor = q; }
    });
    return mejor;
  }

  /* n: cuadros por lado; d: su dibujo, a un cuadro por unidad. */
  function trazo(texto) {
    const m = matriz(texto);
    return { n: m.length, d: m.map((f, y) => f.map((x, c) => (x ? `M${c} ${y}h1v1h-1z` : '')).join('')).join('') };
  }

  function svg(texto, titulo) {
    const { n, d } = trazo(texto);
    return `<svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="${titulo}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#000" transform="translate(4 4)" d="${d}"/></svg>`;
  }

  raiz.QR = { svg, trazo, matriz };
  if (typeof module !== 'undefined') module.exports = raiz.QR;
})(typeof globalThis !== 'undefined' ? globalThis : this);
