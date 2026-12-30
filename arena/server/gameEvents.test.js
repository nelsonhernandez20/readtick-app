import test from 'node:test';
import assert from 'node:assert/strict';
import { toChatEvent, toGiftEvent, toLikeEvent, toMemberEvent } from './gameEvents.js';

test('clasifica regalos por valor total', () => {
  assert.equal(toGiftEvent({ diamondCount: 1 }).tier, 'small');
  assert.equal(toGiftEvent({ diamondCount: 10 }).tier, 'medium');
  assert.equal(toGiftEvent({ diamondCount: 1, repeatCount: 100 }).tier, 'large');
});

test('una racha solo cuenta al terminar', () => {
  assert.equal(toGiftEvent({ giftType: 1, repeatEnd: false, diamondCount: 1 }), null);
  assert.equal(toGiftEvent({ giftType: 1, repeatEnd: true, diamondCount: 1, repeatCount: 5 }).diamonds, 5);
});

test('member usa el apodo y lo recorta', () => {
  assert.equal(toMemberEvent({ uniqueId: 'a', nickname: 'x'.repeat(40) }).nickname.length, 24);
});

test('chat vacío se descarta y el texto se recorta', () => {
  assert.equal(toChatEvent({ comment: '   ' }), null);
  assert.equal(toChatEvent({ comment: 'a'.repeat(300) }).text.length, 120);
});

test('like sin cantidad cuenta como uno', () => {
  assert.equal(toLikeEvent({}).count, 1);
});

test('la imagen del regalo solo acepta https o la copia local', () => {
  assert.equal(toGiftEvent({ giftPictureUrl: 'https://p16.tiktokcdn.com/rose.webp' }).giftPicture, 'https://p16.tiktokcdn.com/rose.webp');
  assert.equal(toGiftEvent({ giftPictureUrl: '/gift-img/gift_small.webp?v=12' }).giftPicture, '/gift-img/gift_small.webp?v=12');
  assert.equal(toGiftEvent({ giftPictureUrl: '/arena/gifts/rosa.png' }).giftPicture, '/arena/gifts/rosa.png');
  assert.equal(toGiftEvent({ giftPictureUrl: 'javascript:alert(1)' }).giftPicture, '');
  assert.equal(toGiftEvent({ giftPictureUrl: 'http://x.com/a.png' }).giftPicture, '');
  assert.equal(toGiftEvent({ diamondCount: 1 }).giftPicture, '');
});

test('un regalo conocido usa la imagen del catálogo local', () => {
  const event = toGiftEvent({ giftName: 'Rose', diamondCount: 1, giftPictureUrl: 'https://p16.tiktokcdn.com/rose.webp' });
  assert.equal(event.giftId, 'rosa');
  assert.equal(event.giftPicture, '/arena/gifts/rosa.png');
  assert.equal(toGiftEvent({ giftName: 'Heart', diamondCount: 5 }).giftId, 'heart');
});
