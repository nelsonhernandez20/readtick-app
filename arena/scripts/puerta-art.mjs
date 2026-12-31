// Genera los dibujos de Puerta IA (client/public/puerta/*.svg).
// Son archivos y no SVG dentro del juego: la copia para TikTok Studio manda el DOM varias veces por segundo.
// Uso: node scripts/puerta-art.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = new URL('../client/public/puerta/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const save = (name, box, body) => writeFileSync(new URL(`${name}.svg`, OUT),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body.replace(/\n\s*/g, '')}</svg>\n`);

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const INK = '#150a2a';

/* ---------- Club ---------- */
function bricks() {
  let out = '';
  for (let row = 0; row < 19; row++) {
    for (let x = row % 2 ? -90 : 0; x < 1000; x += 180) {
      const roll = rnd();
      const y = row * 76;
      const fill = roll > .9 ? '#3f9fb0' : roll > .72 ? '#1b5f7c' : roll < .14 ? '#124560' : '';
      if (fill) out += `<rect x="${x + 6}" y="${y + 6}" width="${roll > .9 ? 92 : 166}" height="${roll > .9 ? 42 : 62}" rx="5" fill="${fill}"/>`;
      out += `<path d="M${x + 10} ${y + 70}h${110 + roll * 50}M${x + 174} ${y + 16}v${26 + roll * 24}" stroke="#0d3650" stroke-width="7" stroke-linecap="round" fill="none"/>`;
    }
  }
  return out;
}
function tiles() {
  let out = '';
  const rows = [1412, 1450, 1500, 1564, 1644, 1740];
  rows.forEach((y, i) => {
    out += `<path d="M0 ${y}H1000" stroke="#2b1458" stroke-width="6"/>`;
    const next = rows[i + 1] ?? 1790;
    for (let k = -8; k < 9; k++) {
      const at = (yy) => 500 + (k + (i % 2) / 2) * (120 + (yy - 1412) * .34);
      out += `<path d="M${at(y).toFixed()} ${y}L${at(next).toFixed()} ${next}" stroke="#2b1458" stroke-width="5"/>`;
    }
  });
  return out;
}
save('club', '0 0 1000 1778', `
  <defs>
    <radialGradient id="cyan" cx="0" cy=".62" r=".6"><stop stop-color="#22d3ee" stop-opacity=".75"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></radialGradient>
    <radialGradient id="violet" cx=".82" cy=".5" r=".42"><stop stop-color="#7c6cf5" stop-opacity=".75"/><stop offset="1" stop-color="#7c3aed" stop-opacity="0"/></radialGradient>
    <linearGradient id="top" x2="0" y2="1"><stop stop-color="#071c33" stop-opacity=".72"/><stop offset=".25" stop-color="#071c33" stop-opacity="0"/></linearGradient>
    <linearGradient id="floor" x2="0" y2="1"><stop stop-color="#6d35b8"/><stop offset="1" stop-color="#35186e"/></linearGradient>
    <pattern id="dots" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="6" cy="6" r="3.1" fill="#fff"/></pattern>
    <mask id="m1"><rect width="1000" height="1412" fill="url(#mg)"/></mask>
    <linearGradient id="mg"><stop stop-color="#fff" stop-opacity=".6"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient>
  </defs>
  <rect width="1000" height="1412" fill="#1a6783"/>
  ${bricks()}
  <rect width="1000" height="1412" fill="url(#cyan)"/>
  <rect width="1000" height="1412" fill="url(#violet)"/>
  <g mask="url(#m1)"><rect y="560" width="1000" height="852" fill="url(#dots)" opacity=".38"/></g>
  <rect width="1000" height="1412" fill="url(#top)"/>
  <rect y="1385" width="1000" height="30" fill="#1b0f3d"/>
  <rect y="1412" width="1000" height="366" fill="url(#floor)"/>
  ${tiles()}`);

const dancer = (x, y, shirt, legs, skin, delay, flip = 1) => `
  <g transform="translate(${x} ${y}) scale(${flip} 1)"><g class="d" style="animation-delay:${delay}s" stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
    <path d="M-20 90Q-46 150 -34 220M20 90Q44 150 30 220" stroke-width="40" fill="none"/>
    <path d="M-20 90Q-46 150 -34 220M20 90Q44 150 30 220" stroke="${legs}" stroke-width="27" fill="none"/>
    <path d="M-32 0Q-74 -30 -56 -92" stroke-width="32" fill="none"/><path d="M-32 0Q-74 -30 -56 -92" stroke="${skin}" stroke-width="19" fill="none"/>
    <g class="a" style="animation-delay:${delay}s"><path d="M32 0Q70 -40 50 -112" stroke-width="32" fill="none"/><path d="M32 0Q70 -40 50 -112" stroke="${skin}" stroke-width="19" fill="none"/></g>
    <path d="M-42 -14Q0 -28 42 -14L36 98Q0 108 -36 98Z" fill="${shirt}"/>
    <circle cy="-50" r="36" fill="#17131f"/><path d="M-22 -62Q-8 -80 10 -76" stroke="#5b5670" stroke-width="7" fill="none"/>
  </g></g>`;
const bulbs = Array.from({ length: 9 }, (_, i) =>
  `<circle class="l" style="animation-delay:${(i % 3) * .3}s" cx="${200 + i * 48}" cy="867" r="10" fill="#fffbe0"/>`).join('');
save('gate', '0 0 1000 1778', `
  <style>
    .d{animation:d .56s ease-in-out infinite alternate}.a{animation:a .56s ease-in-out infinite alternate;transform-origin:32px 0}
    .l{animation:l .9s steps(1) infinite}.b{animation:b 2.4s ease-in-out infinite alternate;transform-origin:350px 960px}
    @keyframes d{from{transform:translateY(8px) rotate(-4deg)}to{transform:translateY(-12px) rotate(4deg)}}
    @keyframes a{to{transform:rotate(-24deg)}}@keyframes l{66%{fill:#a16207}}@keyframes b{from{transform:rotate(-9deg)}to{transform:rotate(11deg)}}
  </style>
  <defs><clipPath id="in"><rect x="196" y="985" width="350" height="470"/></clipPath>
    <linearGradient id="room" x2="0" y2="1"><stop stop-color="#4c1d95"/><stop offset="1" stop-color="#7e22ce"/></linearGradient>
    <linearGradient id="rug" x2="0" y2="1"><stop stop-color="#b3173c"/><stop offset="1" stop-color="#f43f5e"/></linearGradient></defs>
  <g stroke="${INK}" stroke-width="8" stroke-linejoin="round">
    <path d="M548 890H606V1480H548Z" fill="#eab308"/><path d="M590 890H606V1480H590Z" fill="#22d3ee" stroke="none"/>
    <path d="M186 890H560V1000H186Z" fill="#6d28d9"/>
    <rect x="164" y="838" width="456" height="58" rx="8" fill="#facc15"/>
  </g>
  <path d="M172 846H612" stroke="#fef08a" stroke-width="7"/>${bulbs}
  <g clip-path="url(#in)">
    <rect x="196" y="985" width="350" height="470" fill="url(#room)"/>
    <g class="b" opacity=".85"><path d="M260 960L170 1460H280Z" fill="#22d3ee" opacity=".6"/><path d="M370 960L330 1460H450Z" fill="#f472b6" opacity=".55"/><path d="M470 960L500 1460H620Z" fill="#facc15" opacity=".5"/></g>
    <path d="M196 1385H546V1455H196Z" fill="#22d3ee"/><path d="M196 1400l90 -15 60 40 90 -30 110 26v34H196Z" fill="#ec4899"/><path d="M230 1430l80 -20 90 30z" fill="#facc15"/>
    ${dancer(250, 1190, '#38bdf8', '#be185d', '#8a4b2a', .1)}${dancer(420, 1165, '#db2777', '#1d4ed8', '#6b3a22', .35, -1)}
    ${dancer(490, 1215, '#ff5a1f', '#2563eb', '#b5713f', .2)}${dancer(345, 1215, '#22c55e', '#ec4899', '#a4633a', 0, -1)}
  </g>
  <path d="M206 1455H536L592 1720H100Z" fill="url(#rug)" stroke="${INK}" stroke-width="8"/>
  <path d="M206 1455H228L136 1720H100ZM514 1455H536L592 1720H560Z" fill="#facc15"/>
  <g stroke="${INK}" stroke-width="8" stroke-linejoin="round">
    <rect x="160" y="1000" width="42" height="466" fill="#eef2ff"/><rect x="532" y="1000" width="42" height="466" fill="#eef2ff"/>
    <rect x="142" y="908" width="450" height="92" rx="12" fill="#eef2ff"/><rect x="180" y="924" width="374" height="60" rx="6" fill="#140c26"/>
  </g>
  <path d="M190 1006V1460M562 1006V1460" stroke="#a5b4fc" stroke-width="9"/>
  <path d="M176 1040V1440M548 1040V1440" stroke="${INK}" stroke-width="12" stroke-dasharray="46 34"/>
  <path d="M204 1006V1452M530 1006V1452" stroke="#22d3ee" stroke-width="6"/>`);
const post = (x) => `<path d="M${x - 11} 1375h22v235h-22z" fill="#facc15"/><path d="M${x - 38} 1604h76l8 22h-92z" fill="#eab308"/><circle cx="${x}" cy="1360" r="20" fill="#fde047"/>`;
save('rope', '0 0 1000 1778', `
  <g stroke="${INK}" stroke-linejoin="round" stroke-linecap="round" fill="none">
    <path d="M190 1385Q350 1520 545 1385" stroke-width="42"/><path d="M190 1385Q350 1520 545 1385" stroke="#e11d62" stroke-width="28"/>
    <path d="M200 1384Q350 1504 535 1384" stroke="#fb7185" stroke-width="6"/>
    <g stroke-width="8">${post(180)}${post(556)}</g></g>`);

/* ---------- Circo ---------- */
const stripes = Array.from({ length: 11 }, (_, i) => {
  const a = 250 + i * 74, b = a + 74, t = (x) => 690 + (x - 690) * .06;
  const mid = (x) => 690 + (x - 690) * .93;
  return `<path d="M${t(a)} 640L${mid(a)} 1000L${a} 1500H${b}L${mid(b)} 1000L${t(b)} 640Z" fill="${i % 2 ? '#fff' : '#e5322d'}"/>`;
}).join('');
const bunting = Array.from({ length: 12 }, (_, i) =>
  `<path d="M${262 + i * 72} 1000h72v22a36 36 0 0 1 -72 0z" fill="${['#facc15', '#3b82f6', '#fff'][i % 3]}"/>`).join('');
const cloud = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 40a30 30 0 0 1 20 -54a44 44 0 0 1 82 -8a34 34 0 0 1 38 62z" fill="#fff" stroke="#111" stroke-width="5"/>`;
const grass = Array.from({ length: 26 }, () => {
  const x = rnd() * 980, y = 1600 + rnd() * 160;
  return `<path d="M${x.toFixed()} ${y.toFixed()}l-6 -20m10 20v-26m5 26l9 -18" stroke="#2f7d32" stroke-width="4" stroke-linecap="round"/>`;
}).join('');
save('circo', '0 0 1000 1778', `
  <defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#5bb6ee"/><stop offset="1" stop-color="#d9f1ff"/></linearGradient>
  <linearGradient id="g" x2="0" y2="1"><stop stop-color="#8fd16a"/><stop offset="1" stop-color="#4fa53d"/></linearGradient></defs>
  <rect width="1000" height="1500" fill="url(#s)"/>${cloud(30, 700, 1.1)}${cloud(860, 610, 1)}
  <path d="M0 1400Q120 1350 260 1400V1520H0Z" fill="#6bb653" stroke="#111" stroke-width="6"/>
  <g stroke="#111" stroke-width="6" stroke-linejoin="round">${stripes}
    <path d="M690 640V560" /><path d="M690 562l84 26 -84 28z" fill="#7c3aed"/>
    ${bunting}
    <path d="M600 1500V1230Q690 1090 780 1230V1500Z" fill="#3b1a63"/>
    <path d="M600 1500V1230Q640 1160 690 1135Q640 1300 612 1500ZM780 1500V1230Q740 1160 690 1135Q740 1300 768 1500Z" fill="#7c3aed"/>
  </g>
  <rect y="1490" width="1000" height="288" fill="url(#g)"/>
  <path d="M0 1500Q500 1470 1000 1500V1590Q500 1620 0 1590Z" fill="#e9cf9a" stroke="#111" stroke-width="6"/>${grass}`);

/* ---------- Personajes: el mismo cuerpo con otra ropa ---------- */
const limb = (d, fill, ink, w = 88) => `<path d="${d}" stroke="${ink}" stroke-width="${w + 18}" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="${fill}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const shade = (d, color) => `<path d="${d}" stroke="${color}" stroke-width="16" fill="none" stroke-linecap="round" opacity=".55"/>`;
const fist = (x, y, c) => `<g transform="translate(${x} ${y})"><path d="M-36 -26Q-44 34 -12 42H20Q44 30 36 -22Q0 -44 -36 -26Z" fill="${c.hand}" stroke="${c.ink}" stroke-width="9"/><path d="M-14 40V12M6 42V14M24 36V12" stroke="${c.ink}" stroke-width="6" stroke-linecap="round"/></g>`;
const cuff = (x, y, r, c) => `<rect x="-50" y="-13" width="100" height="26" rx="9" transform="translate(${x} ${y}) rotate(${r})" fill="${c.cuff}" stroke="${c.ink}" stroke-width="8"/>`;

const ARMS = {
  down: (c) => limb('M400 246Q478 330 424 440', c.sleeve, c.ink) + shade('M432 290Q466 350 434 420', c.shade) + cuff(414, 466, 18, c) + fist(404, 508, c),
  idle: (c) => limb('M398 250Q470 350 392 384L250 366', c.sleeve, c.ink) + limb('M84 250Q10 350 88 388L262 352', c.sleeve, c.ink)
    + shade('M70 372Q90 410 236 384', c.shade) + cuff(300, 342, 78, c)
    + `<path d="M318 306Q372 296 388 322Q398 350 380 368Q346 382 318 370Z" fill="${c.hand}" stroke="${c.ink}" stroke-width="9"/><path d="M386 326H350M386 346H348" stroke="${c.ink}" stroke-width="6" stroke-linecap="round"/>`,
  think: (c) => limb('M400 250Q470 390 380 404L190 414', c.sleeve, c.ink) + shade('M404 420Q340 440 214 438', c.shade) + cuff(146, 416, 88, c)
    + `<path d="M130 384Q84 372 66 396Q56 430 84 446Q112 452 132 442Z" fill="${c.hand}" stroke="${c.ink}" stroke-width="9"/>`
    + limb('M84 250Q12 350 84 372L160 300', c.sleeve, c.ink) + shade('M40 340Q60 396 110 372', c.shade) + cuff(184, 274, 45, c)
    + `<path d="M184 256Q172 214 196 196L272 176Q292 178 284 196L244 212Q268 222 256 244Q240 280 210 280Z" fill="${c.hand}" stroke="${c.ink}" stroke-width="9" stroke-linejoin="round"/>`,
  point: (c) => ARMS.down(c) + limb('M90 254Q-10 372 -108 300', c.sleeve, c.ink) + shade('M70 316Q-10 384 -92 334', c.shade) + cuff(-142, 276, -52, c)
    + `<g stroke="${c.ink}" stroke-width="9" stroke-linejoin="round"><path d="M-148 238Q-186 214 -212 232L-290 226Q-314 240 -290 258L-222 268Q-216 306 -176 306Q-150 300 -146 274Z" fill="${c.hand}"/><path d="M-222 268L-190 262M-216 288L-188 280" stroke-width="6" stroke-linecap="round"/></g>`,
  thumb: (c) => ARMS.down(c) + limb('M90 254Q-10 330 0 384L-34 300', c.sleeve, c.ink) + shade('M50 330Q-10 400 0 410', c.shade) + cuff(-46, 262, -18, c)
    + `<g stroke="${c.ink}" stroke-width="9" stroke-linejoin="round"><path d="M-86 240Q-104 190 -84 176L-76 122Q-58 102 -44 124L-46 170H-14Q10 206 -8 240Z" fill="${c.hand}"/><path d="M-12 192H-42M-6 212H-40" stroke-width="6" stroke-linecap="round"/></g>`,
};

const legs = (c) => `<g stroke="${c.ink}" stroke-width="9" stroke-linejoin="round">
  <path d="M116 470H246L226 704H142Z" fill="${c.pants}"/><path d="M234 470H364L340 704H254Z" fill="${c.pants}"/>${c.legDetail}
  <path d="M106 738Q104 694 160 690H228L232 738Z" fill="${c.shoe}"/><path d="M250 738L254 690H322Q376 694 374 738Z" fill="${c.shoe}"/></g>`;

const guard = {
  ink: INK, sleeve: '#e0213f', shade: '#8d1030', cuff: '#3b1f63', hand: '#b36b3c', pants: '#c41a3b', shoe: '#33235c', rim: '#22d3ee',
  legDetail: '<path d="M180 500L172 690M300 500L306 690" stroke="#8d1030" stroke-width="7"/>',
  torso: `<path d="M168 182Q82 186 58 244Q66 372 108 516H372Q414 372 422 244Q398 186 312 182Z" fill="#e0213f" stroke="${INK}" stroke-width="9"/>
    <path d="M62 250Q70 376 112 512H190Q110 400 104 262Z" fill="#8d1030" opacity=".5"/><path d="M62 250Q70 376 112 512H240Q130 400 124 240Z" fill="url(#ht)"/>
    <g stroke="${INK}" stroke-width="8" stroke-linejoin="round"><path d="M178 176H302L240 392Z" fill="#2b1a4a"/>
    <path d="M222 200H258L250 222L268 318L240 350L212 318L230 222Z" fill="#facc15"/><path d="M226 262L254 246M220 296L260 274M222 326L262 304" stroke="#f97316"/>
    <path d="M182 174L148 226L178 250L156 270L240 412L240 384L196 224Z" fill="#a8142f"/><path d="M298 174L332 226L302 250L324 270L240 412L240 384L284 224Z" fill="#a8142f"/></g>
    <path d="M240 412V512" stroke="${INK}" stroke-width="6"/><circle cx="256" cy="436" r="8" fill="#facc15"/><circle cx="256" cy="474" r="8" fill="#facc15"/>
    <path d="M100 272h44M98 288h44" stroke="#facc15" stroke-width="7"/><path d="M340 292l12 -26 12 18 12 -18 12 26z" fill="#22d3ee"/>`,
  sil: '<path d="M168 182Q82 186 58 244Q66 372 108 516L142 704H226L240 540L254 704H340L372 516Q414 372 422 244Q398 186 312 182Z"/><path d="M148 70Q144 6 168 6Q250 -14 330 12Q348 40 330 92L334 190Q300 224 240 222Q172 220 160 180Z"/>',
  head(mood) {
    const low = mood === 'look';
    const y = low ? 24 : 0;
    const mouth = {
      calm: '<path d="M212 184Q236 176 258 184" fill="none"/>', look: '<path d="M214 186H252" fill="none"/>',
      talk: '<g class="t"><path d="M204 170Q236 160 266 170Q264 208 236 208Q208 208 204 170Z" fill="#7f1230"/><path d="M214 172Q236 166 256 172V180H214Z" fill="#fff" stroke="none"/><path d="M222 200Q236 188 250 200Q236 210 222 200Z" fill="#fb7185" stroke="none"/></g>',
      angry: '<path d="M200 168H268V200H200Z" fill="#fff"/><path d="M217 168V200M234 168V200M251 168V200M200 184H268" stroke-width="4"/>',
      happy: '<path d="M198 166Q236 178 272 166Q266 208 236 208Q206 208 198 166Z" fill="#fff"/><path d="M202 184Q236 192 268 184" stroke-width="4" fill="none"/>',
    }[mood];
    return `<g stroke="${INK}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">
      <path d="M160 66H322V170Q300 214 240 214Q178 214 160 176Z" fill="#b36b3c"/><path d="M318 104Q348 96 346 124Q342 148 318 146Z" fill="#b36b3c"/>
      <path d="M158 138Q180 148 200 142Q236 128 270 142Q292 146 300 104L324 98L326 122L316 132L328 144L316 156L326 168Q312 222 240 222Q172 220 158 184Z" fill="#2b1a4a"/>
      ${low ? '<path d="M176 100Q196 78 218 100Q214 122 196 122Q178 120 176 100ZM240 100Q262 78 284 100Q280 122 262 122Q242 120 240 100Z" fill="#fff"/><circle cx="188" cy="106" r="6" fill="#150a2a"/><circle cx="250" cy="106" r="6" fill="#150a2a"/><path d="M172 84L216 78M240 74L286 82" stroke-width="9"/>' : ''}
      ${mood === 'angry' ? '<path d="M168 84L222 100M302 84L246 100" stroke-width="12"/>' : ''}
      <path d="M222 ${108 + y / 3}Q206 ${142 + y / 3} 230 ${146 + y / 3}Q250 144 246 ${112 + y / 3}" fill="#c57c48"/>
      <g transform="translate(0 ${y})"><path d="M166 98H226L218 126Q196 134 176 124ZM240 98H302L294 124Q272 134 250 126Z" fill="#ff7a2f"/><path d="M174 104L196 104L180 118ZM250 104L274 104L256 118Z" fill="#ffd08a" stroke="none"/><path d="M160 97H322" stroke-width="9"/></g>
      ${mouth}
      <path d="M150 74Q136 22 164 10Q246 -14 326 12Q348 28 332 78Z" fill="#33235c"/><path d="M172 26Q240 8 306 24" stroke="#5b46a0" stroke-width="7" fill="none"/>
      <path d="M144 70Q240 54 336 72L334 94Q240 78 146 96Z" fill="#241542"/></g>`;
  },
};

const dots = [[176, 330], [236, 306], [300, 336], [204, 392], [270, 400], [330, 396], [160, 446], [232, 462], [306, 470]];
const clown = {
  ink: '#111', sleeve: '#fff', shade: '#c9d3e6', cuff: '#e5322d', hand: '#fff', pants: '#fff', shoe: '#facc15', rim: '#fff',
  legDetail: '<path d="M138 474L160 700H180L172 474ZM206 474L206 700H222L240 474ZM258 474L270 700H286L290 474ZM322 474L312 700H334L352 474Z" fill="#e5322d" stroke="none"/><path d="M116 470H246L226 704H142ZM234 470H364L340 704H254Z" fill="none"/>',
  torso: `<path d="M168 182Q82 186 58 244Q66 372 118 516H362Q414 372 422 244Q398 186 312 182Z" fill="#fff" stroke="#111" stroke-width="9"/>
    <path d="M138 184L156 288Q96 300 92 350Q104 440 120 514H360Q378 440 388 350Q384 300 324 288L342 184H300L292 276H188L180 184Z" fill="#38a5ea" stroke="#111" stroke-width="8" stroke-linejoin="round"/>
    ${dots.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="13" fill="${i % 2 ? '#fff' : '#facc15'}"/>`).join('')}
    <path d="M240 330V470M176 420Q240 440 304 420" stroke="#1c6fa8" stroke-width="6" fill="none"/>
    <rect x="114" y="488" width="252" height="34" fill="#4c2a86" stroke="#111" stroke-width="8"/><rect x="214" y="482" width="52" height="46" rx="6" fill="#facc15" stroke="#111" stroke-width="8"/>
    <path d="M240 232L176 204V262ZM240 232L304 204V262Z" fill="#e5322d" stroke="#111" stroke-width="8" stroke-linejoin="round"/><circle cx="240" cy="233" r="14" fill="#facc15" stroke="#111" stroke-width="7"/>`,
  sil: '',
  head(mood) {
    const mouth = {
      calm: '<path d="M206 176Q240 194 274 176" fill="none"/>', look: '<path d="M218 180H262" fill="none"/>',
      talk: '<g class="t"><path d="M204 166Q240 156 276 166Q274 208 240 208Q206 208 204 166Z" fill="#7f1230"/><path d="M222 200Q240 186 258 200Q240 212 222 200Z" fill="#fb7185" stroke="none"/></g>',
      angry: '<path d="M206 190Q240 164 274 190" fill="none" stroke-width="10"/>',
      happy: '<path d="M202 166H278Q270 208 240 208Q210 208 202 166Z" fill="#7f1230"/><path d="M212 168H268V178H212Z" fill="#fff" stroke="none"/>',
    }[mood];
    const brow = mood === 'angry' ? 'M182 82L222 100M298 82L258 100' : mood === 'look' ? 'M180 84L220 80M260 70L300 82' : 'M184 82Q202 70 220 82M260 82Q278 70 296 82';
    const px = mood === 'look' ? -7 : 0;
    return `<g stroke="#111" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">
      <path d="M172 60Q120 34 112 84Q80 104 104 132Q104 168 142 160Q166 168 176 144ZM308 60Q360 34 368 84Q400 104 376 132Q376 168 338 160Q314 168 304 144Z" fill="#f97316"/>
      <path d="M240 40Q328 40 326 130Q322 222 240 222Q158 222 154 130Q152 40 240 40Z" fill="#fff"/>
      <path d="M190 168Q240 144 290 168Q300 210 240 216Q180 210 190 168Z" fill="#ef4444" stroke-width="6"/>
      <path d="M202 86L212 108L202 134L192 108ZM278 86L288 108L278 134L268 108Z" fill="#60b8f5" stroke="none"/>
      <circle cx="${202 + px}" cy="110" r="8" fill="#111"/><circle cx="${278 + px}" cy="110" r="8" fill="#111"/><path d="${brow}" fill="none"/>
      ${mouth}<circle cx="240" cy="140" r="21" fill="#ef4444"/><path d="M232 132Q238 126 244 128" stroke="#fff" stroke-width="6" fill="none"/>
      <path d="M194 52L246 -44L290 52Q240 34 194 52Z" fill="#7c3aed"/><circle cx="238" cy="20" r="8" fill="#facc15" stroke="none"/><circle cx="262" cy="34" r="7" fill="#fff" stroke="none"/><circle cx="246" cy="-44" r="15" fill="#facc15"/></g>`;
  },
};

const RIM_ARM = { idle: 'M398 250Q470 350 392 384', think: 'M400 250Q470 390 380 404' };
const POSES = { idle: ['idle', 'calm'], look: ['down', 'look'], think: ['think', 'look'], talk: ['point', 'talk'], angry: ['point', 'angry'], happy: ['thumb', 'happy'] };
for (const [name, c] of Object.entries({ guardia: guard, payaso: clown })) {
  for (const [pose, [arms, mood]] of Object.entries(POSES)) {
    // En "look" solo se ve un brazo de frente: el otro cae al costado
    const left = pose === 'look' ? limb('M84 246Q4 330 58 440', c.sleeve, c.ink) + shade('M46 300Q18 350 50 420', c.shade) + cuff(68, 466, -18, c) + fist(78, 508, c) : '';
    save(`${name}-${pose}`, '-340 -70 860 820', `
      <style>.t{transform-origin:238px 172px;animation:t .24s ease-in-out infinite alternate}@keyframes t{from{transform:scaleY(.25)}to{transform:scaleY(1.05)}}</style>
      <defs><pattern id="ht" width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="6" cy="6" r="3.6" fill="#6d0c28"/></pattern></defs>
      <ellipse cx="244" cy="736" rx="200" ry="14" fill="#000" opacity=".32"/>
      ${c.sil && `<g transform="translate(9 -3)" fill="${c.rim}" stroke="${c.rim}" stroke-width="10">${c.sil}<path d="${RIM_ARM[arms] || 'M400 246Q478 330 424 440'}" stroke-width="104" fill="none" stroke-linecap="round"/></g>`}
      ${legs(c)}${left}${c.torso}${arms === 'think' ? '' : c.head(mood)}${arms === 'think' ? c.head(mood) : ''}${ARMS[arms](c)}`);
  }
}
