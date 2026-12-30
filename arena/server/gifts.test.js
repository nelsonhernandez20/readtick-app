import test from 'node:test';
import assert from 'node:assert/strict';
import { isSafeUrl, normalizeGift, pickFeatured } from './gifts.js';

const raw = (id, name, diamond_count, url = `https://p16.tiktokcdn.com/${id}.png`) => ({ id, name, diamond_count, image: { url_list: [url] } });

test('solo acepta https con dominio', () => {
  assert.equal(isSafeUrl('https://p16.tiktokcdn.com/a.png'), true);
  assert.equal(isSafeUrl('http://p16.tiktokcdn.com/a.png'), false);
  assert.equal(isSafeUrl('https://127.0.0.1/a.png'), false);
  assert.equal(isSafeUrl('https://localhost/a.png'), false);
  assert.equal(isSafeUrl('file:///etc/passwd'), false);
});

test('normaliza un regalo y descarta los que no tienen imagen válida', () => {
  assert.deepEqual(normalizeGift(raw(1, 'Rose', 1)), { id: '1', name: 'Rose', diamonds: 1, url: 'https://p16.tiktokcdn.com/1.png' });
  assert.equal(normalizeGift(raw(2, 'Hack', 1, 'http://evil.com/a.png')), null);
  assert.equal(normalizeGift({ id: 3, image: { url_list: ['https://a.com/x.png'] } }), null);
});

test('elige el regalo de cada nivel por nombre', () => {
  const gifts = [raw(1, 'Rose', 1), raw(2, 'Perfume', 20), raw(3, 'Lion', 29999), raw(4, 'Heart', 5)].map(normalizeGift);
  const picked = pickFeatured(gifts);
  assert.equal(picked.gift_small.name, 'Rose');
  assert.equal(picked.gift_medium.name, 'Perfume');
  assert.equal(picked.gift_large.name, 'Lion');
});

test('sin el nombre exacto usa el más cercano dentro del nivel', () => {
  const gifts = [raw(1, 'Star', 1), raw(2, 'Cake', 12), raw(3, 'Ship', 500), raw(4, 'Castle', 20000)].map(normalizeGift);
  const picked = pickFeatured(gifts);
  assert.equal(picked.gift_small.name, 'Star');
  assert.equal(picked.gift_medium.name, 'Cake');
  assert.equal(picked.gift_large.name, 'Ship');
});
