import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gameById } from '@/arena/shared/games.js';
import { GIFT_ACTIONS, giftById, giftsFor } from '@/arena/shared/gifts.js';

type ArenaConfig = {
  game: string;
  disabled: Record<string, string[]>;
  widgets: { gifters: boolean; likes: boolean };
  gifts: Record<string, Record<string, string>>;
  giftOnly: Record<string, boolean>;
};

const file = path.join(process.cwd(), 'arena/data/config.json');
const globalConfig = globalThis as typeof globalThis & { __readtikArenaConfig?: ArenaConfig };
const config: ArenaConfig = globalConfig.__readtikArenaConfig ?? {
  game: 'castle',
  disabled: {},
  widgets: { gifters: true, likes: true },
  gifts: {},
  giftOnly: {},
};
globalConfig.__readtikArenaConfig = config;

function apply(patch: Record<string, any> = {}) {
  if (gameById(patch.game)) config.game = patch.game;
  for (const [id, list] of Object.entries(patch.disabled || {})) {
    const game = gameById(id);
    if (game && Array.isArray(list)) {
      config.disabled[id] = list.filter((action) => Object.hasOwn(game.actions, action));
    }
  }
  for (const key of ['gifters', 'likes'] as const) {
    if (typeof patch.widgets?.[key] === 'boolean') config.widgets[key] = patch.widgets[key];
  }
  for (const [id, map] of Object.entries(patch.gifts || {})) {
    const game = gameById(id);
    if (!game || !map || typeof map !== 'object') continue;
    const next = giftsFor(config, game) as Record<string, string>;
    for (const action of GIFT_ACTIONS) {
      if (!Object.hasOwn(game.actions, action) || !giftById((map as Record<string, string>)[action])) continue;
      const previous = next[action];
      for (const other of GIFT_ACTIONS) {
        if (other !== action && next[other] === (map as Record<string, string>)[action]) {
          next[other] = previous || next[other];
        }
      }
      next[action] = (map as Record<string, string>)[action];
    }
    config.gifts[id] = next;
  }
  for (const [id, only] of Object.entries(patch.giftOnly || {})) {
    if (gameById(id) && typeof only === 'boolean') config.giftOnly[id] = only;
  }
}

if (!globalConfig.__readtikArenaConfig || globalConfig.__readtikArenaConfig === config) {
  try {
    apply(JSON.parse(readFileSync(file, 'utf8')));
  } catch {
    // primera vez: valores por defecto
  }
}

export function getArenaConfig() {
  return config;
}

export function setArenaConfig(patch: Record<string, any>) {
  apply(patch);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(config, null, 2));
  return config;
}
