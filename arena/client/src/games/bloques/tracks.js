// Pistas de la carrera: recorrido, zonas y colores. Sin dibujo: también lo usan las reglas.
export const LENGTH = 400; // metros de salida a meta
export const HALF = 5.6; // media anchura de la pista

export const TRACKS = [
  {
    name: 'Montaña nevada',
    sky: ['#7fa6e8', '#d9c9ef'], light: ['#fff3dc', 2.6, '#c9d8ff', '#7c6a58', 1.7],
    bends: [[30, 2, 0], [6, 3, 1]], hills: [[2.4, 1.5, 0], [1.2, 4, 1]],
    zones: [
      { name: 'Bosque', map: '#3fae4a', the: 'al bosque', road: '#96683f', patch: '#ece7dc', ground: '#4c9a4a', arch: ['#8fa9bd', '#eef4fa'], props: 'forest' },
      { name: 'Nieve', map: '#e8eef7', the: 'a la nieve', road: '#c3cbd6', patch: '#8fb7d6', ground: '#eef3f8', arch: ['#8fa9bd', '#eef4fa'], props: 'snow' },
      { name: 'Glaciar', map: '#38bdf8', the: 'al glaciar', road: '#7fc3da', patch: '#dff3fa', ground: '#a9d9ea', arch: ['#6fa3c4', '#e4f5fc'], props: 'ice' },
      { name: 'Aldea nevada', map: '#e2453f', the: 'a la aldea nevada', road: '#a9a7ad', patch: '#d8453f', ground: '#f1f4f8', arch: ['#7d97ae', '#f4f8fc'], props: 'village' },
    ],
  },
  {
    name: 'Mundo dulce',
    sky: ['#86a8f0', '#f6c6e3'], light: ['#fff1dc', 2.6, '#ffd9f0', '#9a6a5a', 1.8],
    bends: [[24, 2.5, .4], [10, 1, 2]], hills: [[2, 2, 0], [1, 5, 2]],
    zones: [
      { name: 'Galletas', map: '#d98b3f', the: 'a las galletas', road: '#d49a55', patch: '#8a5a33', ground: '#e9bb7a', arch: ['#b52a6b', '#e9e2ec'], props: 'cookie' },
      { name: 'Chicle', map: '#ff5fb8', the: 'al chicle', road: '#ef86c4', patch: '#fbeef6', ground: '#f7a9d6', arch: ['#b52a6b', '#f6eef5'], props: 'gum' },
      { name: 'Chocolate', map: '#7a4526', the: 'al chocolate', road: '#6b3f28', patch: '#f3b5d6', ground: '#8a5638', arch: ['#b52a6b', '#e9e2ec'], props: 'choco' },
      { name: 'Helado', map: '#5fd6bb', the: 'al helado', road: '#bfe8dd', patch: '#fff6d9', ground: '#fbd9e6', arch: ['#3fb8a0', '#fff3f8'], props: 'icecream' },
    ],
  },
  {
    name: 'Ciudad neón', night: true,
    sky: ['#1a1446', '#4b2a86'], light: ['#e6deff', 2.6, '#b3adff', '#5a4488', 2.7],
    bends: [[28, 1.5, 0], [9, 3, .5]], hills: [[1.6, 2, 0], [.8, 5, 1]],
    zones: [
      { name: 'Puerto', map: '#22d3ee', the: 'al puerto', road: '#3c4a78', patch: '#22d3ee', ground: '#23305c', arch: ['#0ea5e9', '#e0f7ff'], props: 'port' },
      { name: 'Mercado', map: '#facc15', the: 'al mercado', road: '#57407f', patch: '#facc15', ground: '#33245c', arch: ['#f59e0b', '#fff4d6'], props: 'market' },
      { name: 'Azoteas', map: '#a3e635', the: 'a las azoteas', road: '#40405c', patch: '#a3e635', ground: '#26263f', arch: ['#65a30d', '#f0ffd9'], props: 'roofs' },
      { name: 'Avenida neón', map: '#e23fd0', the: 'a la avenida neón', road: '#3b3352', patch: '#e23fd0', ground: '#241c3c', arch: ['#c026d3', '#ffe4fd'], props: 'neon' },
    ],
  },
];

const DEPTH = 300; // cuánto avanza la pista en línea recta
const STEPS = 1200;

/** Recorrido de una pista: `at(s, x)` da la posición a `s` metros de la salida y `x` metros del centro. */
export function createPath(track) {
  const wave = (list, t) => list.reduce((sum, [size, turns, shift]) => sum + size * Math.sin(Math.PI * 2 * turns * t + shift), 0);
  // Recto en la salida y en la meta: ahí van la parrilla, las gradas y el podio
  const ease = (t) => { const k = Math.min(1, Math.max(0, Math.min(t, 1 - t) / .2)); return k * k * (3 - 2 * k); };
  const height = (z) => { const t = z / DEPTH; return wave(track.hills, t) * ease(t); };
  const raw = [];
  let total = 0;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    const point = [wave(track.bends, t) * ease(t), t * DEPTH];
    if (i) total += Math.hypot(point[0] - raw[i - 1][0], point[1] - raw[i - 1][1]);
    raw.push([...point, total]);
  }
  const scale = LENGTH / total; // todas las pistas miden lo mismo
  const points = raw.map(([x, z, s]) => [x * scale, z * scale, s * scale]);
  const ground = (z) => height(z / scale);

  function at(s, x = 0) {
    // Antes de la salida y después de la meta sigue recto
    if (s <= 0) return { x: points[0][0] - x, y: 0, z: points[0][1] + s, dx: 0, dz: 1 };
    const last = points[STEPS];
    if (s >= LENGTH) return { x: last[0] - x, y: 0, z: last[1] + s - LENGTH, dx: 0, dz: 1 };
    let low = 0;
    let high = STEPS;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (points[mid][2] <= s) low = mid; else high = mid;
    }
    const a = points[low];
    const b = points[high];
    const k = (s - a[2]) / (b[2] - a[2]);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dx = (b[0] - a[0]) / len;
    const dz = (b[1] - a[1]) / len;
    const z = a[1] + (b[1] - a[1]) * k + dx * x;
    return { x: a[0] + (b[0] - a[0]) * k - dz * x, y: ground(z), z, dx, dz };
  }
  return { at, ground, points };
}

export const zoneAt = (s) => Math.min(3, Math.max(0, Math.floor((s / LENGTH) * 4)));

/** Azar repetible: el panel y TikTok Studio dibujan exactamente la misma pista. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Obstáculos fijos de cada pista. */
export function obstaclesFor(index) {
  const random = seeded(index + 77);
  return [.13, .32, .44, .57, .69, .88].map((t, i) => ({
    s: t * LENGTH, kind: i % 2 ? 'hammer' : 'bar', phase: random() * 6, speed: (1.3 + random() * .5) * (random() < .5 ? -1 : 1),
  }));
}
