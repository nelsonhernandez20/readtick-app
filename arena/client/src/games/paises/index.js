import '@fontsource/lilita-one/400.css';
import { giftById, giftsFor } from '../../../../shared/gifts.js';
import { gameById } from '../../../../shared/games.js';
import { isArenaViewer } from '../../apiRoot.js';
import { announce } from '../../arenaTts.js';
import { play } from '../bloques/sounds.js';
import { createBattle } from './battle.js';
import { CODES } from './teams.js';
import { createNarrator } from './narrator.js';
import { createView } from './view.js';

const LEVEL = { gift_small: ['heal', 1], gift_medium: ['squad', 10], gift_large: ['rocket', 100] };
const PHASES = ['lobby', 'fight', 'over'];
const round = (value) => Math.round(value * 10) / 10;

export function mount({ stage }) {
  const view = createView(stage);
  void document.fonts.load('20px "Lilita One"');
  const narrator = createNarrator(announce);
  let gifts = [];
  let scene = null;
  let span = .16; // segundos entre copias, medido al recibirlas
  let since = 0;
  let lastShot = 0;

  const battle = isArenaViewer() ? null : createBattle((type, data) => {
    narrator.on(type, data);
    if (type === 'tick' || type === 'start' || type === 'winner') play(type);
    if (type === 'heal' || type === 'squad' || type === 'revive' || type === 'rocket') play('gift');
    if (type === 'out') play('boom');
  });

  return {
    /** Milisegundos entre copias para Studio: allí se rellena el movimiento entre una y otra. */
    syncEvery: 150,
    handle(actionId, event) {
      if (actionId === 'chat') battle.chat(event, event.text);
      if (actionId === 'follow') battle.follow(event);
      if (LEVEL[actionId]) battle.gift(event, LEVEL[actionId][0], Math.max(LEVEL[actionId][1], event.diamonds || 0));
    },
    /** Recibe cada tanda de likes con su dueño, en vez de las acciones de 20 en 20. */
    likes: (event) => battle.likes(event, event.count),
    restart: () => battle.clear(),
    /** Acciones activas, en el orden en que se explican, con el regalo elegido en el panel. */
    setGifts(config, disabled) {
      const game = gameById('paises');
      const chosen = giftsFor(config, game);
      gifts = ['chat', 'gift_small', 'gift_medium', 'gift_large', 'likes', 'follow']
        .filter((action) => !disabled.has(action))
        .map((action) => [action, giftById(chosen[action])?.image || '', giftById(chosen[action])?.name || '']);
    },
    key(code) {
      if (code === 'KeyR') battle.skip();
    },
    resize: view.resize,
    update(dt) {
      battle.update(dt);
      narrator.update(dt);
      const { state, wins } = battle;
      const shot = state.fx.findLast((one) => one.kind === 'shot')?.id || 0;
      if (shot > lastShot) play('shot');
      lastShot = Math.max(lastShot, shot);
      // Arriba quién eligió país; los regalos, debajo. Tres avisos como mucho, para no tapar la pelea
      const toasts = [...state.picks, ...state.toasts.slice(state.picks.length > 1 ? -1 : -2)];
      scene = { ...state, toasts, gifts, wins: CODES.map((code) => wins.get(code) || 0) };
      view.draw(scene, dt);
    },
    exportSync: () => scene && {
      phase: PHASES.indexOf(scene.phase), left: round(scene.left), wins: scene.wins, gifts, result: scene.result,
      fighters: scene.fighters.map((f) => [f.id, f.code, round(f.x), round(f.y), f.hp, round(f.aim), f.small ? 1 : 0, f.shield > 0 ? 1 : 0]),
      rockets: scene.rockets.map((r) => [r.id, r.code, round(r.x), round(r.y), r.angle]),
      // Las copias van cada 150 ms: con las de los últimos 0,7 s no se pierde ninguna
      fx: scene.fx.slice(-40).map((e) => [e.id, e.kind, round(e.x), round(e.y), e.value || e.size || 0, ...(e.kind === 'shot' ? [round(e.x2), round(e.y2)] : [])]),
      toasts: scene.toasts.map(({ id, name, code, text }) => [id, name, code, text]),
    },
    importSync(next) {
      const before = new Map([...(scene?.fighters || []), ...(scene?.rockets || [])].map((one) => [one.id, one]));
      const from = (id, x, y) => {
        const old = before.get(id);
        const near = old && Math.hypot(old.x - x, old.y - y) < 30 ? old : { x, y };
        return { x: near.x, y: near.y, from: [near.x, near.y], to: [x, y] };
      };
      span += (Math.min(.5, Math.max(.1, since)) - span) * .2;
      since = 0;
      scene = {
        ...next,
        phase: PHASES[next.phase] || 'lobby',
        fighters: next.fighters.map(([id, code, x, y, hp, aim, small, shield]) => ({ id, code, hp, aim, small, shield, ...from(id, x, y) })),
        rockets: next.rockets.map(([id, code, x, y, angle]) => ({ id, code, angle, ...from(id, x, y) })),
        fx: next.fx.map(([id, kind, x, y, value, x2, y2]) => ({ id, kind, x, y, value, size: value, x2, y2 })),
        toasts: next.toasts.map(([id, name, code, text]) => ({ id, name: String(name), code, text })),
      };
    },
    /** Solo dibuja: las reglas las lleva el panel. */
    updateBroadcast(dt) {
      if (!scene) return;
      since += dt;
      const k = Math.min(1, since / (span * 1.15));
      for (const one of [...scene.fighters, ...scene.rockets]) {
        one.x = one.from[0] + (one.to[0] - one.from[0]) * k;
        one.y = one.from[1] + (one.to[1] - one.from[1]) * k;
      }
      scene.left = Math.max(0, scene.left - dt);
      view.draw(scene, dt);
    },
    destroy: () => view.destroy(),
    debug: () => ({ battle, scene }),
  };
}
