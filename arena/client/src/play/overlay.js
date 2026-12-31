// Todo texto que viene de TikTok se inserta con textContent, nunca como HTML
import { icon, iconOrImage, labeled } from '../icons.js';

const $ = (id) => document.getElementById(id);
const LIKE_STEP = 500;

export function createOverlayUI() {
  let bannerTimer;
  let giftEmoji = '';
  let giftPicture = ''; // imagen del regalo que se está procesando
  let likes = 0;
  let lines = 0;
  const gifters = new Map();

  function drawGoal() {
    const goal = (Math.floor(likes / LIKE_STEP) + 1) * LIKE_STEP;
    $('goal').firstElementChild.style.width = `${((likes % LIKE_STEP) / LIKE_STEP) * 100}%`;
    $('goal').lastElementChild.replaceChildren(labeled('heart', `${likes} / ${goal}`, '1.1em'));
  }
  drawGoal();

  return {
    /** Línea corta abajo a la izquierda. `iconName` es un nombre de Lucide. */
    feed(text, iconName) {
      const line = document.createElement('div');
      line.dataset.k = ++lines;
      // Los avisos de regalo muestran la imagen real del regalo recibido
      const isGift = iconName === 'gift';
      const picture = isGift ? giftPicture : '';
      const emoji = isGift ? giftEmoji : '';
      line.append(...(iconName ? [iconOrImage(iconName, picture, picture || emoji ? '1.8em' : '1.3em', emoji)] : []), text);
      $('feed').append(line);
      while ($('feed').children.length > 4) $('feed').firstChild.remove();
      setTimeout(() => line.remove(), 6000);
    },
    /** Mensaje grande en el centro. */
    banner(text, iconName, ms = 2600) {
      $('banner').replaceChildren(...(iconName ? [icon(iconName, '1.1em'), ' '] : []), text);
      $('banner').classList.add('show');
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => $('banner').classList.remove('show'), ms);
    },
    flash() {
      $('flash').classList.remove('go');
      void $('flash').offsetWidth; // reinicia la animación
      $('flash').classList.add('go');
    },
    guide(items) {
      $('guide').replaceChildren(...items.map(({ icon: iconName, image, emoji, text, kind }) => {
        const li = document.createElement('li');
        li.className = kind;
        li.append(iconOrImage(iconName, image, image || emoji ? '2.1em' : '1.65em', emoji), text);
        return li;
      }));
    },
    /** Imagen del regalo que están procesando los juegos ('' al terminar). */
    currentGift(picture, emoji) {
      giftPicture = picture || '';
      giftEmoji = emoji || '';
    },
    widgets({ gifters: showGifters, likes: showLikes }) {
      $('gifters').hidden = !showGifters;
      $('goal').hidden = !showLikes;
    },
    addLikes(count) {
      likes += count;
      drawGoal();
    },
    addGift({ uniqueId, nickname, diamonds }) {
      const total = (gifters.get(uniqueId)?.total || 0) + diamonds;
      gifters.set(uniqueId, { nickname, total });
      const top = [...gifters.values()].sort((a, b) => b.total - a.total).slice(0, 3);
      $('gifters').replaceChildren(...top.map((g) => {
        const li = document.createElement('li');
        li.append(`${g.nickname} · ${g.total} `, icon('gem'));
        return li;
      }));
    },
  };
}
