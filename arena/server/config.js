import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gameById } from '../shared/games.js';
import { GIFT_ACTIONS, giftById, giftsFor } from '../shared/gifts.js';

const file = fileURLToPath(new URL('../data/config.json', import.meta.url));
const config = { game: 'castle', disabled: {}, widgets: { gifters: true, likes: true }, gifts: {}, giftOnly: {} };

try {
  apply(JSON.parse(readFileSync(file, 'utf8')));
} catch { /* primera vez: valores por defecto */ }

/** Solo acepta juegos y acciones que existan en el catálogo. */
function apply(patch = {}) {
  if (gameById(patch.game)) config.game = patch.game;
  for (const [id, list] of Object.entries(patch.disabled || {})) {
    const game = gameById(id);
    if (game && Array.isArray(list)) config.disabled[id] = list.filter((a) => Object.hasOwn(game.actions, a));
  }
  for (const key of ['gifters', 'likes']) {
    if (typeof patch.widgets?.[key] === 'boolean') config.widgets[key] = patch.widgets[key];
  }
  for (const [id, map] of Object.entries(patch.gifts || {})) {
    const game = gameById(id);
    if (!game || !map || typeof map !== 'object') continue;
    const next = giftsFor(config, game);
    for (const action of GIFT_ACTIONS) {
      if (!game.actions[action] || !giftById(map[action])) continue;
      const previous = next[action];
      // Un regalo no puede disparar dos acciones del mismo juego: si ya estaba en otra, se intercambian.
      for (const other of GIFT_ACTIONS) {
        if (other !== action && next[other] === map[action]) next[other] = previous || next[other];
      }
      next[action] = map[action];
    }
    config.gifts[id] = next;
  }
  for (const [id, only] of Object.entries(patch.giftOnly || {})) {
    if (gameById(id) && typeof only === 'boolean') config.giftOnly[id] = only;
  }
}

export const getConfig = () => config;

export function setConfig(patch) {
  apply(patch);
  mkdirSync(fileURLToPath(new URL('../data/', import.meta.url)), { recursive: true });
  writeFileSync(file, JSON.stringify(config, null, 2));
  return config;
}
