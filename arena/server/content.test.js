import assert from 'node:assert/strict';
import test from 'node:test';
import { createDeck } from '../client/src/deck.js';
import { FLAGS } from '../shared/flags.js';
import { TRIVIA } from '../shared/trivia.js';
import { WORDS } from '../shared/words.js';

test('hay al menos 10 000 palabras distintas y jugables', () => {
  const words = Object.values(WORDS).flat();
  assert.ok(words.length >= 10000);
  assert.equal(new Set(words).size, words.length);
  assert.deepEqual(words.filter((word) => !/^[A-ZÑ]{4,11}$/.test(word)), []);
});

test('cada pregunta de trivia es única y tiene tres opciones falsas distintas', () => {
  const items = Object.values(TRIVIA).flat();
  assert.equal(new Set(items.map((item) => item.question)).size, items.length);
  for (const item of items) {
    const wrong = item.pool();
    assert.ok(wrong.length >= 3 && new Set(wrong).size === wrong.length && !wrong.includes(item.answer), item.question);
  }
});

test('el mazo no repite hasta agotarse, tampoco al volver a crear el juego', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  const codes = [];
  for (let i = 0; i < FLAGS.length; i++) codes.push(createDeck('t', { FLAGS }, (flag) => flag.code).draw().item.code);
  assert.equal(new Set(codes).size, FLAGS.length);
  assert.ok(createDeck('t', { FLAGS }, (flag) => flag.code).draw().item); // agotado: empieza de nuevo
  delete globalThis.localStorage;

  const deck = createDeck('w', WORDS, (word) => word);
  const total = Object.values(WORDS).flat().length;
  const seen = new Set();
  for (let i = 0; i < total; i++) seen.add(deck.draw().item);
  assert.equal(seen.size, total);
});
