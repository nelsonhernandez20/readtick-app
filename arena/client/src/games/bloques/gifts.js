// Qué regalo de TikTok activa cada poder. Sin dibujo, para poder probarlo.
import { gameById } from '../../../../shared/games.js';
import { giftById, giftsFor } from '../../../../shared/gifts.js';
import { POWERS } from './race.js';

const LEVEL = { gift_small: ['turbo', 1], gift_medium: ['super', 10], gift_large: ['bolt', 100] };
const levelOf = (cost) => (cost >= 100 ? 'gift_large' : cost >= 10 ? 'gift_medium' : 'gift_small');

/** Un regalo por poder: `{ power, image, times }`. El que se elige en el panel se enseña en el primer poder de su nivel. */
export function shownGifts(config, disabled = new Set()) {
  const game = gameById('bloques');
  const chosen = giftsFor(config, game);
  const known = Object.values(game.powerGifts).map(([id]) => id);
  return POWERS.filter((power) => !disabled.has(levelOf(power.cost))).map((power) => {
    let [id, , times = 1] = game.powerGifts[power.id];
    const pick = chosen[levelOf(power.cost)];
    if (LEVEL[levelOf(power.cost)][0] === power.id && !known.includes(pick)) [id, times] = [pick, 1];
    return { power, image: giftById(id).image, times };
  });
}

/** Monedas que cuentan para el poder: nunca menos de lo que promete la pantalla, aunque el precio cambie de un país a otro. */
export function coinsFor(actionId, event) {
  const shown = Object.values(gameById('bloques').powerGifts).find(([id]) => id === event.giftId);
  const floor = shown ? shown[1] * (event.repeatCount || 1) : LEVEL[actionId][1];
  return Math.max(floor, event.diamonds);
}
