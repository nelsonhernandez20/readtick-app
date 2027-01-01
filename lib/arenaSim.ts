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
];
// Lo que escribe el público simulado en cada juego concreto
const GUESSES: Record<string, string[]> = {
  words: Object.values(WORDS as Record<string, string[]>).flat(),
  flags: (FLAGS as { name: string }[]).map((flag) => flag.name),
  puerta: [
    '¿Me dejas pasar?',
    'Vine con mis amigos y ellos ya entraron',
    'Por favor, hoy es mi cumpleaños',
    'Te traje flores, ¿puedo entrar?',
    'Solo quiero saludar y me voy',
  ],
  paises: [...Array.from({ length: 22 }, (_, i) => String(i + 1)), 'México', 'Colombia', 'Ecuador', 'vamos Argentina', 'Perú', 'España', 'vamos', 'hola!'],
  bloques: ['rojo', 'azul', 'vamos', 'corre', 'yo', 'listo', 'a', 'voy ganando', 'empujen', 'jajaja'],
};
// Carrera de bloques tiene un poder por cantidad de monedas: el simulador los enseña todos
const COINS: Record<string, number[]> = { gift_small: [1, 1, 5], gift_medium: [10, 15, 30], gift_large: [100, 200, 500, 1000, 2000] };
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
    const game = gameById(getArenaConfig(room).game);
    return { type: 'chat', uniqueId: user.uniqueId, nickname, text: pick(GUESSES[game?.id || ''] || CHAT) };
  }
  if (Object.hasOwn(GIFTS, kind)) {
    const level = GIFTS[kind as keyof typeof GIFTS];
    const race = getArenaConfig(room).game === 'bloques';
    const diamonds = race ? pick(COINS[kind]) : level.diamondCount;
    const shown = race && Object.values(gameById('bloques')?.powerGifts as unknown as Record<string, [string, number, number?]>).find(([, coins, times = 1]) => coins * times === diamonds);
    const picture = shown && giftById(shown[0]);
    const chosen = picture ? { giftName: picture.name, giftId: picture.id, giftPicture: picture.image } : giftFor(kind, room);
    const tier = diamonds >= TIERS.large ? 'large' : diamonds >= TIERS.medium ? 'medium' : 'small';
    return {
      type: 'gift',
      tier,
      uniqueId: user.uniqueId,
      nickname,
      giftName: chosen?.giftName || level.giftName,
      giftId: chosen?.giftId || level.giftId,
      giftPicture: chosen?.giftPicture || '',
      repeatCount: (shown && shown[2]) || 1,
      diamonds,
    };
  }
  return null;
}

export function randomSimKind() {
  let roll = Math.random() * Object.values(WEIGHTS).reduce((sum, value) => sum + value, 0);
  return Object.keys(WEIGHTS).find((kind) => (roll -= WEIGHTS[kind]) <= 0) || 'chat';
}
