import assert from 'node:assert/strict';
import { test } from 'node:test';
import { castVoices } from '../client/src/games/puerta/voice.js';

const cast = (...names) => {
  const { character, comment } = castVoices(names.map((name) => ({ name, lang: name.startsWith('en:') ? 'en-US' : 'es-MX' })));
  return [character?.name, comment?.name];
};

test('el guardia y la fila usan voces distintas', () => {
  assert.deepEqual(cast('Microsoft Helena', 'Microsoft Laura', 'Microsoft Pablo'), ['Microsoft Pablo', 'Microsoft Helena']);
  assert.deepEqual(cast('Microsoft Raúl', 'Microsoft Sabina'), ['Microsoft Raúl', 'Microsoft Sabina']);
  assert.deepEqual(cast('Eddy (español)', 'Mónica', 'Jorge'), ['Jorge', 'Mónica']);
  assert.deepEqual(cast('Google español', 'Google español de Estados Unidos'), ['Google español de Estados Unidos', 'Google español']);
  assert.deepEqual(cast('Juan', 'Diego'), ['Juan', 'Diego']);
});

test('con una sola voz en español, o ninguna, no falla', () => {
  assert.deepEqual(cast('en:Samantha', 'Paulina'), ['Paulina', 'Paulina']);
  assert.deepEqual(castVoices([{ name: 'Samantha', lang: 'en-US' }]), { character: null, comment: null });
});
