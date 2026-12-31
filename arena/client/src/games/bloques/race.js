// Reglas de la carrera. No dibuja nada: `scene()` describe lo que se ve y view.js lo pinta.
import { HALF, LENGTH, TRACKS, createPath, obstaclesFor, zoneAt } from './tracks.js';

export const MAX_RUNNERS = 100;
export const FRENZY = 3000; // likes entre todos
export const LIKES_BOOST = 50; // likes de una persona para un acelerón
const LOBBY = 15;
const PODIUM = 14;
const FILL = 8; // con menos gente se completa con robots
const IDLE = 600; // segundos sin participar antes de dejar el sitio
const PACE = 3.7;

/** Poder según las monedas del regalo. */
export const POWERS = [
  { id: 'turbo', cost: 1, name: 'TURBO', info: 'acelerón', color: '#ff5b6e' },
  { id: 'jump', cost: 5, name: 'SALTO', info: 'pasas por encima', color: '#4ade80' },
  { id: 'super', cost: 10, name: 'SÚPER TURBO', info: 'mucho más rápido', color: '#fb923c' },
  { id: 'superjump', cost: 15, name: 'SÚPER SALTO', info: 'más alto y más lejos', color: '#a3e635' },
  { id: 'giant', cost: 30, name: 'GIGANTE', info: 'creces y empujas', color: '#fde047' },
  { id: 'bolt', cost: 100, name: 'RAYO', info: 'frenas a los demás', color: '#38bdf8' },
  { id: 'rocket', cost: 200, name: 'COHETE', info: 'sales volando', color: '#f8fafc' },
  { id: 'dragon', cost: 500, name: 'MINI DRAGÓN', info: 'vuelas montado en él', color: '#f472b6' },
  { id: 'galaxy', cost: 1000, name: 'GALAXIA', info: 'salto al hiperespacio', color: '#a78bfa' },
  { id: 'meteors', cost: 2000, name: 'METEOROS', info: 'caen sobre los demás', color: '#f87171' },
];
export const powerFor = (coins) => POWERS.findLast((power) => coins >= power.cost) || POWERS[0];

export const EVENTS = {
  moon: { name: 'GRAVEDAD DE LUNA', time: 9 },
  ufo: { name: 'OVNI', time: 6 },
  blocks: { name: 'LLUVIA DE BLOQUES', time: 9 },
  quake: { name: 'TEMBLOR', time: 7 },
  boxes: { name: 'CAJAS SORPRESA', time: 11 },
  tiny: { name: 'TODOS CHIQUITOS', time: 9 },
};

const BOTS = ['Robi', 'Tuerca', 'Pixel', 'Chispa', 'Bloquín', 'Turbina', 'Cubo', 'Rayita'];
const hash = (text) => [...String(text)].reduce((sum, ch) => (Math.imul(sum, 31) + ch.codePointAt(0)) >>> 0, 7);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const shuffled = (list) => list.map((item) => [Math.random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item);

/** `on(tipo, datos)` avisa de lo que pasa, para la voz y los carteles. */
export function createRace(on = () => {}, first = 0) {
  const runners = new Map();
  let round = first;
  let phase = 'lobby';
  let clock = LOBBY;
  let time = 0;
  let likes = 0;
  let frenzy = 0;
  let event = null; // { id, left }
  let nextEvent = 0;
  let bag = [];
  let items = []; // cajas, bloques y meteoros de la pista
  let itemId = 0;
  let bolt = 0;
  let zone = 0;
  let results = [];
  let closing = 0;
  let ufo = null;
  let ending = false;
  let order = [];
  let path;
  let obstacles;

  const track = () => round % TRACKS.length;
  const team = () => round % 2 === 1; // una carrera libre y otra por equipos
  const people = () => [...runners.values()].filter((r) => !r.bot);

  function add(id, name, bot = false) {
    const seed = hash(id);
    const runner = {
      id, name, bot, seed, team: seed % 2, seen: time, taps: 0, pending: 0, saved: [], head: 0,
      s: 0, x: 0, lane: 0, y: 0, vy: 0, push: 0, pace: 1, wander: 0, stun: 0, safe: 0, scale: 1,
      turbo: 0, turboV: 0, giant: 0, slow: 0, fly: 0, flyV: 0, ride: '', beam: 0,
      place: 0, bubble: '', bubbleT: 0, tag: '', tagT: 0, talked: -9,
    };
    runners.set(id, runner);
    return runner;
  }

  /** Coloca a todos en la parrilla, unos detrás de otros. */
  function grid() {
    shuffled([...runners.values()]).forEach((r, i) => {
      Object.assign(r, {
        s: -1.4 - Math.floor(i / 9) * 1.25, x: ((i % 9) - 4) * 1.12 + (Math.random() - .5) * .3, y: 0, vy: 0, push: 0, stun: 0,
        safe: 0, scale: 1, turbo: 0, giant: 0, slow: 0, fly: 0, ride: '', beam: 0, place: 0, pace: 1, wander: Math.random() * 3,
      });
      r.lane = r.x;
    });
  }

  function balance() {
    const real = people().length;
    const bots = [...runners.values()].filter((r) => r.bot);
    for (const bot of bots.slice(Math.max(0, FILL - real))) runners.delete(bot.id);
    for (let i = bots.length; i < FILL - real; i++) {
      const free = BOTS.find((name) => !runners.has(`bot-${name}`));
      add(`bot-${free}`, `🤖 ${free}`, true);
    }
  }

  function lobby() {
    phase = 'lobby';
    clock = LOBBY;
    ending = false;
    items = [];
    event = null;
    ufo = null;
    frenzy = bolt = closing = zone = 0;
    path = createPath(TRACKS[track()]);
    obstacles = obstaclesFor(track());
    for (const r of people()) if (time - r.seen > IDLE) runners.delete(r.id);
    balance();
    grid();
    rank();
    on('lobby', { track: TRACKS[track()], team: team() });
  }

  function start() {
    phase = 'race';
    clock = 0;
    nextEvent = 9;
    results = [];
    on('start', { team: team() });
    for (const r of runners.values()) {
      r.push = Math.min(7, r.head);
      r.head = 0;
      for (const power of r.saved.splice(0, 3)) activate(r, power);
      r.saved = [];
    }
  }

  function rank() {
    order = [...runners.values()].sort((a, b) => (a.place || 1e9) - (b.place || 1e9) || b.s - a.s);
  }

  /** Los diez primeros suman 10, 9, 8... a su equipo. */
  function teamScore() {
    const score = [0, 0];
    order.slice(0, 10).forEach((r, i) => { score[r.team] += 10 - i; });
    return score;
  }

  function finish() {
    phase = 'podium';
    clock = PODIUM;
    event = null;
    items = [];
    ufo = null;
    frenzy = 0;
    rank();
    results = order.map((r, i) => ({ id: r.id, name: r.name, bot: r.bot, team: r.team, place: i + 1, points: Math.max(0, 10 - i), taps: r.taps }));
    const score = teamScore();
    order.forEach((r, i) => { Object.assign(r, { place: i + 1, y: 0, vy: 0, stun: 0, giant: 0, fly: 0, ride: '', scale: 1, turbo: 0 }); });
    on('finish', { results, team: team() ? score : null });
  }

  function say(r, tag) {
    r.tag = tag;
    r.tagT = 1.6;
  }

  function hit(r, word, seconds = .9) {
    if (r.safe > 0 || r.fly > 0 || r.giant > 0 || r.place) return false;
    r.stun = seconds;
    r.safe = seconds + 1.6;
    r.push = 0;
    r.vy = 3.4;
    say(r, word);
    return true;
  }

  function boost(r, seconds, speed) {
    r.turbo = Math.max(r.turbo, seconds);
    r.turboV = Math.max(r.turbo > 0 ? r.turboV : 0, speed);
  }

  function activate(r, id) {
    const others = [...runners.values()].filter((other) => other !== r && !other.place);
    if (id === 'turbo') boost(r, 2.4, 4.5);
    if (id === 'super') boost(r, 4, 7);
    if (id === 'jump') { r.vy = 9; boost(r, 1.5, 5); r.safe = Math.max(r.safe, 1.6); }
    if (id === 'superjump') { r.vy = 13; boost(r, 2.3, 9); r.safe = Math.max(r.safe, 2.4); }
    if (id === 'giant') { r.giant = 8; boost(r, 8, 2.6); }
    if (id === 'bolt') { bolt = .7; for (const other of others) if (!other.fly) { other.slow = 4; say(other, '¡ZAP!'); } boost(r, 4, 3); }
    if (id === 'rocket') Object.assign(r, { fly: 4, flyV: 12, ride: 'rocket' });
    if (id === 'dragon') Object.assign(r, { fly: 6, flyV: 13, ride: 'dragon' });
    if (id === 'galaxy') Object.assign(r, { fly: 2.4, flyV: 42, ride: 'galaxy' });
    if (id === 'meteors') {
      boost(r, 9, 7);
      others.sort((a, b) => b.s - a.s).slice(0, 24).forEach((other, i) => drop('meteor', other.s + 3.5, other.x, .5 + i * .13));
    }
    r.stun = 0;
  }

  function drop(kind, s, x, delay) {
    items.push({ id: ++itemId, kind, s: clamp(s, 2, LENGTH - 6), x: clamp(x, -HALF + .7, HALF - .7), left: delay + 1.1, dead: 0 });
  }

  function join(user, announce = true) {
    let r = runners.get(user.uniqueId);
    if (r) {
      r.seen = time;
      return r;
    }
    if (people().length >= MAX_RUNNERS) {
      const oldest = people().sort((a, b) => a.seen - b.seen)[0];
      if (time - oldest.seen < 90) return null;
      runners.delete(oldest.id);
    }
    r = add(user.uniqueId, user.nickname);
    if (phase === 'lobby') {
      balance();
      grid();
    } else if (phase === 'race') {
      // Llega tarde: sale con el grupo de atrás, no desde el principio
      const running = [...runners.values()].filter((other) => other !== r && !other.place).sort((a, b) => a.s - b.s);
      r.s = clamp((running[Math.floor(running.length * .3)]?.s ?? 0) - 1, 0, LENGTH - 25);
      r.x = r.lane = (Math.random() - .5) * HALF * 1.5;
      r.vy = 5;
      say(r, '¡ENTRÓ!');
    } else {
      r.place = runners.size;
    }
    rank();
    if (announce) on('join', { r });
    return r;
  }

  function chat(user, text) {
    const r = join(user);
    if (!r) return;
    r.bubble = text.length > 26 ? `${text.slice(0, 25)}…` : text;
    r.bubbleT = 4;
    const plain = text.toLowerCase();
    if (/\brojos?\b/.test(plain)) r.team = 0;
    else if (/\bazul(es)?\b/.test(plain)) r.team = 1;
    // Un empujón por segundo como mucho; una palabra entera empuja más que una letra
    if (time - r.talked < 1) return;
    r.talked = time;
    const force = /\p{L}{3,}/u.test(text) ? 1.6 : .9;
    if (phase === 'race') r.push = Math.min(9, r.push + force);
    else r.head = Math.min(7, r.head + force);
  }

  function tap(user, count) {
    const r = join(user);
    if (r) {
      const before = r.taps;
      r.taps += count;
      r.pending += count;
      const mark = [50, 100, 200, 300, 500, 1000, 2000, 5000].findLast((n) => before < n && r.taps >= n);
      if (mark) on('taps', { r, mark });
      if (r.pending >= LIKES_BOOST) {
        r.pending %= LIKES_BOOST;
        if (phase === 'race' && !r.place) { boost(r, 2, 4); say(r, '¡VAMOS!'); } else r.head = Math.min(7, r.head + 2);
      }
    }
    likes += count;
    if (likes >= FRENZY && phase === 'race') {
      likes %= FRENZY;
      frenzy = 9;
      on('frenzy', {});
    }
  }

  function gift(user, coins) {
    const r = join(user, false);
    if (!r) return;
    const power = powerFor(coins);
    if (phase === 'race' && !r.place) activate(r, power.id);
    else if (r.saved.length < 3) r.saved.push(power.id);
    on('gift', { r, power, saved: phase !== 'race' || Boolean(r.place) });
  }

  function follow(user) {
    const r = join(user, false);
    if (!r) return;
    if (phase === 'race' && !r.place) boost(r, 3, 4);
    else r.head = Math.min(7, r.head + 3);
    on('follow', { r });
  }

  function startEvent(id) {
    event = { id, left: EVENTS[id].time };
    bag = bag.filter((other) => other !== id);
    const running = order.filter((r) => !r.place);
    const front = running[0]?.s ?? 0;
    if (id === 'boxes') {
      for (let i = 0; i < 12; i++) {
        const s = running[Math.floor((i / 12) * running.length)].s + 10 + Math.random() * 16;
        if (s < LENGTH - 6) items.push({ id: ++itemId, kind: 'box', s, x: (Math.random() - .5) * HALF * 1.7, left: 14, dead: 0 });
      }
    }
    if (id === 'ufo') {
      const last = running.at(-1);
      if (last) ufo = { r: last, from: last.s, to: Math.max(last.s + 12, front - 8), t: 0 };
    }
    if (id === 'moon') for (const r of running) if (!r.fly) r.vy = 5;
    on('event', { id, ...EVENTS[id] });
  }

  function stepRace(dt) {
    clock += dt;
    rank();
    const running = order.filter((r) => !r.place);
    const lead = order[0];
    const front = running[0]?.s ?? LENGTH;

    if (frenzy > 0) frenzy -= dt;
    if (event) {
      if ((event.left -= dt) <= 0) {
        event = null;
        nextEvent = clock + 5 + Math.random() * 4;
      } else if (event.id === 'blocks' && event.left > 1.5 && Math.random() < dt * 5 && running.length) {
        const near = running[Math.floor(Math.random() * running.length)];
        drop('block', near.s + 4 + Math.random() * 6, (Math.random() - .5) * HALF * 2, 0);
      }
    } else if (clock >= nextEvent && front < LENGTH * .88 && running.length) {
      if (!bag.length) bag = shuffled(Object.keys(EVENTS));
      startEvent(bag.pop());
    }

    const now = zoneAt(front);
    if (now > zone && running.length) {
      zone = now;
      on('zone', { zone: TRACKS[track()].zones[zone] });
    }
    if (!ending && front > LENGTH * .9) {
      ending = true;
      on('last', {});
    }

    if (ufo) {
      ufo.t += dt / 4.5;
      const k = clamp((ufo.t - .2) / .6, 0, 1);
      if (ufo.r.place || !runners.has(ufo.r.id) || ufo.t >= 1) {
        ufo.r.beam = 0;
        ufo = null;
      } else {
        ufo.r.beam = Math.sin(clamp((ufo.t - .05) / .9, 0, 1) * Math.PI) * 3.4;
        ufo.r.s = ufo.from + (ufo.to - ufo.from) * k * k * (3 - 2 * k);
        ufo.r.safe = 1;
      }
    }

    for (const item of items) {
      if (item.dead) { item.dead -= dt; continue; }
      item.left -= dt;
      if (item.kind === 'box') {
        const taker = running.find((r) => r.beam <= 0 && Math.abs(r.s - item.s) < .9 && Math.abs(r.x - item.x) < 1 && r.y < 1.6);
        if (taker) {
          boost(taker, 2.2, 5.5);
          say(taker, '¡CAJA!');
          item.dead = .01;
        } else if (item.left <= 0) item.dead = .01;
      } else if (item.left <= 0) {
        const reach = item.kind === 'meteor' ? 1.9 : 1.3;
        for (const r of running) {
          if (Math.hypot(r.s - item.s, r.x - item.x) < reach * (item.kind === 'meteor' ? 1 : .9)) hit(r, item.kind === 'meteor' ? '¡BOOM!' : '¡AUCH!', item.kind === 'meteor' ? 2 : 1.1);
        }
        item.dead = .7;
      }
    }
    items = items.filter((item) => !(item.dead < 0) && !(item.kind === 'box' && item.dead));

    const middle = running[running.length >> 1]?.s ?? 0;
    const gravity = event?.id === 'moon' ? 6 : 22;
    for (const r of running) {
      if ((r.wander -= dt) <= 0) {
        r.wander = 1.5 + Math.random() * 2;
        r.pace = .88 + Math.random() * .24;
        r.lane = clamp(r.lane + (Math.random() - .5) * 5, -HALF + .7, HALF - .7);
        if (event?.id === 'moon' && r.y <= 0 && !r.stun) r.vy = 4 + Math.random() * 2;
      }
      for (const key of ['turbo', 'giant', 'slow', 'fly', 'stun', 'safe']) if (r[key] > 0) r[key] = Math.max(0, r[key] - dt);
      if (!r.fly) r.ride = '';
      if (r === ufo?.r) continue;

      let speed = PACE * r.pace;
      // Goma elástica suave: el grupo no se rompe, pero quien participa saca ventaja
      speed += clamp((middle - r.s) * .035, -.45, .9);
      const used = Math.min(r.push, dt * 4.5);
      r.push -= used;
      if (r.turbo > 0) speed += r.turboV; else r.turboV = 0;
      if (frenzy > 0) speed += 3;
      if (event?.id === 'quake') speed *= .72;
      if (event?.id === 'tiny' && !r.giant) speed *= .9;
      if (r.slow > 0) speed *= .45;
      if (r.fly > 0) speed = r.flyV;
      const before = r.s;
      if (r.stun <= 0) r.s += speed * dt + used;
      r.v = speed;

      for (const o of obstacles) {
        // Unos saltan a tiempo y otros se lo comen
        if (before < o.s - 1.5 && r.s >= o.s - 1.5 && r.y <= 0 && Math.random() < .78) r.vy = 6.5;
        if (before < o.s && r.s >= o.s && r.y < .7) hit(r, Math.random() < .5 ? '¡ZAS!' : '¡AUCH!');
      }

      if (r.fly > 0) {
        r.y += ((r.ride === 'galaxy' ? 2 : 2.6) - r.y) * Math.min(1, dt * 5);
        r.vy = 0;
      } else if (r.y > 0 || r.vy > 0) {
        r.vy -= gravity * dt;
        r.y = Math.max(0, r.y + r.vy * dt);
        if (!r.y) r.vy = 0;
      }
      const size = r.giant > 0 ? 2.3 : event?.id === 'tiny' ? .5 : 1;
      r.scale += (size - r.scale) * Math.min(1, dt * 6);
      r.x += clamp(r.lane - r.x, -1.4 * dt, 1.4 * dt);
    }

    // No se atraviesan; los gigantes apartan a los demás
    for (let i = 0; i < running.length; i++) {
      for (let j = i + 1; j < running.length && running[i].s - running[j].s < 2; j++) {
        const a = running[i];
        const b = running[j];
        const room = .42 * (a.scale + b.scale);
        const ds = a.s - b.s;
        const dx = a.x - b.x || .01;
        const gap = Math.hypot(ds, dx);
        if (gap >= room || a.y > 1.2 || b.y > 1.2) continue;
        const move = Math.min((room - gap) * 5, 4) * dt * Math.sign(dx);
        a.x = clamp(a.x + move / a.scale, -HALF + .5, HALF - .5);
        b.x = clamp(b.x - move / b.scale, -HALF + .5, HALF - .5);
        if (a.giant && !b.giant && ds < room) hit(b, '¡EPA!', .5);
        if (b.giant && !a.giant && ds < room) hit(a, '¡EPA!', .5);
      }
    }

    let arrived = order.filter((r) => r.place).length;
    for (const r of running.sort((a, b) => b.s - a.s)) {
      if (r.s < LENGTH) continue;
      r.place = ++arrived;
      Object.assign(r, { fly: 0, ride: '', stun: 0 });
      if (r.place === 1) {
        closing = 9;
        on('winner', { r });
      }
    }
    if (closing > 0 && ((closing -= dt) <= 0 || arrived === runners.size)) finish();
    return lead;
  }

  /** Los que ya llegaron se quedan celebrando al otro lado de la meta. */
  function settle(dt) {
    for (const r of runners.values()) {
      if (r.bubbleT > 0 && (r.bubbleT -= dt) <= 0) r.bubble = '';
      if (r.tagT > 0 && (r.tagT -= dt) <= 0) r.tag = '';
      if (phase === 'race' && r.place) {
        const spot = LENGTH + 4 + (r.place % 7) * 1.1;
        r.s += clamp(spot - r.s, 0, 4 * dt);
        r.y = r.s >= spot - .1 ? Math.abs(Math.sin(time * 6 + r.seed)) * .5 : Math.max(0, r.y - 4 * dt);
        r.scale += (1 - r.scale) * Math.min(1, dt * 6);
      }
    }
    if (bolt > 0) bolt -= dt;
  }

  /** Dónde está cada muñeco: [x, y, z, giro, tamaño, pose] */
  function pose(r, i) {
    if (phase === 'podium') {
      const place = r.place;
      if (place <= 3) {
        const p = path.at(LENGTH + 17, [0, -2.3, 2.3][place - 1]);
        const top = [1.9, 1.25, .85][place - 1];
        return [p.x, top + Math.abs(Math.sin(time * (place === 1 ? 5 : 4) + place)) * (place === 1 ? .9 : .4), p.z, Math.PI, 1.1, 'cheer'];
      }
      const n = place - 4;
      const p = path.at(LENGTH + 20 + Math.floor(n / 11) * 1.2, ((n % 11) - 5) * 1.05);
      return [p.x, p.y + Math.floor(n / 11) * .35 + Math.max(0, Math.sin(time * 6 + r.seed)) * .3, p.z, Math.PI, 1, 'cheer'];
    }
    const p = path.at(r.s, r.x);
    const angle = Math.atan2(p.dx, p.dz);
    if (phase === 'lobby') return [p.x, p.y + (r.bubbleT > 3 ? Math.abs(Math.sin(time * 9)) * .5 : 0), p.z, 0, 1, 'idle'];
    const kind = r.place ? 'cheer' : r.stun > 0 ? 'stun' : r.beam > 0 ? 'float' : r.ride || (r.y > .15 ? 'jump' : 'run');
    return [p.x, p.y + r.y + Math.max(0, r.beam), p.z, r.place ? Math.PI : angle, r.scale, kind, i];
  }

  lobby();

  return {
    chat, tap, gift, follow, join: (user) => join(user),
    update(dt) {
      time += dt;
      settle(dt);
      if (phase === 'race') stepRace(dt);
      else {
        const before = Math.ceil(clock);
        clock -= dt;
        if (phase === 'lobby') {
          if (Math.ceil(clock) < before && clock > 0 && clock < 4) on('tick', { left: Math.ceil(clock) });
          if (clock <= 0) start();
        } else if (clock <= 0) {
          round++;
          lobby();
        }
      }
    },
    /** Pasa a la siguiente fase: de la espera a la carrera, o de la carrera a otra nueva. */
    skip() {
      if (phase === 'lobby') clock = Math.min(clock, 3.5);
      else {
        round++;
        lobby();
      }
    },
    clear() {
      runners.clear();
      likes = 0;
      lobby();
    },
    startEvent,
    get path() { return path; },
    get state() {
      return { phase, clock, time, track: track(), team: team(), likes, frenzy, event, zone, order, results, runners, people: people().length, score: teamScore(), closing };
    },
    /** Lo que se ve, listo para dibujar y para mandarlo a TikTok Studio. */
    scene() {
      return {
        track: track(), phase, team: team(), time, bolt: bolt > 0, quake: event?.id === 'quake', frenzy: frenzy > 0,
        ufo: ufo ? (() => { const p = path.at(ufo.r.s, ufo.r.x); return [p.x, p.y + 7.5, p.z]; })() : null,
        runners: order.map((r, i) => {
          const [x, y, z, turn, scale, kind] = pose(r, i);
          return {
            id: r.id, name: r.name, seed: r.seed, team: r.team, rank: i + 1, x, y, z, turn, scale, kind,
            ground: phase === 'race' ? path.ground(z) : 0,
            fast: phase === 'race' && (r.turbo > 0 || r.fly > 0 || frenzy > 0), bubble: r.bubble, tag: r.tag,
          };
        }),
        items: items.map(({ id, kind, s, x, left, dead }) => {
          const p = path.at(s, x);
          return { id, kind, x: p.x, y: p.y, z: p.z, left, dead };
        }),
      };
    },
  };
}
