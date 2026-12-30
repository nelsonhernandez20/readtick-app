import { icon } from '../../icons.js';
import { createBoard, createRoot, el, rand } from '../lib.js';
import './horses.css';

const COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7'];
// Empuje (en % de pista) que da cada acción al caballo del espectador
const BOOST = { likes: 2, follow: 6, gift_small: 10, gift_medium: 22, gift_large: 45 };
const PICK = /\b([1-5])\b/;

export function mount({ stage, ui }) {
  const [, $] = createRoot(stage, 'horses',
    '<h2>CARRERA DE CABALLOS</h2><p class="meta"></p><div class="track"></div><p class="hint">Escribe un número del 1 al 5 para elegir tu caballo</p><ol class="ranking"></ol>');
  const board = createBoard($('ranking'));

  const lanes = COLORS.map((color, i) => {
    const lane = el('div', 'lane');
    lane.style.setProperty('--c', color);
    const horse = el('span', 'horse', '🐎');
    const run = el('div', 'run');
    run.append(horse);
    const fans = el('small', 'fans');
    lane.append(el('b', '', String(i + 1)), run, fans);
    $('track').append(lane);
    return { lane, horse, fans };
  });

  const choice = new Map(); // uniqueId -> { horse, nickname }
  let progress = [];
  let speed = [];
  let push = [];
  let retarget = 0;
  let pause = 0;

  function horseOf({ uniqueId, nickname }) {
    if (!choice.has(uniqueId)) {
      const hash = [...uniqueId].reduce((a, c) => a + c.charCodeAt(0), 0);
      choice.set(uniqueId, { horse: hash % COLORS.length, nickname });
    }
    return choice.get(uniqueId).horse;
  }

  function paintFans() {
    const counts = COLORS.map(() => 0);
    for (const { horse } of choice.values()) counts[horse]++;
    lanes.forEach((lane, i) => { lane.fans.replaceChildren(...(counts[i] ? [icon('users', '.9em'), ` ${counts[i]}`] : [])); });
  }

  function newRace() {
    progress = COLORS.map(() => 0);
    speed = COLORS.map(() => 6);
    push = COLORS.map(() => 0);
    retarget = 0;
    pause = 0;
  }

  function finish(winner) {
    const backers = [...choice].filter(([, c]) => c.horse === winner);
    for (const [uniqueId, c] of backers) board.add({ uniqueId, nickname: c.nickname }, 10);
    ui.flash();
    ui.banner(`¡Gana el caballo ${winner + 1}! ${backers.length} apostador${backers.length === 1 ? '' : 'es'}`, 'trophy', 4200);
    pause = 5;
  }

  newRace();

  return {
    handle(actionId, event) {
      if (actionId === 'chat') {
        const match = PICK.exec(event.text);
        if (!match) return;
        choice.set(event.uniqueId, { horse: Number(match[1]) - 1, nickname: event.nickname });
        paintFans();
        return;
      }
      if (actionId === 'join') {
        const horse = horseOf(event);
        paintFans();
        ui.feed(`${event.nickname} apuesta al caballo ${horse + 1}`, 'hand');
        return;
      }
      if (pause > 0) return;
      const horse = horseOf(event);
      paintFans();
      if (actionId.startsWith('gift_')) ui.feed(`${event.nickname} impulsa al caballo ${horse + 1}`, 'gift');
      push[horse] += BOOST[actionId];
    },
    restart() {
      board.clear();
      choice.clear();
      paintFans();
      newRace();
    },
    key(code) {
      if (code === 'KeyR') newRace();
    },
    resize() {},
    update(dt) {
      if (pause > 0) {
        if ((pause -= dt) <= 0) newRace();
        return;
      }
      if ((retarget -= dt) <= 0) {
        speed = speed.map(() => 3 + Math.random() * 6);
        retarget = .7;
      }
      COLORS.forEach((_, i) => {
        const used = Math.min(push[i], dt * 60);
        push[i] -= used;
        progress[i] += speed[i] * dt + used;
      });
      const top = Math.max(...progress);
      if (top >= 100) {
        const leaders = progress.map((p, i) => i).filter((i) => progress[i] === top);
        finish(leaders[rand(leaders.length)]);
      }
      const lead = progress.indexOf(Math.max(...progress));
      $('meta').textContent = pause > 0 ? '' : `Va ganando el caballo ${lead + 1}`;
      lanes.forEach((lane, i) => {
        lane.horse.style.left = `${Math.min(progress[i], 100)}%`;
        lane.lane.classList.toggle('lead', i === lead && pause <= 0);
      });
    },
    destroy() {},
    debug: () => ({ progress, push, choice, get pause() { return pause; } }),
  };
}
