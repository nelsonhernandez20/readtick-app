// Frases fijas del narrador de Batalla de países. Solo datos: también las lee arena/scripts/narrador-voz.mjs para grabarlas.
import { CODES, nameOf } from './teams.js';

export const LOBBY = [
  '¡Nueva batalla de países! Comenta tu país o su número.', '¿Quién defiende a su país? Escríbelo en el chat.',
  '¡Se preparan los países! Elige el tuyo en los comentarios.',
];
export const RULES = [
  'Así se juega: comenta tu país y defiéndelo con regalos. Unos curan, otros traen refuerzos y otros lanzan cohetes.',
  'Cada diez toques le dan vida a tu país, y si sigues la cuenta le pones un escudo.',
];
export const START = ['¡Que empiece la batalla!', '¡A pelear!', '¡Arrancó! Solo puede quedar uno.'];
export const IDLE = [
  'Tus toques también curan a tu país.', '¿Qué país va a ganar? Escríbanlo.', 'Comenta el número de tu país para defenderlo.',
  'Si tu país cae, un regalo lo revive.', '¡No dejen solo a su país!', '¿Desde qué país nos ven?',
];
export const FURY = '¡Últimos treinta segundos! Ahora todo hace el doble de daño.';
export const DUEL = '¡Duelo final! Solo quedan dos.';
export const ROCKET = '¡Cohete en camino! ¡Cúbranse!';
export const SQUAD = '¡Llegan refuerzos!';
export const REVIVE = '¡Un país vuelve a la pelea!';
export const out = (code) => `¡Cae ${nameOf(code)}!`;
export const winner = (code) => `¡Victoria para ${nameOf(code)}!`;

export const RECORDED = [...LOBBY, ...RULES, ...START, ...IDLE, FURY, DUEL, ROCKET, SQUAD, REVIVE, ...CODES.map(out), ...CODES.map(winner)];
