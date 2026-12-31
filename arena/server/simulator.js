// Público simulado: pasa por la misma traducción que los eventos reales.
import { TIERS, toChatEvent, toGiftEvent, toLikeEvent, toMemberEvent, toSocialEvent } from './gameEvents.js';
import { WORDS } from '../shared/words.js';
import { FLAGS } from '../shared/flags.js';

const NAMES = ['Ana', 'Carlos', 'Lucía', 'Mateo', 'Sofía', 'Diego', 'Valen', 'Tomás', 'Camila', 'Andrés', 'Vale', 'Luis'];
const GIFTS = {
  gift_small: { giftName: 'Rosa', diamondCount: 1 },
  gift_medium: { giftName: 'Perfume', diamondCount: TIERS.medium },
  gift_large: { giftName: 'León', diamondCount: TIERS.large },
};
// Lo que escribe el público simulado: sirve para probar cada juego
const CHAT = [
  'rojo', 'azul', 'hola!', 'vamos', 'pasar',
  'a', 'b', 'c', 'd', '1', '2', '3', '4', '5',
  ...Object.values(WORDS).flatMap((list) => list.slice(0, 3)),
  ...FLAGS.slice(0, 40).map((f) => f.name),
];
// Frecuencia relativa en modo automático
const WEIGHTS = { chat: 45, likes: 25, join: 14, gift_small: 10, follow: 4, gift_medium: 1.5, gift_large: .5 };

const pick = (list) => list[Math.floor(Math.random() * list.length)];

/**
 * `giftFor(kind)` devuelve el regalo elegido para ese nivel: { giftName, giftPictureUrl }.
 * `pictureFor(kind)` queda como respaldo si todavía no hay elección.
 */
export function createSimulator(emit, pictureFor = () => '', giftFor = () => null) {
  let timer = null;

  function send(kind) {
    const nickname = pick(NAMES);
    // Id por nombre: el mismo "espectador" conserva bando y puntos
    const user = { uniqueId: `sim-${nickname}`, nickname };
    if (kind === 'join') emit(toMemberEvent({ ...user, uniqueId: `sim-${Date.now()}-${Math.random()}` }));
    else if (kind === 'likes') emit(toLikeEvent({ ...user, likeCount: 20 }));
    else if (kind === 'follow') emit(toSocialEvent('follow', user));
    else if (kind === 'chat') emit(toChatEvent({ ...user, comment: pick(CHAT) }));
    else if (Object.hasOwn(GIFTS, kind)) {
      const chosen = giftFor(kind);
      emit(toGiftEvent({
        ...user,
        ...GIFTS[kind],
        ...(chosen?.giftName ? { giftName: chosen.giftName } : {}),
        giftPictureUrl: chosen?.giftPictureUrl || pictureFor(kind),
      }));
    }
  }

  function randomKind() {
    let roll = Math.random() * Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
    return Object.keys(WEIGHTS).find((k) => (roll -= WEIGHTS[k]) <= 0) || 'chat';
  }

  return {
    send,
    auto(on) {
      clearInterval(timer);
      timer = on ? setInterval(() => send(randomKind()), 700) : null;
      return on;
    },
    get running() {
      return timer !== null;
    },
  };
}
