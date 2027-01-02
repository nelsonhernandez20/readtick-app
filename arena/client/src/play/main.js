// Anfitrión de juegos: conexión, acciones, widgets y avisos comunes a todos.
import { LIKES_PER_ACTION, TRIGGERS, gameById } from '../../../shared/games.js';
import { actionForGift, giftById, giftsFor } from '../../../shared/gifts.js';
import { createOverlayUI } from './overlay.js';
import { createBus } from '../bus.js';
import { arenaSyncEndpoint, arenaUrl, arenaUser, isArenaViewer } from '../apiRoot.js';
import { patch, snapshot } from './mirror.js';
import { watchVoice } from '../arenaTts.js';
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
  puerta: () => import('../games/puerta/index.js'),
  bloques: () => import('../games/bloques/index.js'),
  paises: () => import('../games/paises/index.js'),
};

const frame = document.getElementById('frame');
const stage = document.getElementById('stage');
const ui = createOverlayUI();
let flashes = 0;
const showFlash = ui.flash;
ui.flash = () => { flashes++; showFlash(); };
// Avisos comunes que Studio copia tal cual del panel
const MIRRORED = ['goal', 'gifters', 'feed', 'banner'];
const socket = createBus();
const isViewer = isArenaViewer();
let lastSyncPost = 0;
let lastSyncAppliedVer = 0;
let lastSyncAppliedAt = 0;
let lastSyncWall = 0;
// Basado en la hora para que siga creciendo aunque se recargue el panel
const hostId = Date.now();
let hostSyncVer = hostId;

// Con el juego abierto en su propia ventana, el narrador necesita un clic aquí. En la vista previa habla el panel.
if (!isViewer && window.parent === window) {
  const hint = document.getElementById('voice-hint');
  watchVoice((state) => {
    hint.hidden = state === 'ok' || state === 'recorded';
    hint.textContent = state === 'click' ? 'Haz clic aquí para activar la voz' : 'La voz no responde: cierra Chrome del todo y ábrelo otra vez';
  });
  window.addEventListener('pointerdown', () => { hint.hidden = true; });
}

if (isViewer) document.body.classList.add('broadcast');
if (isViewer && !arenaUser()) {
  const boot = document.getElementById('boot-msg');
  if (boot) boot.textContent = 'Copia en el panel el enlace que termina en tu usuario de TikTok.';
}

// Varias pestañas / Studio + navegador = varios juegos; solo eventos TikTok se comparten.
(() => {
  const hint = document.getElementById('multi-hint');
  if (!hint) return;
  const bc = new BroadcastChannel('readtik-arena-play');
  const tabId = crypto.randomUUID();
  const peers = new Set([tabId]);
  const refresh = () => {
    if (isViewer) return; // en Studio el aviso lo gestiona el bucle, según haya señal o no
    if (peers.size <= 1) {
      hint.hidden = true;
      return;
    }
    hint.hidden = false;
    hint.textContent =
      `Hay ${peers.size} ventanas del juego. Juega en la vista previa del panel; en TikTok Studio usa la URL copiada, que termina en tu usuario.`;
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
let locked = false; // se acabó la hora gratis: el juego se para y Studio muestra "Juego en pausa"
let config = null;
let giftImages = {}; // imágenes reales de los regalos por nivel (gift_small, ...)

function hideBoot() {
  const boot = document.getElementById('boot-msg');
  if (boot) boot.hidden = true;
}

function reloadPage() {
  const last = Number(sessionStorage.getItem('arenaReload')) || 0;
  if (Date.now() - last < 30000) return; // nunca en bucle
  sessionStorage.setItem('arenaReload', String(Date.now()));
  location.reload();
}

async function setGame(id) {
  if (loading === id) return;
  if (current?.id === id) {
    loading = null; // volvieron al juego actual mientras cargaba otro
    return;
  }
  loading = id;
  let mount;
  try {
    ({ mount } = await LOADERS[id]());
  } catch (error) {
    // Página abierta desde antes de un despliegue: sus archivos ya no existen
    console.error(error);
    if (loading === id) loading = null;
    reloadPage();
    return;
  }
  if (loading !== id) return; // cambiaron de juego mientras cargaba
  current?.instance.destroy();
  stage.replaceChildren();
  current = { id, instance: mount({ stage, ui }) };
  resize();
  loading = null;
  hideBoot();
}

let seenFlashes = null;

let watched = true; // el servidor dice si Studio está mirando
let lastDom = { id: '', at: 0, text: '', number: hostId };

/** El DOM cambia mucho menos que la escena: lleva número para no repetirlo en cada envío a Studio. */
function exportDom(now) {
  const every = current.instance.syncEvery ? 400 : 0;
  if (lastDom.id === current.id && now - lastDom.at < every) return lastDom;
  const stageCopy = current.id === 'castle' ? undefined : snapshot(stage);
  const uiCopy = Object.fromEntries(MIRRORED.map((id) => {
    const node = document.getElementById(id);
    return [id, [node.className, snapshot(node)]];
  }));
  const text = JSON.stringify([stageCopy, uiCopy]);
  const number = text === lastDom.text && lastDom.id === current.id ? lastDom.number : lastDom.number + 1;
  lastDom = { id: current.id, at: now, text, number, stage: stageCopy, ui: uiCopy };
  return lastDom;
}

/** Lo que se ve en el panel. El Castillo y las escenas 3D mandan posiciones; el resto, su DOM. */
function exportView(now) {
  const dom = exportDom(now);
  return { scene: current.instance.exportSync?.(), stage: dom.stage, ui: dom.ui, dom: dom.number, flashes };
}

let viewerDom = 0; // último DOM que ya tiene Studio

async function applyViewerSync(game, state, meta = {}) {
  if (!isViewer || !state) return;
  const ver = Number(meta.ver) || 0;
  const at = Number(meta.at) || 0;
  if (ver > 0 && ver <= lastSyncAppliedVer) return;
  if (!ver && at > 0 && at <= lastSyncAppliedAt) return;
  // El panel manda el juego que se está viendo; la config de otro usuario no puede cambiarlo
  if (current?.id !== game) {
    viewerDom = 0;
    await setGame(game);
  }
  if (current?.id !== game || ver < lastSyncAppliedVer) return;
  if (state.scene) current.instance.importSync?.(state.scene);
  if (state.stage) patch(stage, state.stage);
  for (const id of MIRRORED) {
    const copy = state.ui?.[id];
    if (!copy) continue;
    const node = document.getElementById(id);
    if (node.className !== copy[0]) node.className = String(copy[0]);
    patch(node, copy[1]);
  }
  if (state.ui) viewerDom = Number(state.dom) || 0;
  if (seenFlashes !== null && state.flashes > seenFlashes) showFlash();
  seenFlashes = state.flashes ?? 0;
  if (ver > 0) lastSyncAppliedVer = ver;
  if (at > 0) lastSyncAppliedAt = at;
  lastSyncWall = performance.now();
}

function dispatch(actionId, event) {
  const game = current && gameById(current.id);
  if (!game?.actions[actionId] || disabled.has(actionId)) return;
  current.instance.handle(actionId, event);
}

function drawGuide() {
  if (!config) return;
  if (config.game === 'puerta') {
    ui.guide([]);
    // Este juego enseña los regalos dentro de su escena
    const game = gameById('puerta');
    const chosen = giftsFor(config, game);
    if (current?.id === 'puerta') {
      current.instance.setGifts(Object.keys(chosen).filter((id) => !disabled.has(id)).map((id) => giftById(chosen[id]).image));
    }
    return;
  }
  if (config.game === 'bloques' || config.game === 'paises') {
    ui.guide([]); // enseñan los regalos en su propio marcador
    if (current?.id === config.game && !isViewer) current.instance.setGifts(config, disabled);
    return;
  }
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
  .then(async (r) => {
    const next = await r.json().catch(() => null);
    if (!r.ok || !next?.game) throw new Error(next?.error || 'config');
    if (!config) void applyConfig(next);
  })
  .catch(() => {
    if (config || isViewer) return;
    const boot = document.getElementById('boot-msg');
    if (!boot) return;
    boot.textContent = arenaUser()
      ? 'No pude cargar el juego. Recarga la página o elige otro juego en el panel.'
      : 'Falta el usuario: en el panel escribe tu @ y pulsa Conectar.';
  });

socket.on('quota', ({ allowed, reason }) => {
  if (isViewer) return;
  locked = !allowed;
  const box = document.getElementById('limit-msg');
  box.hidden = allowed;
  box.firstElementChild.textContent = reason === 'login'
    ? 'Inicia sesión en ReadTik para conectar Arena.'
    : 'Se acabó tu hora gratis de hoy. Vuelve mañana o pásate a PRO para jugar sin límite.';
  const link = box.lastElementChild;
  link.href = reason === 'login' ? '/login' : '/pagos';
  link.textContent = reason === 'login' ? 'Iniciar sesión' : 'Ver PRO';
});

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
  const pollSync = async () => {
    const started = performance.now();
    const endpoint = arenaSyncEndpoint();
    if (endpoint) {
      try {
        const row = await (await fetch(`${endpoint}${endpoint.includes('?') ? '&' : '?'}ver=${lastSyncAppliedVer}&dom=${viewerDom}${current?.instance.canSpeak ? `&voice=${current.instance.canSpeak() ? 1 : 0}` : ''}`, {
          cache: 'no-store', signal: AbortSignal.timeout(8000),
        })).json();
        if (row?.ok && row.state) await applyViewerSync(row.game, row.state, { at: row.at, ver: row.ver });
      } catch { /* se reintenta en la próxima vuelta */ }
    }
    // Sin partida en marcha pregunta poco: una fuente olvidada en Studio no debe gastar el servidor
    const idle = performance.now() - lastSyncWall > 10000;
    const every = idle ? 1500 : current?.instance.syncEvery || 90;
    setTimeout(pollSync, Math.max(20, every - (performance.now() - started)));
  };
  void pollSync();

  // Tras un despliegue, la fuente de Studio se actualiza sola
  const loaded = document.querySelector('script[type=module][src]')?.src || '';
  if (!import.meta.env.DEV) {
    // El HTML no se guarda en caché: si nombra otro archivo, hay versión nueva y basta con recargar
    const checkVersion = () => fetch('/arena/play.html', { cache: 'no-store' })
      .then((r) => (r.ok ? r.text() : ''))
      .then((html) => {
        const next = html.match(/assets\/play-[\w-]+\.js/)?.[0];
        if (next && !loaded.endsWith(next)) reloadPage();
      })
      .catch(() => {});
    checkVersion();
    setInterval(checkVersion, 60000);
  }
}

socket.on('game', (event) => {
  if (isViewer || locked) return;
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
    // `chosen`: es justo el regalo que se enseña para esa acción, valga lo que valga
    if (action) dispatch(action, { ...event, chosen: Boolean(event.giftId) && giftsFor(config, game)[action] === event.giftId });
    ui.currentGift('', '');
  } else if (event.type === 'like') {
    ui.addLikes(event.count);
    if (current?.instance.likes) {
      if (!disabled.has('likes')) current.instance.likes(event);
      return;
    }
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
      current.instance.updateBroadcast?.(dt); // los juegos sin escena solo copian el DOM
      const hint = document.getElementById('multi-hint');
      if (hint) {
        const unsupported = current.id === 'broken-fly';
        hint.hidden = !unsupported && now - lastSyncWall < 4000;
        if (!hint.hidden) hint.textContent = unsupported ? 'Broken Fly: usa Captura de ventana' : 'Juego en pausa';
      }
    } else if (!locked) {
      current.instance.update(dt, keys);
      if (config?.game === current.id && current.id !== 'broken-fly') {
        const every = watched ? current.instance.syncEvery || (current.instance.exportSync ? 70 : 120) : 1000;
        if (now - lastSyncPost > every) {
          lastSyncPost = now;
          hostSyncVer = Math.max(hostSyncVer + 1, Date.now());
          const endpoint = arenaSyncEndpoint();
          if (endpoint) {
            fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ game: current.id, state: exportView(now), ver: hostSyncVer, host: hostId }),
            })
              .then((r) => r.json())
              .then((reply) => {
                watched = reply.watched !== false;
                current?.instance.studioSpeaks?.(reply.voiced === true);
              })
              .catch(() => {});
          }
        }
      }
    }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

if (import.meta.env.DEV) window.__host = { get game() { return current; }, dispatch };
