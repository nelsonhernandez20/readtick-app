// Anfitrión de juegos: conexión, acciones, widgets y avisos comunes a todos.
import { LIKES_PER_ACTION, TRIGGERS, gameById } from '../../../shared/games.js';
import { actionForGift, giftById, giftsFor } from '../../../shared/gifts.js';
import { createOverlayUI } from './overlay.js';
import { createBus } from '../bus.js';
import './play.css';

// Cada juego se descarga solo cuando se elige
const LOADERS = {
  castle: () => import('../games/castle/index.js'),
  tug: () => import('../games/tug/index.js'),
  words: () => import('../games/words/index.js'),
  flags: () => import('../games/flags/index.js'),
  trivia: () => import('../games/trivia/index.js'),
  math: () => import('../games/math/index.js'),
  horses: () => import('../games/horses/index.js'),
  bomb: () => import('../games/bomb/index.js'),
  arena: () => import('../games/arena/index.js'),
  'broken-fly': () => import('../games/broken-fly/index.js'),
};

const frame = document.getElementById('frame');
const stage = document.getElementById('stage');
const ui = createOverlayUI();
const socket = createBus();

let current = null; // { id, instance }
let loading = null;
let disabled = new Set();
let pendingLikes = 0;
let config = null;
let giftImages = {}; // imágenes reales de los regalos por nivel (gift_small, ...)

async function setGame(id) {
  if (current?.id === id || loading === id) return;
  loading = id;
  const { mount } = await LOADERS[id]();
  if (loading !== id) return; // cambiaron de juego mientras cargaba
  current?.instance.destroy();
  stage.replaceChildren();
  current = { id, instance: mount({ stage, ui }) };
  current.instance.resize(frame.clientWidth, frame.clientHeight);
  loading = null;
}

function dispatch(actionId, event) {
  const game = current && gameById(current.id);
  if (!game?.actions[actionId] || disabled.has(actionId)) return;
  current.instance.handle(actionId, event);
}

function drawGuide() {
  if (!config) return;
  ui.guide(Object.entries(gameById(config.game).actions)
    .filter(([id]) => !disabled.has(id))
    .map(([id, action]) => {
      const chosen = giftById(giftsFor(config, gameById(config.game))[id]);
      return {
        icon: TRIGGERS[id].icon,
        image: chosen?.image || TRIGGERS[id].image || giftImages[id]?.image,
        emoji: TRIGGERS[id].emoji,
        text: action.effect,
        kind: action.kind,
      };
    }));
}

socket.on('config', async (next) => {
  config = next;
  await setGame(config.game);
  disabled = new Set(config.disabled[config.game] || []);
  drawGuide();
  ui.widgets(config.widgets);
});

socket.on('gifts', (next) => {
  giftImages = next || {};
  drawGuide();
});

socket.on('restart', () => current?.instance.restart());

socket.on('game', (event) => {
  if (event.type === 'member') dispatch('join', event);
  else if (event.type === 'follow') dispatch('follow', event);
  else if (event.type === 'chat') dispatch('chat', event);
  else if (event.type === 'gift') {
    ui.addGift(event);
    const game = config && gameById(config.game);
    const action = game ? actionForGift(config, game, event) : `gift_${event.tier}`;
    const trigger = TRIGGERS[action] || TRIGGERS[`gift_${event.tier}`];
    const chosen = giftById(event.giftId);
    ui.currentGift(event.giftPicture || chosen?.image || trigger?.image, trigger?.emoji);
    if (action) dispatch(action, event);
    ui.currentGift('', '');
  } else if (event.type === 'like') {
    ui.addLikes(event.count);
    pendingLikes += event.count;
    for (let i = 0; i < 3 && pendingLikes >= LIKES_PER_ACTION; i++) {
      pendingLikes -= LIKES_PER_ACTION;
      dispatch('likes', event);
    }
    pendingLikes %= LIKES_PER_ACTION;
  }
});

const resize = () => current?.instance.resize(frame.clientWidth, frame.clientHeight);
window.addEventListener('resize', resize);

// Teclado: 1-7 simulan; el resto lo recibe el juego
const SIM_KEYS = ['join', 'gift_small', 'gift_medium', 'gift_large', 'likes', 'follow', 'chat'];
const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  const sim = e.code.startsWith('Digit') && SIM_KEYS[Number(e.code.slice(5)) - 1];
  if (sim && !e.repeat) socket.emit('sim', sim);
  keys.add(e.code);
  if (!e.repeat) current?.instance.key?.(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, .05);
  last = now;
  current?.instance.update(dt, keys);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

if (import.meta.env.DEV) window.__host = { get game() { return current; }, dispatch };
