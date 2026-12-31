import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gameById } from '@/arena/shared/games.js';
import { GIFT_ACTIONS, giftById, giftsFor } from '@/arena/shared/gifts.js';
import { normalizeArenaUser } from '@/lib/arenaRoom';

export type ArenaConfig = {
  game: string;
  disabled: Record<string, string[]>;
  widgets: { gifters: boolean; likes: boolean };
  gifts: Record<string, Record<string, string>>;
  giftOnly: Record<string, boolean>;
};

const legacyFile = path.join(process.cwd(), 'arena/data/config.json');
const roomDir = path.join(process.cwd(), 'arena/data/rooms');
const globalRooms = globalThis as typeof globalThis & { __readtikArenaRooms?: Map<string, ArenaConfig> };
const rooms = globalRooms.__readtikArenaRooms ?? new Map<string, ArenaConfig>();
globalRooms.__readtikArenaRooms = rooms;

function blank(): ArenaConfig {
  return {
    game: 'castle',
    disabled: {},
    widgets: { gifters: true, likes: true },
    gifts: {},
    giftOnly: {},
  };
}

function apply(config: ArenaConfig, patch: Record<string, any> = {}) {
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

function readJson(file: string) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function roomConfig(user: string) {
  const key = normalizeArenaUser(user);
  if (!key) return blank();
  const existing = rooms.get(key);
  if (existing) return existing;
  const config = blank();
  apply(config, readJson(path.join(roomDir, `${key}.json`)) || readJson(legacyFile) || {});
  rooms.set(key, config);
  return config;
}

export function getArenaConfig(user: string) {
  return roomConfig(user);
}

export function setArenaConfig(user: string, patch: Record<string, any>) {
  const key = normalizeArenaUser(user);
  const config = roomConfig(key);
  if (!key) return config;
  apply(config, patch);
  mkdirSync(roomDir, { recursive: true });
  writeFileSync(path.join(roomDir, `${key}.json`), JSON.stringify(config, null, 2));
  return config;
}
