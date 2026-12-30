import test from 'node:test';
import assert from 'node:assert/strict';
import { gameById } from '../shared/games.js';
import { actionForGift, giftByName, giftsFor } from '../shared/gifts.js';

test('el nombre en inglés encuentra el regalo del catálogo', () => {
  assert.equal(giftByName('Rose').id, 'rosa');
  assert.equal(giftByName('Lion').id, 'leon');
  assert.equal(giftByName('Leon the Kitten').id, 'leon-gatito');
  assert.equal(giftByName('Heart').id, 'heart');
  assert.equal(giftByName('regalo inventado'), null);
});

test('un regalo elegido dispara su acción aunque cambie el nivel por diamantes', () => {
  const game = gameById('castle');
  const config = { gifts: { castle: { gift_small: 'galaxia', gift_medium: 'perfume', gift_large: 'leon' } } };
  assert.equal(actionForGift(config, game, { giftId: 'galaxia', tier: 'large' }), 'gift_small');
  assert.equal(actionForGift(config, game, { giftId: '', tier: 'medium' }), 'gift_medium');
});

test('en modo exclusivo un regalo que no está elegido no dispara nada', () => {
  const game = gameById('castle');
  const config = { giftOnly: { castle: true }, gifts: {} };
  assert.equal(giftsFor(config, game).gift_small, 'rosa');
  assert.equal(actionForGift(config, game, { giftId: 'dona', tier: 'small' }), null);
  assert.equal(actionForGift(config, game, { giftId: 'rosa', tier: 'small' }), 'gift_small');
});
