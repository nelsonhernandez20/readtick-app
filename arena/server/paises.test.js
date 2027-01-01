import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { clipFile } from '../client/src/games/bloques/clips.js';
import { FIGHT, LOBBY, OVER, createBattle } from '../client/src/games/paises/battle.js';
import { RECORDED } from '../client/src/games/paises/phrases.js';
import { CODES, nameOf, pickCountry } from '../client/src/games/paises/teams.js';
import { gameById } from '../shared/games.js';
import { giftsFor } from '../shared/gifts.js';

const run = (battle, seconds) => { for (let t = 0; t < seconds; t += .04) battle.update(.04); };
const user = (id) => ({ uniqueId: id, nickname: id });
const open = () => {
  const log = [];
  const battle = createBattle((type, data) => log.push([type, data]));
  return { battle, log, state: battle.state };
};

test('cada país tiene nombre y bandera', () => {
  for (const code of CODES) {
    assert.ok(nameOf(code), code);
    assert.ok(existsSync(new URL(`../client/public/paises/${code}.svg`, import.meta.url)), code);
  }
});

test('un comentario elige país por número, nombre o bandera, sin confundirse', () => {
  assert.equal(pickCountry('2'), 'CO');
  assert.equal(pickCountry('#3'), 'AR');
  assert.equal(pickCountry('vamos méxico!!'), 'MX');
  assert.equal(pickCountry('🇪🇨🇪🇨'), 'EC');
  assert.equal(pickCountry('22'), 'BR');
  assert.equal(pickCountry('arriba puerto rico'), 'PR');
  assert.equal(pickCountry('brazil'), 'BR');
  assert.equal(pickCountry('PR'), 'PR');
  for (const text of ['la rd esa', 'tengo 2 perros', '23', '0', 'hola', '', '🇨🇳']) assert.equal(pickCountry(text), '', text);
});

test('las batallas acaban solas, con un ganador, y empieza otra', () => {
  const times = [];
  for (let i = 0; i < 25; i++) {
    const { battle, log, state } = open();
    assert.equal(state.fighters.length, 22);
    run(battle, LOBBY + .1);
    assert.equal(state.phase, 'fight');
    let t = 0;
    while (state.phase === 'fight') { battle.update(.04); t += .04; }
    times.push(t);
    assert.ok(t <= FIGHT + 1);
    assert.equal(log.filter(([type]) => type === 'winner').length, 1);
    assert.ok(state.fighters.every((f) => Number.isFinite(f.x + f.y) && f.hp > 0));
    run(battle, OVER + .1);
    assert.equal(state.phase, 'lobby');
  }
  times.sort((a, b) => a - b);
  console.log(`duración de la pelea: ${times[0].toFixed(0)} / ${times[12].toFixed(0)} / ${times[24].toFixed(0)} s`);
  assert.ok(times[12] > 50, 'pelea demasiado corta');
});

test('cada regalo ayuda al país de quien lo manda', () => {
  const { battle, state } = open();
  const [code] = CODES;
  battle.chat(user('ana'), '1');
  battle.gift(user('ana'), 'heal', 1);
  assert.equal(battle.hpOf(code), 110);
  battle.gift(user('ana'), 'squad', 30);
  assert.equal(battle.hpOf(code), 190);
  battle.gift(user('ana'), 'rocket', 100); // antes de empezar se guarda
  assert.equal(state.rockets.length, 0);
  run(battle, LOBBY + .04);
  battle.update(.04);
  assert.equal(state.rockets.length, 1);
  battle.likes(user('ana'), 25);
  const before = state.fighters.filter((f) => f.code !== code).reduce((sum, f) => sum + f.hp, 0);
  run(battle, 1.4);
  assert.ok(before - state.fighters.filter((f) => f.code !== code).reduce((sum, f) => sum + f.hp, 0) >= 60);
});

test('un regalo revive a un país eliminado; los likes no', () => {
  const { battle, state } = open();
  battle.chat(user('ana'), '1');
  const [code] = CODES;
  run(battle, LOBBY + .1);
  state.fighters = state.fighters.filter((f) => f.code !== code);
  battle.likes(user('ana'), 500);
  assert.equal(battle.hpOf(code), 0);
  battle.gift(user('ana'), 'heal', 1);
  assert.equal(battle.hpOf(code), 10);
});

test('quien no eligió ayuda al más débil', () => {
  const { battle, state } = open();
  const weak = state.fighters[4];
  weak.hp = 20;
  battle.gift(user('beto'), 'heal', 1);
  assert.equal(weak.hp, 30);
});

test('un regalo con la batalla terminada vale en la siguiente', () => {
  const { battle, state } = open();
  battle.chat(user('ana'), '1');
  const [code] = CODES;
  run(battle, LOBBY + .1);
  while (state.phase === 'fight') battle.update(.04);
  battle.gift(user('ana'), 'heal', 1);
  run(battle, OVER + .04);
  assert.equal(state.phase, 'lobby');
  assert.equal(battle.hpOf(code), 110);
});

test('aguanta miles de regalos sin crecer sin límite', () => {
  const { battle, state } = open();
  run(battle, LOBBY + .1);
  for (let i = 0; i < 3000; i++) {
    battle.chat(user(`u${i % 400}`), String(i % 22 + 1));
    battle.gift(user(`u${i % 400}`), ['heal', 'squad', 'rocket'][i % 3], [1, 30, 2000][i % 3]);
    battle.likes(user(`u${i % 400}`), 15);
    battle.follow(user(`u${i % 400}`));
    battle.update(.04);
  }
  assert.ok(state.fighters.length <= CODES.length * 3);
  assert.ok(state.toasts.length <= 3);
  assert.ok(state.fx.length < 600 && state.rockets.length <= 16, `${state.fx.length} ${state.rockets.length}`);
});

test('cada frase del narrador tiene su grabación', () => {
  for (const line of RECORDED) assert.ok(existsSync(new URL(`../client/public/narrador/${clipFile(line)}`, import.meta.url)), line);
});

test('las reglas que se anuncian coinciden con el panel', () => {
  const game = gameById('paises');
  assert.deepEqual(giftsFor({}, game), { gift_small: 'rosa', gift_medium: 'dona', gift_large: 'confeti' });
});

test('se avisa a cada persona del país que eligió, sin repetir ni perder a nadie', () => {
  const { battle, state } = open();
  const shown = [];
  const watch = (seconds) => { for (let t = 0; t < seconds; t += .04) { battle.update(.04); for (const p of state.picks) if (!shown.some((one) => one.id === p.id)) shown.push(p); assert.ok(state.picks.length <= 2); } };
  ['ana', 'beto', 'caro', 'dani'].forEach((id) => battle.chat(user(id), 'venezuela'));
  battle.chat(user('ana'), 'peru');
  battle.chat(user('ana'), 'peru');
  watch(10);
  assert.deepEqual(shown.map(({ name, code }) => `${name} ${code}`), ['beto VE', 'caro VE', 'dani VE', 'ana PE']);
  assert.equal(state.picks.length, 0);
  watch(8);
  battle.chat(user('ana'), 'peru'); // pasado un rato se vuelve a confirmar
  watch(1);
  assert.equal(shown.length, 5);
});

test('quien elige mientras sale el ganador se anuncia en la siguiente batalla', () => {
  const { battle, state } = open();
  run(battle, LOBBY + .1);
  while (state.phase === 'fight') battle.update(.04);
  battle.chat(user('ana'), 'peru');
  run(battle, OVER - .5);
  assert.equal(state.picks.length, 0);
  run(battle, 1);
  assert.deepEqual(state.picks.map(({ name, code }) => [name, code]), [['ana', 'PE']]);
});
