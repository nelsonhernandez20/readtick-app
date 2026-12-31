// Aspecto de cada muñeco. Sale de su número: siempre es el mismo para la misma persona.
import { seeded } from './tracks.js';

const SKIN = ['#f0c39a', '#d99a6c', '#a9683f', '#7a4a2d', '#f3d2b3', '#c08457'];
const BRIGHT = ['#e2243b', '#f97316', '#f5c518', '#3fbf3f', '#14b8a6', '#2f6fed', '#7c3aed', '#e026c4', '#0ea5e9', '#84cc16'];
const LEGS = ['#2b3a67', '#4b5563', '#7c2d12', '#166534', '#6d28d9', '#1f2937', '#b91c1c', '#0f766e'];
const HAIR = ['#1f1713', '#4a2c17', '#8a5a2b', '#d9a441', '#e2243b', '#3fbf3f', '#e026c4', '#2f6fed'];
export const TEAM = ['#e2243b', '#2f6fed'];
export const HATS = 9;
export const PATTERNS = 4;
export const FACES = 6;

const cache = new Map();
export function lookOf(seed) {
  let look = cache.get(seed);
  if (look) return look;
  const random = seeded(seed);
  random();
  const pick = (list) => list[Math.floor(random() * list.length)];
  const shirt = pick(BRIGHT);
  const rest = BRIGHT.filter((color) => color !== shirt);
  const hat = Math.floor(random() * HATS);
  look = {
    skin: pick(SKIN), shirt, detail: random() < .4 ? '#f8fafc' : pick(rest), legs: pick(LEGS),
    hat, hatColor: hat < 2 ? pick(HAIR) : pick(rest), hatDetail: random() < .5 ? '#f8fafc' : shirt,
    pattern: Math.floor(random() * PATTERNS), face: Math.floor(random() * FACES),
  };
  if (cache.size > 3000) cache.clear();
  cache.set(seed, look);
  return look;
}
