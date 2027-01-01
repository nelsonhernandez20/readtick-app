// Dibuja las banderas de Batalla de países en client/public/paises/ (cuadradas, pensadas para verse dentro de una bola).
// Son archivos y no emojis porque Windows no trae emojis de banderas.   node scripts/paises-banderas.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const S = 60;
const bands = (list, vertical) => {
  const total = list.reduce((sum, [, size = 1]) => sum + size, 0);
  let at = 0;
  return list.map(([color, size = 1]) => {
    const from = at / total * S;
    at += size;
    const long = size / total * S + .3;
    return vertical ? `<rect x="${from}" width="${long}" height="${S}" fill="${color}"/>` : `<rect y="${from}" width="${S}" height="${long}" fill="${color}"/>`;
  }).join('');
};
const h = (...list) => bands(list.map((c) => [c].flat()), false);
const v = (...list) => bands(list.map((c) => [c].flat()), true);
const dot = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const box = (x, y, w, t, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${t}" fill="${fill}"/>`;
const star = (x, y, r, fill = '#fff') => `<polygon fill="${fill}" points="${Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + i * Math.PI / 5;
  const d = i % 2 ? r * .4 : r;
  return `${(x + Math.cos(a) * d).toFixed(2)},${(y + Math.sin(a) * d).toFixed(2)}`;
}).join(' ')}"/>`;
const sun = (x, y, r) => Array.from({ length: 8 }, (_, i) => `<path d="M${x} ${y - r * 1.9}l${r * .35} ${r}h${-r * .7}z" fill="#f6b40e" transform="rotate(${i * 45} ${x} ${y})"/>`).join('') + dot(x, y, r, '#f6b40e', 'stroke="#85340a" stroke-width=".8"');
const shield = (x, y, color, inner) => `<path d="M${x - 5} ${y - 6}h10v7q0 5-5 7q-5-2-5-7z" fill="${color}"/>${dot(x, y, 2.6, inner)}`;
const laurel = (x, y, r, color) => `<path d="M${x - r} ${y - r * .5}a${r} ${r} 0 1 0 ${2 * r} 0" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`;

const FLAGS = {
  MX: v('#006847', '#fff', '#ce1126') + laurel(30, 31, 6, '#3f7d3a') + `<path d="M26 32q-1-8 5-9q5 0 4 4l-2 1q2 5-2 7z" fill="#8a5a2b"/>`,
  CO: h(['#fcd116', 2], '#003893', '#ce1126'),
  VE: h('#ffcc00', '#00247d', '#cf142b') + [-60, -43, -26, -9, 9, 26, 43, 60].map((a) => star(30 + 15 * Math.sin(a * Math.PI / 180), 41 - 15 * Math.cos(a * Math.PI / 180), 2.6)).join(''),
  EC: h(['#ffdd00', 2], '#034ea2', '#ed1c24') + `<ellipse cx="30" cy="31" rx="7" ry="9" fill="#7cc4ea" stroke="#8a5a2b" stroke-width="2"/><path d="M24 35l6-9l6 9z" fill="#fff"/><path d="M19 22q11-9 22 0q-11-3-22 0z" fill="#4a3423"/>`,
  PE: v('#d91023', '#fff', '#d91023'),
  BO: h('#d52b1e', '#f9e300', '#007934') + laurel(30, 30, 6, '#007934') + dot(30, 29, 4, '#5aa9d6') + star(30, 29, 2.2, '#d52b1e'),
  CL: h('#fff', '#d52b1e') + box(0, 0, 30, 30, '#0039a6') + star(16, 16, 9),
  AR: h('#74acdf', '#fff', '#74acdf') + sun(30, 30, 4.6),
  UY: h(...Array.from({ length: 9 }, (_, i) => (i % 2 ? '#0038a8' : '#fff'))) + box(0, 0, 33.3, 33.3, '#fff') + sun(17, 17, 6),
  PY: h('#d52b1e', '#fff', '#0038a8') + dot(30, 30, 7, '#fff', 'stroke="#2f7d32" stroke-width="1.8"') + star(30, 30, 4, '#f5c518'),
  CR: h('#002b7f', '#fff', ['#ce1126', 2], '#fff', '#002b7f'),
  PA: box(0, 0, 60, 60, '#fff') + box(30, 0, 30, 30, '#d21034') + box(0, 30, 30, 30, '#005293') + star(17, 17, 8, '#005293') + star(43, 44, 8, '#d21034'),
  GT: v('#4997d0', '#fff', '#4997d0') + laurel(30, 31, 6.5, '#4a8b3b') + `<path d="M27 24h6v8h-6z" fill="#f3e3b3" stroke="#8a5a2b"/><path d="M29 20q5 2 1 8" fill="none" stroke="#1f9d55" stroke-width="2"/>`,
  HN: h('#00bce4', '#fff', '#00bce4') + star(30, 30, 3.6, '#00bce4') + [[18, 25], [42, 25], [18, 35], [42, 35]].map(([x, y]) => star(x, y, 3.6, '#00bce4')).join(''),
  SV: h('#0f47af', '#fff', '#0f47af') + laurel(30, 31, 7, '#2f8f3e') + `<path d="M25 33l5-8l5 8z" fill="#f5c518"/>`,
  NI: h('#3f8fdc', '#fff', '#3f8fdc') + dot(30, 30, 7, '#fff', 'stroke="#c8a34a" stroke-width="1.4"') + `<path d="M25 33l5-8l5 8z" fill="#7cc4ea" stroke="#3a8f4a"/>`,
  DO: box(0, 0, 60, 60, '#fff') + box(0, 0, 25, 25, '#002d62') + box(35, 0, 25, 25, '#ce1126') + box(0, 35, 25, 25, '#ce1126') + box(35, 35, 25, 25, '#002d62') + shield(30, 30, '#2f7d32', '#ce1126'),
  CU: h('#002a8f', '#fff', '#002a8f', '#fff', '#002a8f') + '<path d="M0 0L40 30L0 60z" fill="#cf142b"/>' + star(16, 30, 8.5),
  PR: h('#ed0000', '#fff', '#ed0000', '#fff', '#ed0000') + '<path d="M0 0L40 30L0 60z" fill="#0050f0"/>' + star(16, 30, 8.5),
  GQ: h('#3e9a00', '#fff', '#e32118') + '<path d="M0 0L15 30L0 60z" fill="#0073ce"/>' + shield(32, 30, '#dfe3e6', '#3e9a00') + box(31.2, 31, 1.6, 4, '#8a5a2b'),
  ES: h('#aa151b', ['#f1bf00', 2], '#aa151b') + shield(22, 31, '#aa151b', '#f1bf00') + box(14, 25, 2, 13, '#c9c9c9') + box(28, 25, 2, 13, '#c9c9c9'),
  BR: box(0, 0, 60, 60, '#009b3a') + '<path d="M30 7L55 30L30 53L5 30z" fill="#fedf00"/>' + dot(30, 30, 11, '#002776') + '<path d="M19.5 27q11-3 21 6" fill="none" stroke="#fff" stroke-width="2.4"/>',
};

const out = new URL('../client/public/paises/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
for (const [code, art] of Object.entries(FLAGS)) writeFileSync(`${out}${code}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60" width="240" height="240">${art}</svg>\n`);
console.log(`${Object.keys(FLAGS).length} banderas`);
