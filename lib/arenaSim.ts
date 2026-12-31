import { giftById, giftsFor } from '@/arena/shared/gifts.js';
import { gameById } from '@/arena/shared/games.js';
import { WORDS } from '@/arena/shared/words.js';
import { FLAGS } from '@/arena/shared/flags.js';
import { getArenaConfig } from '@/lib/arenaConfig';

const TIERS = {
  medium: Number(process.env.GIFT_MEDIUM_DIAMONDS) || 10,
  large: Number(process.env.GIFT_LARGE_DIAMONDS) || 100,
};

const NAMES = ['Ana', 'Carlos', 'Lucía', 'Mateo', 'Sofía', 'Diego', 'Valen', 'Tomás', 'Camila', 'Andrés', 'Vale', 'Luis'];
const GIFTS = {
  gift_small: { giftName: 'Rosa', diamondCount: 1, giftId: 'rosa' },
  gift_medium: { giftName: 'Perfume', diamondCount: TIERS.medium, giftId: 'perfume' },
  gift_large: { giftName: 'León', diamondCount: TIERS.large, giftId: 'leon' },
};
const CHAT = [
  'rojo', 'azul', 'hola!', 'vamos', 'pasar',
  'a', 'b', 'c', 'd', '1', '2', '3', '4', '5',
  ...Object.values(WORDS as Record<string, string[]>).flat(),
  ...(FLAGS as { name: string }[]).map((flag) => flag.name),
];
const WEIGHTS: Record<string, number> = { chat: 45, likes: 25, join: 14, gift_small: 10, follow: 4, gift_medium: 1.5, gift_large: 0.5 };

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

function giftFor(kind: string, room: string) {
  const config = getArenaConfig(room);
  const game = gameById(config.game);
  if (!game) return null;
  const gift = giftById((giftsFor(config, game) as Record<string, string>)[kind]);
  return gift ? { giftName: gift.name, giftId: gift.id, giftPicture: gift.image } : null;
}

export function buildSimEvent(kind: string, room = '') {
  const nickname = pick(NAMES);
  const user = { uniqueId: `sim-${nickname}`, nickname };

  if (kind === 'join') {
    return { type: 'member', uniqueId: `sim-${Date.now()}-${Math.random()}`, nickname };
  }
  if (kind === 'likes') {
    return { type: 'like', uniqueId: user.uniqueId, nickname, count: 20 };
  }
  if (kind === 'follow') {
    return { type: 'follow', uniqueId: user.uniqueId, nickname };
  }
  if (kind === 'chat') {
    return { type: 'chat', uniqueId: user.uniqueId, nickname, text: pick(CHAT) };
  }
  if (Object.hasOwn(GIFTS, kind)) {
    const level = GIFTS[kind as keyof typeof GIFTS];
    const chosen = giftFor(kind, room);
    const diamonds = level.diamondCount;
    const tier = diamonds >= TIERS.large ? 'large' : diamonds >= TIERS.medium ? 'medium' : 'small';
    return {
      type: 'gift',
      tier,
      uniqueId: user.uniqueId,
      nickname,
      giftName: chosen?.giftName || level.giftName,
      giftId: chosen?.giftId || level.giftId,
      giftPicture: chosen?.giftPicture || '',
      repeatCount: 1,
      diamonds,
    };
  }
  return null;
}

export function randomSimKind() {
  let roll = Math.random() * Object.values(WEIGHTS).reduce((sum, value) => sum + value, 0);
  return Object.keys(WEIGHTS).find((kind) => (roll -= WEIGHTS[kind]) <= 0) || 'chat';
}
