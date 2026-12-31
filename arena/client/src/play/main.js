// Anfitrión de juegos: conexión, acciones, widgets y avisos comunes a todos.
import { LIKES_PER_ACTION, TRIGGERS, gameById } from '../../../shared/games.js';
import { actionForGift, giftById, giftsFor } from '../../../shared/gifts.js';
import { createOverlayUI } from './overlay.js';
import { createBus } from '../bus.js';
import { arenaSyncEndpoint, arenaUrl } from '../apiRoot.js';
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
const isViewer = new URLSearchParams(location.search).get('view') === '1';
let lastSyncPost = 0;
let lastSyncAppliedVer = 0;
let lastSyncAppliedAt = 0;
let hostSyncVer = 0;

if (isViewer) document.body.classList.add('broadcast');

// Varias pestañas / Studio + navegador = varios juegos; solo eventos TikTok se comparten.
(() => {
  const hint = document.getElementById('multi-hint');
  if (!hint) return;
  const bc = new BroadcastChannel('readtik-arena-play');
  const tabId = crypto.randomUUID();
  const peers = new Set([tabId]);
  const refresh = () => {
    if (isViewer) {
      hint.hidden = false;
      hint.textContent =
        'Modo transmisión: muestra lo que juegas en la vista previa del panel Arena (misma cuenta conectada).';
      return;
    }
    if (peers.size <= 1) {
      hint.hidden = true;
      return;
    }
    hint.hidden = false;
    hint.textContent =
      `Hay ${peers.size} ventanas del juego. Juega en la vista previa del panel; en TikTok Studio usa la URL copiada (termina en view=1).`;
  };
  bc.onmessage = ({ data }) => {
    if (!data?.id) return;
    if (data.type === 'ping') {
      peers.add(data.id);
      bc.postMessage({ type: 'pong', id: tabId, to: data.id });
      refresh();
    } else if (data.type === 'pong' && data.to === tabId) {
      peers.add(data.id);
      refresh();
    }
  };
  const ping = () => {
    peers.clear();
    peers.add(tabId);
    bc.postMessage({ type: 'ping', id: tabId });
    setTimeout(refresh, 400);
  };
  ping();
  setInterval(ping, 8000);
  window.addEventListener('pagehide', () => bc.close());
})();

let current = null; // { id, instance }
let loading = null;
let disabled = new Set();
let pendingLikes = 0;
let config = null;
let giftImages = {}; // imágenes reales de los regalos por nivel (gift_small, ...)

function hideBoot() {
  const boot = document.getElementById('boot-msg');
  if (boot) boot.hidden = true;
}

async function setGame(id) {
  if (current?.id === id || loading === id) return;
  loading = id;
  const { mount } = await LOADERS[id]();
  if (loading !== id) return; // cambiaron de juego mientras cargaba
  current?.instance.destroy();
  stage.replaceChildren();
  current = { id, instance: mount({ stage, ui }) };
  resize();
  loading = null;
  hideBoot();
}

async function applyViewerSync(game, state, meta = {}) {
  if (!isViewer || !state) return;
  const ver = Number(meta.ver) || 0;
  const at = Number(meta.at) || 0;
  if (ver > 0 && ver <= lastSyncAppliedVer) return;
  if (!ver && at > 0 && at <= lastSyncAppliedAt) return;
  if (current?.id !== game) await setGame(game);
  current?.instance.importSync?.(state);
  if (ver > 0) lastSyncAppliedVer = ver;
  if (at > 0) lastSyncAppliedAt = at;
  const hint = document.getElementById('multi-hint');
  if (hint) hint.hidden = true;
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

const applyConfig = async (next) => {
  config = next;
  await setGame(config.game);
  disabled = new Set(config.disabled[config.game] || []);
  drawGuide();
  ui.widgets(config.widgets);
};

socket.on('config', (next) => { void applyConfig(next); });

fetch(arenaUrl('/api/arena/config'))
  .then((r) => r.json())
  .then((next) => {
    if (next?.game && !config) void applyConfig(next);
  })
  .catch(() => {});

socket.on('gifts', (next) => {
  giftImages = next || {};
  drawGuide();
});

socket.on('restart', () => current?.instance.restart());

socket.on('sync', ({ game, state, at, ver }) => {
  if (!isViewer) return;
  void applyViewerSync(game, state, { at, ver });
});

if (isViewer) {
  const pollSync = () => {
    fetch(arenaSyncEndpoint(), { cache: 'no-store' })
      .then((r) => r.json())
      .then((row) => {
        if (row?.ok) void applyViewerSync(row.game, row.state, { at: row.at, ver: row.ver });
      })
      .catch(() => {});
  };
  pollSync();
  setInterval(pollSync, 90);
}

socket.on('game', (event) => {
  if (isViewer) return;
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

const resize = () => {
  const w = frame.clientWidth || window.innerWidth;
  const h = frame.clientHeight || window.innerHeight;
  if (w > 0 && h > 0) current?.instance.resize(w, h);
};
window.addEventListener('resize', resize);
new ResizeObserver(resize).observe(frame);
requestAnimationFrame(resize);

// Teclado: 1-7 simulan; el resto lo recibe el juego
const SIM_KEYS = ['join', 'gift_small', 'gift_medium', 'gift_large', 'likes', 'follow', 'chat'];
const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (isViewer) return;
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
  if (current) {
    if (isViewer) {
      if (current.instance.updateBroadcast) current.instance.updateBroadcast(dt);
      else current.instance.update(dt, new Set());
      if (lastSyncAppliedAt === 0 && lastSyncAppliedVer === 0 && now > 4000) {
        const hint = document.getElementById('multi-hint');
        if (hint && hint.hidden) {
          hint.hidden = false;
          hint.textContent =
            'Sin señal del panel. En readtik-web → Arena: conecta el LIVE, elige Castillo y juega en la vista previa de la derecha (deja esa pestaña abierta).';
        }
      }
    } else {
      current.instance.update(dt, keys);
      if (config?.game === 'castle' && current.instance.exportSync) {
        if (now - lastSyncPost > 70) {
          lastSyncPost = now;
          hostSyncVer += 1;
          const endpoint = arenaSyncEndpoint();
          fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ game: 'castle', state: current.instance.exportSync(), ver: hostSyncVer }),
          }).catch(() => {});
        }
      }
    }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

if (import.meta.env.DEV) window.__host = { get game() { return current; }, dispatch };
