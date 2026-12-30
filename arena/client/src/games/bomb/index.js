import { icon } from '../../icons.js';
import { createBoard, createRoot, el, normalize, pick } from '../lib.js';
import './bomb.css';

const MAX_PLAYERS = 14;

export function mount({ stage, ui }) {
  const [, $] = createRoot(stage, 'bomb',
    '<h2>BOMBA</h2><div class="core">💣</div><p class="fuse"></p><p class="holder"></p><ul class="players"></ul><p class="hint">Escribe en el chat para jugar · "pasar" si tienes la bomba</p><ol class="ranking"></ol>');
  const board = createBoard($('ranking'));

  const players = new Map(); // uniqueId -> { uniqueId, nickname, alive, shield }
  let holder = null;
  let fuse = 0;
  let total = 1;
  let phase = 'lobby'; // lobby | play | pause
  let pause = 0;
  let over = false; // la ronda terminó y hay que reiniciar a todos
  let time = 0;

  const alive = () => [...players.values()].filter((p) => p.alive);
  const newFuse = (min, spread) => { fuse = total = min + Math.random() * spread; };

  function paint() {
    if (phase !== 'play') $('fuse').textContent = phase === 'lobby' ? 'Esperando jugadores' : '';
    $('holder').replaceChildren(...(holder ? [icon('bomb'), ` ${holder.nickname} tiene la bomba`] : [phase === 'lobby' ? 'Esperando jugadores…' : '']));
    $('players').replaceChildren(...[...players.values()].map((p) => {
      const li = el('li', [p.alive ? 'alive' : 'dead', p === holder ? 'holder' : ''].join(' '));
      li.append(...(p.shield ? [icon('shield', '.9em'), ' '] : []), p.nickname);
      return li;
    }));
  }

  function join(event) {
    if (!players.has(event.uniqueId) && players.size < MAX_PLAYERS) {
      players.set(event.uniqueId, { uniqueId: event.uniqueId, nickname: event.nickname, alive: true, shield: false });
      paint();
    }
    return players.get(event.uniqueId);
  }

  function startRound() {
    for (const p of players.values()) Object.assign(p, { alive: true, shield: false });
    holder = pick(alive());
    over = false;
    phase = 'play';
    newFuse(9, 9);
    ui.banner(`Empieza la ronda: ${holder.nickname} tiene la bomba`, 'bomb', 2600);
    paint();
  }

  function pass() {
    const others = alive().filter((p) => p !== holder);
    if (!others.length) return;
    holder = pick(others);
    paint();
  }

  function explode() {
    ui.flash();
    const victim = holder;
    if (victim.shield) {
      victim.shield = false;
      ui.banner(`El escudo de ${victim.nickname} aguanta`, 'shield', 2400);
      pass();
      newFuse(5, 6);
      return;
    }
    victim.alive = false;
    holder = null;
    phase = 'pause';
    const left = alive();
    if (left.length <= 1) {
      over = true;
      pause = 4.5;
      if (left[0]) {
        board.add(left[0], 1);
        ui.banner(`${left[0].nickname} sobrevive`, 'trophy', 4000);
      }
    } else {
      pause = 2.4;
      ui.banner(`${victim.nickname} explotó`, 'flame', 2200);
    }
    paint();
  }

  paint();

  return {
    handle(actionId, event) {
      if (actionId === 'join') return void join(event);
      if (actionId === 'chat') {
        const player = join(event);
        if (player && player === holder && normalize(event.text).includes('pasar')) pass();
        return;
      }
      if (phase !== 'play') return;
      if (actionId === 'likes') return pass();
      const player = join(event);
      if (actionId === 'gift_small') {
        ui.feed(`${event.nickname} pasa la bomba`, 'gift');
        pass();
      } else if (actionId === 'gift_medium' && player) {
        player.shield = true;
        ui.feed(`${event.nickname} gana un escudo`, 'shield');
        paint();
      } else if (actionId === 'gift_large') {
        ui.banner(`${event.nickname} detona la bomba`, 'zap', 2000);
        fuse = 0;
      }
    },
    restart() {
      board.clear();
      players.clear();
      holder = null;
      phase = 'lobby';
      paint();
    },
    key(code) {
      if (code === 'KeyR') this.restart();
    },
    resize() {},
    update(dt) {
      time += dt;
      if (phase === 'lobby') {
        if (players.size >= 2) startRound();
        return;
      }
      if (phase === 'pause') {
        if ((pause -= dt) > 0) return;
        if (over) {
          phase = 'lobby';
          paint();
        } else {
          holder = pick(alive());
          phase = 'play';
          newFuse(6, 8);
          paint();
        }
        return;
      }
      fuse -= dt;
      const danger = 1 - Math.max(fuse, 0) / total;
      $('fuse').textContent = `${Math.max(0, fuse).toFixed(1)} s`;
      $('core').style.transform = `rotate(${Math.sin(time * (8 + danger * 40)) * (2 + danger * 14)}deg) scale(${1 + danger * .3})`;
      if (fuse <= 0) explode();
    },
    destroy() {},
  };
}
