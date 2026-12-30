// Cada mundo define su cielo, su paleta y qué escombros caen (tipo -> peso).
export const WORLDS = [
  {
    name: 'Autopista Rota',
    sky: { top: '#2a62ad', mid: '#ffb583', bottom: '#7d3158', sun: '#fff0c9', cloud: '#ffe2cf', stars: 0 },
    fog: '#eea183',
    light: '#ffe0b8', ambientSky: '#a9c4ff', ambientGround: '#a8506a',
    hole: ['#ff7a3c', '#ffe08a'],
    pal: { base: '#cdbcae', dark: '#3f3b4d', line: '#ffd95a', metal: '#8d93a8', a: '#e8483f', b: '#f4b53a', c: '#2f9c95', glow: '#fff1b0', glow2: '#ff6a4a' },
    debris: { road: 5, ramp: 3, bus: 4, car: 2, truck: 2, pillar: 2, tunnel: 1 },
    root: 45,
  },
  {
    name: 'Mar Suspendido',
    sky: { top: '#0b6f96', mid: '#b4f3e3', bottom: '#063f5c', sun: '#ffffff', cloud: '#f2fffb', stars: 0 },
    fog: '#8fd8cd',
    light: '#fffbe6', ambientSky: '#c2fff4', ambientGround: '#1f6f8a',
    hole: ['#1fd6c4', '#e6fff8'],
    pal: { base: '#f3ecdc', dark: '#24465e', line: '#ffffff', metal: '#8aa7b0', a: '#e2543e', b: '#f2a93b', c: '#1d6a94', glow: '#fff6c4', glow2: '#ff7352' },
    debris: { ship: 5, containers: 4, lighthouse: 2, pier: 4, tunnel: 1, crane: 2 },
    root: 48,
  },
  {
    name: 'Ciudad Partida',
    sky: { top: '#140b3a', mid: '#8a48c0', bottom: '#0e0728', sun: '#ff9ad0', cloud: '#b06be0', stars: 0.6 },
    fog: '#5f389a',
    light: '#e3c4ff', ambientSky: '#9a7bff', ambientGround: '#3a1c6e',
    hole: ['#ff3f9a', '#8ff4ff'],
    pal: { base: '#6f66a0', dark: '#2a2350', line: '#f2e8ff', metal: '#8f88c4', a: '#d8478f', b: '#3fb8d6', c: '#7a4fd0', glow: '#ffd98a', glow2: '#43e8ff' },
    debris: { building: 5, billboard: 3, train: 4, crane: 2, bus: 2, road: 2, ramp: 1 },
    root: 41,
  },
  {
    name: 'Terminal Cero',
    sky: { top: '#4a9cd6', mid: '#fff1c8', bottom: '#c67d3d', sun: '#ffffff', cloud: '#ffffff', stars: 0 },
    fog: '#f0d7a4',
    light: '#fff2cf', ambientSky: '#cfe9ff', ambientGround: '#c98a4e',
    hole: ['#f08a24', '#fff3cc'],
    pal: { base: '#f4efe4', dark: '#4a4a55', line: '#ffffff', metal: '#a9b0ba', a: '#d9402f', b: '#f0a32e', c: '#2b6cb0', glow: '#d8f4ff', glow2: '#ff8a3c' },
    debris: { plane: 5, engine: 2, road: 3, containers: 2, truck: 2, tunnel: 2, ramp: 1 },
    root: 43,
  },
  {
    name: 'Órbita Muerta',
    sky: { top: '#02030d', mid: '#1f4068', bottom: '#01020a', sun: '#bfe6ff', cloud: '#2d5c8c', stars: 1 },
    fog: '#1a3654',
    light: '#e2f1ff', ambientSky: '#6f9fd8', ambientGround: '#233a66',
    hole: ['#4f8dff', '#ffffff'],
    pal: { base: '#d5dce6', dark: '#2b3550', line: '#ffffff', metal: '#8595ad', a: '#e8653a', b: '#e6b84a', c: '#2f55a8', glow: '#a8e4ff', glow2: '#ff9a5a' },
    debris: { satellite: 4, module: 4, station: 2, tunnel: 2, plane: 1, crane: 2 },
    root: 40,
  },
];

export function worldAt(i) {
  const w = WORLDS[i % WORLDS.length];
  const loop = Math.floor(i / WORLDS.length);
  return { ...w, title: loop ? `${w.name} ${'I'.repeat(Math.min(loop + 1, 3))}` : w.name };
}

export function difficulty(i) {
  return {
    height: 620 + Math.min(i, 8) * 45,
    count: Math.max(62, 86 - i * 3),
    fall: 4 + Math.min(i, 10) * 0.7,
    spin: 1 + Math.min(i, 10) * 0.14,
    hole: 5.5 + Math.min(i, 12) * 1.15,
  };
}
