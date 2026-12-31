import { announce } from '../../arenaTts.js';
import { arenaUser, isArenaViewer } from '../../apiRoot.js';
import { createCamera } from './camera.js';
import { createHistory } from './history.js';
import { coinsFor, shownGifts } from './gifts.js';
import { createHud } from './hud.js';
import { createNarrator } from './narrator.js';
import { createRace, EVENTS } from './race.js';
import { play } from './sounds.js';
import { createView } from './view.js';
import '@fontsource/lilita-one/400.css';
import './bloques.css';

const KINDS = ['run', 'idle', 'jump', 'stun', 'cheer', 'float', 'dragon', 'rocket', 'galaxy'];
const COLORS = ['#ff5b6e', '#38bdf8', '#5dff8b', '#ffe14d', '#f0abfc'];
const round = (value, step = 100) => Math.round(value * step) / step;

export function mount({ stage }) {
  const viewer = isArenaViewer();
  const view = createView(stage);
  const hud = createHud(stage);
  // Los nombres se pintan en un canvas: la letra tiene que estar cargada antes
  void document.fonts.load('20px "Lilita One"');
  const history = createHistory(arenaUser());
  const director = createCamera();
  const narrator = createNarrator(announce);
  let scene = null;
  let cam = null;

  const race = viewer ? null : createRace((type, data) => {
    narrator.on(type, data);
    if (type === 'tick' || type === 'start' || type === 'winner') play(type);
    if (type === 'join') {
      hud.arrive(data.r.name);
      hud.note(data.r.name, '¡ENTRÓ A CORRER!', COLORS[data.r.seed % COLORS.length]);
    }
    if (type === 'follow') hud.note('+1 SEGUIDOR', data.r.name, '#f0abfc');
    if (type === 'taps') hud.note(`¡${data.mark} TAPS!`, data.r.name, '#ff8ac4');
    if (type === 'event') { play('event'); hud.note(data.name, '', '#ffe14d'); }
    if (type === 'frenzy') { play('event'); hud.note('¡FRENESÍ!', 'todos a toda velocidad', '#ff8a1f'); }
    if (type === 'gift') {
      play('gift');
      hud.note(data.power.name, data.saved ? `${data.r.name} · para la salida` : data.r.name, data.power.color);
      if (!data.saved) director.focus(data.r);
    }
    if (type === 'finish') history.race(data.results);
  }, Math.floor(Math.random() * 6));

  let span = .16; // segundos entre copias, medido al recibirlas
  let since = 0;

  return {
    /** Milisegundos entre copias para Studio: allí se rellena el movimiento entre una y otra. */
    syncEvery: 150,
    /** Aquí manda el valor del regalo, no solo su nivel: hay diez poderes. */
    handle(actionId, event) {
      if (actionId === 'join') race.join(event);
      if (actionId === 'chat') race.chat(event, event.text);
      if (actionId === 'follow') race.follow(event);
      if (actionId.startsWith('gift_')) {
        history.gift(event.uniqueId, event.nickname, event.diamonds);
        race.gift(event, coinsFor(actionId, event));
      }
    },
    /** Recibe cada tanda de likes con su dueño, en vez de las acciones de 20 en 20. */
    likes: (event) => race.tap(event, event.count),
    restart: () => race.clear(),
    /** Regalos que se enseñan, según lo elegido en el panel. */
    setGifts: (config, disabled) => hud.setGifts(shownGifts(config, disabled)),
    key(code) {
      if (code === 'KeyR') race.skip();
      if (code === 'KeyE' && race.state.phase === 'race' && !race.state.event) {
        const ids = Object.keys(EVENTS);
        race.startEvent(ids[Math.floor(Math.random() * ids.length)]);
      }
    },
    resize: view.resize,
    update(dt) {
      race.update(dt);
      narrator.update(dt);
      cam = director.update(race, dt);
      scene = race.scene();
      hud.update(race, history, dt);
      view.draw(scene, cam, dt);
    },
    exportSync: () => scene && {
      ...scene,
      time: round(scene.time),
      ufo: scene.ufo?.map((v) => round(v)),
      cam: cam.map((v) => round(v)),
      items: scene.items.map((i) => [i.id, i.kind, round(i.x), round(i.y), round(i.z), round(i.left), round(i.dead)]),
      runners: scene.runners.map((r) => [r.id, r.name, r.seed, r.team, round(r.x), round(r.y), round(r.z), round(r.turn), round(r.scale), KINDS.indexOf(r.kind), r.fast ? 1 : 0, r.bubble, r.tag]),
    },
    importSync(next) {
      const before = new Map(scene?.runners.map((r) => [r.id, r]));
      const same = scene && scene.track === next.track && scene.phase === next.phase;
      const jump = !cam || !same || Math.hypot(next.cam[0] - cam[0], next.cam[2] - cam[2]) > 6;
      if (jump) cam = [...next.cam];
      span += (Math.min(.5, Math.max(.1, since)) - span) * .2;
      since = 0;
      scene = {
        ...next,
        goal: next.cam,
        start: [...cam],
        items: next.items.map(([id, kind, x, y, z, left, dead]) => ({ id, kind, x, y, z, left, dead })),
        runners: next.runners.map(([id, name, seed, team, x, y, z, turn, scale, kind, fast, bubble, tag], i) => {
          const old = same && before.get(id);
          const near = old && Math.hypot(old.x - x, old.z - z) < 5;
          return {
            id: String(id), name: String(name), seed, team, rank: i + 1, scale, turn, kind: KINDS[kind] || 'run', fast: Boolean(fast), bubble, tag,
            x: near ? old.x : x, y: near ? old.y : y, z: near ? old.z : z, from: near ? [old.x, old.y, old.z] : [x, y, z], to: [x, y, z],
          };
        }),
      };
    },
    /** Solo dibuja: las reglas las lleva el panel. */
    updateBroadcast(dt) {
      if (!scene) return;
      // A velocidad constante de una copia a la siguiente, con margen por si llega tarde
      since += dt;
      const k = Math.min(1, since / (span * 1.15));
      const mix = (from, to) => from + (to - from) * k;
      for (const r of scene.runners) [r.x, r.y, r.z] = r.to.map((to, i) => mix(r.from[i], to));
      for (const item of scene.items) if (!item.dead) item.left -= dt;
      cam = scene.goal.map((to, i) => mix(scene.start[i], to));
      scene.time += dt;
      view.draw(scene, cam, dt);
    },
    destroy: () => view.destroy(),
    debug: () => ({ race, view, scene, cam, director }),
  };
}
