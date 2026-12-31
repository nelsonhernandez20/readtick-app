import { COUNTRIES } from './countries.js';

// Bandera como emoji a partir del código de país (dos letras regionales)
const emoji = (code) => String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0)));

// Comparten bandera a simple vista con otro país: sería injusto preguntarlas
const LOOKALIKE = new Set(['TD', 'MC']); // Rumania e Indonesia

export const FLAGS = COUNTRIES
  .filter(({ code }) => !LOOKALIKE.has(code))
  .map(({ code, name, alias }) => ({ code, emoji: emoji(code), name, answers: [name, ...alias] }));
