// Efectos cortos hechos en el momento, sin archivos. Suenan solo si ya hubo un clic en la página.
let audio = null;
function note(frequency, at, seconds, { type = 'square', volume = .05, to = frequency } = {}) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  const start = audio.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(.0001, start + seconds);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + seconds);
}
const SOUNDS = {
  tick: () => note(520, 0, .16),
  start: () => { note(1040, 0, .5); note(780, 0, .5); },
  gift: () => [660, 880, 1320].forEach((f, i) => note(f, i * .07, .16, { type: 'triangle', volume: .09 })),
  event: () => { note(300, 0, .3, { to: 900, type: 'sawtooth', volume: .035 }); },
  shot: () => note(260, 0, .07, { to: 80, type: 'sawtooth', volume: .012 }),
  boom: () => note(150, 0, .45, { to: 32, type: 'sawtooth', volume: .07 }),
  winner: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, i * .13, .26, { type: 'triangle', volume: .1 })),
};
export function play(name) {
  if (!SOUNDS[name] || !navigator.userActivation?.hasBeenActive) return;
  audio ||= new AudioContext();
  if (audio.state === 'suspended') void audio.resume();
  SOUNDS[name]();
}
