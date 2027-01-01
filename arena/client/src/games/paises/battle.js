// Reglas de Batalla de países. Sin dibujo ni navegador, para poder probarlas.
// Medidas en centésimas del ancho del cuadro; `y` crece hacia abajo.
import { CODES, pickCountry } from './teams.js';

export const FLOOR = 120;
export const PLATFORMS = [[4, 38, 98], [62, 96, 98], [25, 75, 77], [3, 33, 57], [67, 97, 57]]; // [desde, hasta, altura]
export const LOBBY = 20;
export const FIGHT = 180;
export const FURY = 30; // segundos finales con daño doble
export const OVER = 9;
export const HP = 100;
export const BIG = 4.3; // radio de un país y de sus refuerzos
export const SMALL = 3.3;
const MAX_HP = 999;
const MAX_SQUAD = 3; // luchadores a la vez por país
const GRAVITY = 150;
const ROCKET = { damage: 70, near: 35, radius: 17, max: 10, every: .4 };
const LIKES_PER_HP = 10;
const SHIELD = 6;
const PICK = { shown: 2, every: 1.3, lasts: 4, queue: 20, again: 15 }; // avisos de «Ana eligió Perú»

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function createBattle(on = () => {}, random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const between = (low, high) => low + random() * (high - low);
  const fans = new Map(); // persona -> { name, code, points, taps }
  const wins = new Map();
  const state = { phase: 'lobby', left: LOBBY, fighters: [], rockets: [], fx: [], toasts: [], picks: [], result: null };
  let clock = 0;
  let ids = 0;
  let salvos = []; // cohetes pagados que aún no despegan
  let nextLaunch = 0;
  let nextPick = 0;
  let picking = []; // elecciones de país que esperan turno para salir en pantalla
  let waiting = []; // regalos que llegan con la batalla terminada, y cohetes antes de empezar

  const squad = (code) => state.fighters.filter((f) => f.code === code);
  const hpOf = (code) => squad(code).reduce((sum, f) => sum + f.hp, 0);
  const alive = () => CODES.filter((code) => squad(code).length);
  const fx = (kind, x, y, extra = {}) => state.fx.push({ id: ++ids, kind, x, y, at: clock, ...extra });
  const toast = (name, code, text) => {
    state.toasts = [...state.toasts.slice(-1), { id: ++ids, name, code, text, at: clock }];
  };

  function spawn(code, hp, small = false) {
    const fighter = {
      id: ++ids, code, hp, small, r: small ? SMALL : BIG, x: between(10, 90), y: small ? 40 : between(45, 105), vx: 0, vy: 0,
      aim: 0, cool: between(.6, 2), think: 0, target: 0, shield: 0, ground: false, drop: 0,
    };
    state.fighters.push(fighter);
    return fighter;
  }

  function lobby() {
    Object.assign(state, { phase: 'lobby', left: LOBBY, fighters: [], rockets: [], fx: [], result: null });
    for (const fan of fans.values()) fan.points = 0;
    for (const code of CODES) spawn(code, HP);
    on('lobby');
    const late = waiting;
    waiting = [];
    for (const [user, level, coins] of late) gift(user, level, coins);
  }

  function fan({ uniqueId, nickname }) {
    if (!fans.has(uniqueId)) {
      if (fans.size > 4000) fans.delete(fans.keys().next().value);
      fans.set(uniqueId, { code: '', points: 0, taps: 0 });
    }
    return Object.assign(fans.get(uniqueId), { name: String(nickname || uniqueId) });
  }

  /** Persona con su país. Quien no eligió se queda con el que va perdiendo. */
  function backer(user) {
    const one = fan(user);
    one.code ||= (alive().length ? alive() : [...CODES]).sort((a, b) => hpOf(a) - hpOf(b))[0];
    return one;
  }

  function heal(code, amount) {
    const weakest = squad(code).sort((a, b) => a.hp - b.hp)[0];
    if (!weakest) {
      const back = spawn(code, amount);
      fx('heal', back.x, back.y, { value: amount });
      return true;
    }
    weakest.hp = Math.min(MAX_HP, weakest.hp + amount);
    fx('heal', weakest.x, weakest.y, { value: amount });
    return false;
  }

  function gift(user, level, coins) {
    if (state.phase === 'over' || (state.phase === 'lobby' && level === 'rocket')) {
      waiting.push([user, level, coins]);
      if (state.phase === 'lobby') toast(String(user.nickname), backer(user).code, 'COHETE LISTO');
      return;
    }
    const one = backer(user);
    const { name, code } = one;
    one.points += coins * 10;
    if (level === 'heal') {
      const back = heal(code, 5 + coins * 5);
      toast(name, code, back ? '¡REVIVE!' : 'CURA');
      on(back ? 'revive' : 'heal', { name, code });
    }
    if (level === 'squad') {
      const back = !squad(code).length;
      if (squad(code).length < MAX_SQUAD) spawn(code, Math.min(MAX_HP, 50 + coins), !back);
      else heal(code, 50 + coins);
      toast(name, code, back ? '¡REVIVE!' : 'REFUERZO');
      on(back ? 'revive' : 'squad', { name, code });
    }
    if (level === 'rocket') {
      const count = clamp(Math.floor(coins / 100), 1, ROCKET.max);
      if (!squad(code).length) heal(code, 50);
      salvos.push({ code, owner: one, count });
      toast(name, code, count > 1 ? `${count} COHETES` : 'COHETE');
      on('rocket', { name, code, count });
    }
  }

  function hurt(fighter, amount, from, code) {
    if (state.phase !== 'fight' || fighter.hp <= 0) return;
    const damage = Math.round(amount * (fighter.shield > 0 ? .3 : 1) * (state.left < FURY ? 2 : 1));
    fighter.hp -= damage;
    fx('hit', fighter.x, fighter.y, { value: damage });
    const side = Math.sign(fighter.x - from) || 1;
    fighter.vx += side * clamp(damage * 2.4, 8, 55);
    fighter.vy -= clamp(damage * 1.6, 6, 55);
    if (fighter.hp > 0) return;
    state.fighters = state.fighters.filter((f) => f !== fighter);
    fx('boom', fighter.x, fighter.y, { size: 9 });
    if (squad(fighter.code).length) return;
    const rest = alive();
    if (rest.length <= 1) {
      finish(rest[0] || code);
      return;
    }
    on('out', { code: fighter.code, by: code, rest: rest.length });
    if (rest.length === 2) on('duel', { codes: rest });
  }

  function finish(code) {
    wins.set(code, (wins.get(code) || 0) + 1);
    const top = [...fans.values()].filter((one) => one.code === code && one.points > 0).sort((a, b) => b.points - a.points).slice(0, 3);
    Object.assign(state, { phase: 'over', left: OVER, rockets: [], result: { code, wins: wins.get(code), fans: top.map(({ name, points }) => [name, points]) } });
    on('winner', { code });
  }

  function think(fighter) {
    const rivals = state.fighters.filter((f) => f.code !== fighter.code);
    const far = (f) => Math.abs(f.x - fighter.x) + Math.abs(f.y - fighter.y) * 1.3 + random() * 30;
    fighter.target = rivals.map((f) => [far(f), f.id]).sort((a, b) => a[0] - b[0])[0]?.[1] || 0;
    fighter.think = between(1.2, 2.8);
  }

  function shoot(fighter, target) {
    fighter.cool = between(1.7, 2.8);
    const angle = Math.atan2(target.y - fighter.y, target.x - fighter.x);
    fx('shot', fighter.x + Math.cos(angle) * fighter.r * 1.7, fighter.y + Math.sin(angle) * fighter.r * 1.7, { x2: target.x, y2: target.y });
    fighter.vx -= Math.cos(angle) * 14;
    if (random() < .82) hurt(target, between(3, 6), fighter.x, fighter.code);
  }

  function move(f, dt) {
    f.cool -= dt;
    f.think -= dt;
    f.drop -= dt;
    f.shield = Math.max(0, f.shield - dt);
    const target = state.fighters.find((one) => one.id === f.target);
    if (state.phase === 'fight') {
      if (!target || f.think <= 0) think(f);
      else {
        const dx = target.x - f.x;
        const dy = target.y - f.y;
        f.aim = Math.atan2(dy, dx);
        if (Math.abs(dx) > 22) f.vx += Math.sign(dx) * 60 * dt;
        if (f.ground && dy < -12 && random() < dt * 2.2) f.vy = -between(84, 92);
        else if (f.ground && random() < dt * 1.1) f.vy = -(random() < .6 ? between(84, 92) : between(25, 55));
        if (dy > 12 && random() < dt * .8) f.drop = .35;
        if (f.cool <= 0 && Math.hypot(dx, dy) < 62) shoot(f, target);
      }
    } else if (f.ground && random() < dt * (state.phase === 'over' ? 3 : .5)) f.vy = -between(25, 45);
    const before = f.y + f.r;
    f.vy += GRAVITY * dt;
    f.vx *= 1 - Math.min(1, (f.ground ? 2.6 : .9) * dt);
    f.vx = clamp(f.vx, -70, 70);
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.ground = false;
    if (f.x < f.r || f.x > 100 - f.r) { f.x = clamp(f.x, f.r, 100 - f.r); f.vx *= -.6; }
    if (f.y < 38) { f.y = 38; f.vy = Math.max(0, f.vy); }
    const feet = f.y + f.r;
    const level = PLATFORMS.find(([from, to, y]) => f.drop <= 0 && f.vy >= 0 && f.x > from && f.x < to && before <= y + .01 && feet >= y)?.[2]
      ?? (feet >= FLOOR ? FLOOR : 0);
    if (level) { f.y = level - f.r; f.vy = f.vy > 45 ? -f.vy * .25 : 0; f.ground = true; }
  }

  /** Las bolas no se enciman. */
  function separate() {
    const list = state.fighters;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = [list[i], list[j]];
        const dx = b.x - a.x || .01;
        const dy = b.y - a.y;
        const gap = a.r + b.r - Math.hypot(dx, dy);
        if (gap <= 0) continue;
        const push = Math.sign(dx) * Math.min(gap / 2, .6);
        a.x = clamp(a.x - push, a.r, 100 - a.r);
        b.x = clamp(b.x + push, b.r, 100 - b.r);
      }
    }
  }

  /** Despegan de uno en uno, sin llenar el cielo: los que sobran esperan su turno, también en la batalla siguiente. */
  function launch(dt) {
    nextLaunch -= dt;
    const salvo = salvos[0];
    if (!salvo || nextLaunch > 0) return;
    state.rockets.push({ id: ++ids, code: salvo.code, owner: salvo.owner, x: between(5, 95), y: -8, left: 1.1, target: 0, angle: 90 });
    nextLaunch = ROCKET.every;
    salvo.count--;
    salvos = salvos.filter(({ count }) => count > 0);
  }

  function fly(rocket, dt) {
    rocket.left -= dt;
    let target = state.fighters.find((f) => f.id === rocket.target);
    if (!target) {
      // Va contra los rivales con más vida
      target = pick(state.fighters.filter((f) => f.code !== rocket.code).sort((a, b) => b.hp - a.hp).slice(0, 3));
      if (!target) return;
      rocket.target = target.id;
      rocket.left = Math.max(rocket.left, .5);
    }
    const k = Math.min(1, dt / Math.max(dt, rocket.left));
    const [dx, dy] = [(target.x - rocket.x) * k, (target.y - rocket.y) * k];
    rocket.angle = Math.round(Math.atan2(dy, dx) * 180 / Math.PI);
    rocket.x += dx;
    rocket.y += dy;
    if (rocket.left > 0) return;
    state.rockets = state.rockets.filter((one) => one !== rocket);
    fx('boom', target.x, target.y, { size: ROCKET.radius });
    const { x, y } = target;
    const before = state.fighters.reduce((sum, f) => sum + f.hp, 0);
    for (const f of [...state.fighters]) {
      if (f.code === rocket.code) continue;
      if (f === target) hurt(f, ROCKET.damage, x - 1, rocket.code);
      else if (Math.hypot(f.x - x, f.y - y) < ROCKET.radius) hurt(f, ROCKET.near, x, rocket.code);
    }
    rocket.owner.points += Math.max(0, Math.round(before - state.fighters.reduce((sum, f) => sum + f.hp, 0)));
  }

  lobby();

  return {
    state,
    wins,
    hpOf,
    chat(user, text) {
      const code = pickCountry(text);
      if (!code) return;
      const one = fan(user);
      const same = one.code === code;
      // Repetir el mismo país vuelve a confirmarlo, pero no en cada mensaje
      if (same && clock - one.told < PICK.again) return;
      one.code = code;
      one.told = clock;
      // Con mucho chat, cada persona sale una vez con su última elección
      picking = [...picking.filter((pick) => pick.fan !== one), { fan: one, name: one.name, code }].slice(-PICK.queue);
      if (same) return;
      on('join', { name: one.name, code });
    },
    gift,
    likes(user, count) {
      if (state.phase === 'over') return;
      const one = backer(user);
      one.taps += count;
      const hp = Math.floor(one.taps / LIKES_PER_HP);
      one.taps %= LIKES_PER_HP;
      if (!hp || !squad(one.code).length) return; // los likes curan, pero no reviven
      heal(one.code, hp);
      one.points += hp;
    },
    follow(user) {
      if (state.phase === 'over') return;
      const one = backer(user);
      for (const f of squad(one.code)) f.shield = SHIELD;
      toast(one.name, one.code, 'ESCUDO');
    },
    /** Empieza ya, o pasa a una batalla nueva. */
    skip() {
      if (state.phase === 'lobby') state.left = 0;
      else lobby();
    },
    clear() {
      fans.clear();
      wins.clear();
      waiting = [];
      picking = [];
      state.picks = [];
      salvos = [];
      state.toasts = [];
      lobby();
    },
    update(dt) {
      clock += dt;
      state.fx = state.fx.filter((one) => clock - one.at < .7);
      state.toasts = state.toasts.filter((one) => clock - one.at < 3.2);
      state.picks = state.picks.filter((one) => clock - one.at < PICK.lasts);
      nextPick -= dt;
      if (picking.length && nextPick <= 0 && state.phase !== 'over') { // con el ganador en pantalla no se verían
        const { name, code } = picking.shift();
        state.picks = [...state.picks, { id: ++ids, name, code, text: '', at: clock }].slice(-PICK.shown);
        nextPick = PICK.every;
      }
      const before = Math.ceil(state.left);
      state.left -= dt;
      for (const fighter of [...state.fighters]) if (fighter.hp > 0) move(fighter, dt);
      separate();
      if (state.phase === 'fight') launch(dt);
      if (state.phase === 'fight') for (const rocket of [...state.rockets]) if (state.phase === 'fight') fly(rocket, dt);
      if (state.phase === 'lobby') {
        if (Math.ceil(state.left) < before && state.left > 0 && before <= 4) on('tick');
        if (state.left <= 0) {
          Object.assign(state, { phase: 'fight', left: FIGHT });
          on('start');
          const ready = waiting;
          waiting = [];
          for (const args of ready) gift(...args);
        }
      } else if (state.phase === 'fight') {
        if (before > FURY && state.left <= FURY) on('fury');
        if (state.left <= 0) finish([...CODES].sort((a, b) => hpOf(b) - hpOf(a))[0]);
      } else if (state.left <= 0) lobby();
    },
  };
}
