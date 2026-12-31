import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync } from 'node:fs';
import { actionForGift } from '../shared/gifts.js';
import { gameById } from '../shared/games.js';
import { clipFile } from '../client/src/games/bloques/clips.js';
import { coinsFor, shownGifts } from '../client/src/games/bloques/gifts.js';
import { RECORDED } from '../client/src/games/bloques/phrases.js';
import { FRENZY, MAX_RUNNERS, createRace, powerFor } from '../client/src/games/bloques/race.js';
import { LENGTH, TRACKS, createPath } from '../client/src/games/bloques/tracks.js';

const user = (n) => ({ uniqueId: `u${n}`, nickname: `Persona ${n}` });
/** Avanza hasta que `until` se cumpla; falla si tarda más de `limit` segundos de juego. */
function run(race, until, limit = 200, each = () => {}) {
  for (let t = 0; t < limit; t += .05) {
    if (until(race.state)) return t;
    each(t);
    race.update(.05);
  }
  assert.fail(`no llegó en ${limit} s`);
}
const inPhase = (phase) => (state) => state.phase === phase;

test('las pistas miden lo mismo y ninguna curva se cruza consigo misma', () => {
  for (const track of TRACKS) {
    const path = createPath(track);
    let previous = path.at(0);
    let length = 0;
    for (let s = 1; s <= LENGTH; s++) {
      const p = path.at(s);
      length += Math.hypot(p.x - previous.x, p.z - previous.z);
      const turn = Math.abs(Math.atan2(p.dx, p.dz) - Math.atan2(previous.dx, previous.dz));
      assert.ok(turn < 1 / 7, `${track.name}: curva demasiado cerrada en ${s} (${turn.toFixed(2)})`);
      previous = p;
    }
    assert.ok(Math.abs(length - LENGTH) < 2);
  }
});

test('una carrera completa: salida, meta, podio con puntos y pista siguiente', () => {
  const seen = [];
  const race = createRace((type) => seen.push(type));
  for (let i = 0; i < 20; i++) race.join(user(i));
  run(race, inPhase('race'), 20);
  const seconds = run(race, inPhase('podium'));
  assert.ok(seconds > 60 && seconds < 135, `duró ${seconds} s`);
  const { results } = race.state;
  assert.equal(results.length, 20);
  assert.equal(new Set(results.map((r) => r.id)).size, 20);
  assert.deepEqual(results.slice(0, 11).map((r) => r.points), [10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
  assert.equal(seen.filter((type) => type === 'zone').length, 3);
  assert.ok(seen.filter((type) => type === 'event').length >= 4);
  run(race, inPhase('lobby'), 20);
  assert.equal(race.state.track, 1);
  assert.equal(race.state.team, true);
});

test('los puestos del 1 al 10 siempre reparten 55 puntos entre los equipos', () => {
  const race = createRace(() => {}, 1);
  for (let i = 0; i < 30; i++) race.join(user(i));
  run(race, inPhase('race'), 20);
  for (let i = 0; i < 600; i++) {
    race.update(.05);
    assert.equal(race.state.score[0] + race.state.score[1], 55);
  }
  race.chat(user(3), 'ROJO');
  assert.equal(race.state.runners.get('u3').team, 0);
  race.chat(user(3), 'azul!');
  assert.equal(race.state.runners.get('u3').team, 1);
});

test('quien comenta le gana casi siempre a quien no participa', () => {
  let ahead = 0;
  for (let i = 0; i < 8; i++) {
    const race = createRace();
    for (let n = 0; n < 12; n++) race.join(user(n));
    run(race, inPhase('race'), 20);
    let next = 0;
    run(race, inPhase('podium'), 200, (t) => { if (t >= next) { race.chat(user(0), 'vamos'); next = t + 3; } });
    if (race.state.results.find((r) => r.id === 'u0').place <= 3) ahead++;
  }
  assert.ok(ahead >= 6, `solo ${ahead} de 8`);
});

test('cada cantidad de monedas activa su poder y todos hacen algo', () => {
  assert.deepEqual([1, 4, 5, 10, 15, 30, 99, 100, 200, 500, 1000, 2000, 29999].map((coins) => powerFor(coins).id),
    ['turbo', 'turbo', 'jump', 'super', 'superjump', 'giant', 'giant', 'bolt', 'rocket', 'dragon', 'galaxy', 'meteors', 'meteors']);
  for (const coins of [1, 5, 10, 15, 30, 100, 200, 500, 1000, 2000]) {
    let gain = 0;
    for (let i = 0; i < 6; i++) {
      const race = createRace();
      for (let n = 0; n < 12; n++) race.join(user(n));
      run(race, inPhase('race'), 20);
      for (let t = 0; t < 40; t++) race.update(.05);
      const me = race.state.runners.get('u0');
      const rest = () => { const list = race.state.order.filter((r) => r !== me); return list.reduce((sum, r) => sum + r.s, 0) / list.length; };
      const before = me.s - rest();
      race.gift(user(0), coins);
      for (let t = 0; t < 90; t++) race.update(.05);
      gain += me.s - rest() - before;
    }
    assert.ok(gain / 6 > 2, `${powerFor(coins).name} solo gana ${(gain / 6).toFixed(1)} m`);
  }
});

test('un regalo antes de la salida se guarda y se usa al arrancar', () => {
  const race = createRace();
  race.gift(user(1), 500);
  assert.equal(race.state.runners.get('u1').ride, '');
  run(race, inPhase('race'), 20);
  assert.equal(race.state.runners.get('u1').ride, 'dragon');
});

test('los likes de todos encienden el frenesí', () => {
  const seen = [];
  const race = createRace((type) => seen.push(type));
  run(race, inPhase('race'), 20);
  race.tap(user(1), FRENZY - 1);
  assert.ok(!seen.includes('frenzy'));
  race.tap(user(2), 1);
  assert.ok(seen.includes('frenzy'));
  assert.equal(race.state.likes, 0);
});

test('con poca gente corren robots, y se van cuando llega público; nunca pasan de 100', () => {
  const race = createRace();
  assert.equal(race.state.runners.size, 8);
  for (let i = 0; i < 8; i++) race.join(user(i));
  assert.ok([...race.state.runners.values()].every((r) => !r.bot));
  for (let i = 8; i < 150; i++) race.join(user(i));
  assert.equal(race.state.runners.size, MAX_RUNNERS);
});

test('todos los eventos terminan y nadie se sale de la pista', () => {
  for (const id of ['moon', 'ufo', 'blocks', 'quake', 'boxes', 'tiny']) {
    const race = createRace();
    for (let i = 0; i < 40; i++) race.join(user(i));
    run(race, inPhase('race'), 20);
    for (let t = 0; t < 60; t++) race.update(.05);
    race.startEvent(id);
    let ended = false;
    for (let t = 0; t < 300; t++) {
      race.update(.05);
      ended ||= !race.state.event;
      for (const r of race.state.order) assert.ok(Number.isFinite(r.s + r.y) && Math.abs(r.x) <= 5.7, `${id}: ${r.x}`);
      for (const r of race.scene().runners) assert.ok(Number.isFinite(r.x + r.y + r.z + r.turn + r.scale));
    }
    assert.ok(ended, `${id} no termina`);
  }
});

test('cada frase fija del narrador tiene su grabación', () => {
  for (const line of RECORDED) assert.ok(existsSync(new URL(`../client/public/narrador/${clipFile(line)}`, import.meta.url)), line);
  assert.equal(new Set(RECORDED.map(clipFile)).size, RECORDED.length);
});

test('cada regalo que se enseña activa su poder, solo o en combo', () => {
  const config = { gifts: {}, giftOnly: { bloques: true } };
  const game = gameById('bloques');
  for (const { power } of shownGifts(config)) {
    const [giftId, coins, times = 1] = game.powerGifts[power.id];
    // Aunque TikTok diga otro precio menor, y también en modo «solo regalos elegidos»
    const event = { giftId, repeatCount: times, diamonds: 1, tier: 'small' };
    const action = actionForGift(config, game, event);
    assert.ok(action, giftId);
    assert.equal(powerFor(coinsFor(action, event)).id, power.id, `${giftId} ${coins}`);
  }
});

test('el regalo elegido en el panel sale en el primer poder de su nivel y lo activa', () => {
  const config = { gifts: { bloques: { gift_large: 'leon' } } };
  const shown = shownGifts(config, new Set(['gift_small']));
  assert.equal(shown.length, 8);
  assert.match(shown.find((g) => g.power.id === 'bolt').image, /leon/);
  assert.equal(powerFor(coinsFor('gift_large', { giftId: 'leon', repeatCount: 1, diamonds: 1 })).id, 'bolt');
});
