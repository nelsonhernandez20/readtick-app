import { CATEGORIES, CATEGORY_ICONS, GAMES, TRIGGERS, gameById } from '../../../shared/games.js';
import { GIFTS, giftById, giftsFor } from '../../../shared/gifts.js';
import { hydrateIcons, icon, labeled } from '../icons.js';
import { arenaUser, normalizeArenaUser } from '../apiRoot.js';
import { bootArenaUser, createBus } from '../bus.js';
import { announce, bindArenaTts, narratorOn, readsChat, setArenaDoorMode, setNarrator, setReadsChat, watchVoice } from '../arenaTts.js';
import { TEST_LINE } from '../games/bloques/phrases.js';
import './panel.css';

const $ = (id) => document.getElementById(id);
const socket = createBus();
bindArenaTts(socket);
let config = null;
let auto = false;
let filter = 'all';
let query = '';
let giftImages = {}; // imágenes descargadas de TikTok por nivel, si algún día hacen falta
let picking = null; // acción cuyo regalo se está eligiendo
const session = { viewers: 0, likes: 0, gifts: 0, follows: 0 };
const chosenGift = (id) => (config && id.startsWith('gift_') ? giftById(giftsFor(config, gameById(config.game))[id]) : null);
const imageOf = (id) => chosenGift(id)?.image || TRIGGERS[id].image || giftImages[id]?.image;

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const gradient = (game) => `linear-gradient(145deg, ${game.colors[0]}, ${game.colors[1]})`;
const selectGame = (id) => socket.emit('config:set', { game: id });

// ---- Pestañas ----
function showTab(name) {
  for (const tab of document.querySelectorAll('[data-tab]')) tab.classList.toggle('on', tab.dataset.tab === name);
  for (const pane of document.querySelectorAll('[data-pane]')) pane.hidden = pane.dataset.pane !== name;
}
for (const tab of document.querySelectorAll('[data-tab]')) tab.onclick = () => showTab(tab.dataset.tab);
for (const head of document.querySelectorAll('.fold-head')) {
  head.onclick = () => {
    const fold = head.parentElement;
    const open = fold.classList.toggle('open');
    head.setAttribute('aria-expanded', String(open));
  };
}
function drawSession() {
  $('stat-viewers').textContent = session.viewers;
  $('stat-likes').textContent = session.likes;
  $('stat-gifts').textContent = session.gifts;
  $('stat-follows').textContent = session.follows;
}

// ---- Recientes (se guardan en este navegador) ----
const readRecent = () => {
  try { return JSON.parse(localStorage.getItem('recentGames')) || []; } catch { return []; }
};
function remember(id) {
  const list = [id, ...readRecent().filter((x) => x !== id)].slice(0, 6);
  localStorage.setItem('recentGames', JSON.stringify(list));
}

// ---- Carrusel destacado ----
let slide = 0;
let slideTimer = null;

function renderHero() {
  const game = GAMES[slide % GAMES.length];
  const dots = GAMES.map((g, i) => {
    const dot = element('button', { className: i === slide ? 'dot on' : 'dot', ariaLabel: g.name });
    dot.onclick = () => { slide = i; renderHero(); restartSlides(); };
    return dot;
  });
  const play = element('button', { className: 'play-btn' },
    config?.game === game.id ? labeled('circle-check', 'En juego') : labeled('play', 'Jugar ahora'));
  play.onclick = () => selectGame(game.id);

  $('hero').style.background = gradient(game);
  $('hero').replaceChildren(
    element('span', { className: 'hero-icon' }, icon(game.icon, '100%')),
    element('div', { className: 'hero-text' },
      element('span', { className: 'badge' }, labeled(CATEGORY_ICONS[game.category], CATEGORIES[game.category], '.9em')),
      element('h1', { textContent: game.name }),
      element('p', { textContent: game.description }),
      play),
    element('div', { className: 'dots' }, ...dots));
}

function restartSlides() {
  clearInterval(slideTimer);
  slideTimer = setInterval(() => { slide = (slide + 1) % GAMES.length; renderHero(); }, 6000);
}

// ---- Catálogo: buscador y filtros ----
function renderChips() {
  const chips = [['all', 'Todos', GAMES.length, 'gamepad-2'], ...Object.entries(CATEGORIES)
    .map(([id, label]) => [id, label, GAMES.filter((g) => g.category === id).length, CATEGORY_ICONS[id]])];
  $('chips').replaceChildren(...chips.map(([id, label, n, iconName]) => {
    const chip = element('button', { className: id === filter ? 'chip on' : 'chip' }, labeled(iconName, label), element('small', { textContent: n }));
    chip.onclick = () => { filter = id; renderChips(); renderGames(); };
    return chip;
  }));
}

function gameCard(game) {
  const active = config?.game === game.id;
  const card = element('button', { className: active ? 'game-card active' : 'game-card' },
    element('span', { className: 'thumb' },
      element('span', { className: 'game-icon' }, icon(game.icon, '100%')),
      active ? element('span', { className: 'live', textContent: 'EN JUEGO' }) : ''),
    element('b', { textContent: game.name }),
    element('small', { textContent: CATEGORIES[game.category] }));
  card.firstChild.style.background = gradient(game);
  card.onclick = () => selectGame(game.id);
  return card;
}

function renderGames() {
  const q = query.trim().toLowerCase();
  const list = GAMES.filter((g) => (filter === 'all' || g.category === filter)
    && (!q || `${g.name} ${g.mode} ${g.description}`.toLowerCase().includes(q)));
  $('count').textContent = `(${list.length})`;
  $('games').replaceChildren(...list.map(gameCard),
    ...(list.length ? [] : [element('p', { className: 'empty', textContent: 'No hay juegos con ese filtro.' })]));

  const recent = readRecent().map(gameById).filter(Boolean);
  $('recent-block').hidden = !recent.length;
  $('recent').replaceChildren(...recent.map(gameCard));
}

$('search').oninput = (e) => { query = e.target.value; renderGames(); };

// ---- Controles ----
// Cada acción se puede disparar a mano
const SIM = ['join', 'likes', 'follow', 'chat', 'gift_small', 'gift_medium', 'gift_large'];
function renderSim() {
  $('sim').replaceChildren(...SIM.map((kind) => {
    const gift = chosenGift(kind);
    const button = element('button', {}, labeled(TRIGGERS[kind].icon, gift ? gift.name : TRIGGERS[kind].label, gift || TRIGGERS[kind].emoji ? '1.4em' : undefined, imageOf(kind), TRIGGERS[kind].emoji));
    button.onclick = () => socket.emit('sim', kind);
    return button;
  }));
}
renderSim();

function renderControls() {
  const game = gameById(config.game);
  const off = new Set(config.disabled[game.id] || []);
  $('now-icon').replaceChildren(icon(game.icon, '1.3em'));
  $('now-name').textContent = game.name;
  $('controls').textContent = game.controls;

  $('actions').replaceChildren(...Object.entries(game.actions).map(([id, action]) => {
    const box = element('input', { type: 'checkbox', checked: !off.has(id) });
    box.onchange = () => {
      box.checked ? off.delete(id) : off.add(id);
      socket.emit('config:set', { disabled: { [game.id]: [...off] } });
    };
    const gift = chosenGift(id);
    const row = element('div', { className: `action ${action.kind}` },
      element('label', {},
        box,
        element('span', {}, labeled(TRIGGERS[id].icon, gift ? gift.name : TRIGGERS[id].label, gift || TRIGGERS[id].emoji ? '1.4em' : undefined, imageOf(id), TRIGGERS[id].emoji))),
      element('small', { textContent: action.effect }));
    const tools = element('div', { className: 'action-tools' });
    if (gift) {
      const pick = element('button', { type: 'button', className: 'gift-pick' },
        labeled(TRIGGERS[id].icon, 'Cambiar regalo', '28px', gift.image, TRIGGERS[id].emoji));
      pick.onclick = () => openPicker(id);
      tools.append(pick);
    }
    const test = element('button', { type: 'button', className: 'test' }, labeled('play', 'Probar', '1em'));
    test.onclick = () => socket.emit('sim', id);
    tools.append(test);
    row.append(tools);
    return row;
  }));

  $('gift-only').checked = Boolean(config.giftOnly?.[game.id]);
  for (const box of document.querySelectorAll('[data-widget]')) box.checked = config.widgets[box.dataset.widget];
}

// ---- La Puerta: el streamer contesta a quien pide pasar ----
const desk = new BroadcastChannel('readtik-puerta');
function drawDoor({ nickname, comment, waiting, queued }) {
  $('door-turn').replaceChildren(...(waiting
    ? [element('b', { textContent: `@${nickname}: ` }), comment, element('small', { textContent: queued ? ` · ${queued} en fila` : '' })]
    : ['Cuando alguien comente, contéstale aquí.']));
  $('door-yes').disabled = $('door-no').disabled = !waiting;
}
function answerDoor(ok) {
  desk.postMessage({ type: 'answer', text: $('door-text').value, ok });
  $('door-text').value = '';
  $('door-text').focus();
}
desk.onmessage = ({ data }) => { if (data?.type === 'turn') drawDoor(data); };
$('door-yes').onclick = () => answerDoor(true);
$('door-no').onclick = () => answerDoor(false);
drawDoor({ waiting: false });
desk.postMessage({ type: 'hello' });

function openPicker(action) {
  picking = action;
  $('picker-title').textContent = `Regalo para ${TRIGGERS[action].label.toLowerCase()}`;
  $('picker-search').value = '';
  $('gift-picker').hidden = false;
  renderPicker();
  $('picker-search').focus();
}

function closePicker() {
  picking = null;
  $('gift-picker').hidden = true;
}

function renderPicker() {
  if (!picking || !config) return;
  const game = gameById(config.game);
  const map = giftsFor(config, game);
  const current = map[picking];
  const used = new Set(Object.values(map));
  const q = $('picker-search').value.trim().toLowerCase();
  const list = GIFTS.filter((gift) => !q || gift.name.toLowerCase().includes(q) || gift.id.includes(q));
  $('picker-grid').replaceChildren(...list.map((gift) => {
    const tile = element('button', {
      type: 'button',
      className: `gift-tile${gift.id === current ? ' on' : ''}${used.has(gift.id) && gift.id !== current ? ' used' : ''}`,
      title: gift.name,
    }, element('img', { src: gift.image, alt: '' }), gift.name);
    tile.onclick = () => {
      socket.emit('config:set', { gifts: { [game.id]: { [picking]: gift.id } } });
      closePicker();
    };
    return tile;
  }));
}

socket.on('config', (next) => {
  if (next.game !== config?.game) remember(next.game);
  config = next;
  setArenaDoorMode(next.game === 'puerta');
  $('door').hidden = next.game !== 'puerta';
  renderControls();
  renderSim();
  renderGames();
  renderHero();
  if (picking) renderPicker();
});
socket.on('gifts', (next) => {
  giftImages = next || {};
  renderSim();
  if (config) renderControls();
});
$('gift-only').onchange = () => {
  if (config) socket.emit('config:set', { giftOnly: { [config.game]: $('gift-only').checked } });
};
$('read-chat').checked = readsChat();
$('read-chat').onchange = () => setReadsChat($('read-chat').checked);
window.addEventListener('storage', (e) => { if (e.key === 'tf_tts_settings') $('read-chat').checked = readsChat(); });

// ---- Narrador ----
const VOICE_NOTES = {
  ok: '',
  recorded: 'El narrador usa su voz grabada porque la voz de este navegador no responde. Para volver a oír los comentarios, cierra Chrome del todo y ábrelo otra vez.',
  click: 'Haz clic en esta página para que el navegador permita la voz.',
  mute: 'La voz de este navegador no responde. Cierra Chrome del todo y ábrelo otra vez.',
};
watchVoice((state) => {
  $('voice-note').textContent = VOICE_NOTES[state];
  $('voice-note').hidden = state === 'ok';
});
$('narrator').checked = narratorOn();
$('narrator').onchange = () => setNarrator($('narrator').checked);
$('voice-test').onclick = () => {
  $('narrator').checked = true;
  setNarrator(true);
  announce(TEST_LINE);
};
$('picker-close').onclick = closePicker;
$('gift-picker').onclick = (e) => { if (e.target === $('gift-picker')) closePicker(); };
$('picker-search').oninput = renderPicker;
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && picking) closePicker(); });
socket.on('status', ({ status, message }) => {
  $('status').dataset.status = status;
  $('status').lastElementChild.textContent = message;
  if (status !== 'connected') {
    session.viewers = 0;
    drawSession();
  } else {
    showUser();
  }
});
socket.on('quota', ({ allowed, pro, remaining, reason }) => {
  const note = $('quota');
  const minutes = Math.ceil(remaining / 60);
  note.classList.toggle('warn', !pro && (!allowed || minutes <= 5));
  const link = element('a', { href: reason === 'login' ? '/login' : '/pagos', textContent: reason === 'login' ? 'Iniciar sesión' : 'Pasar a PRO' });
  if (pro) note.replaceChildren('PRO: Arena sin límite de tiempo.');
  else if (reason === 'login') note.replaceChildren('Inicia sesión para conectar Arena. ', link);
  else if (!allowed) note.replaceChildren('Se acabó tu hora gratis de hoy. Vuelve mañana o juega sin límite. ', link);
  else note.replaceChildren(`Te quedan ${minutes} min gratis de Arena hoy. `, link);
});
socket.on('viewers', (count) => {
  session.viewers = count;
  drawSession();
});
socket.on('game', (event) => {
  if (event.type === 'like') session.likes += event.count || 1;
  else if (event.type === 'gift') session.gifts += 1;
  else if (event.type === 'follow') session.follows += 1;
  else return;
  drawSession();
});
socket.on('sim:auto', (running) => {
  auto = running;
  $('auto').replaceChildren(running ? labeled('pause', 'Parar público automático') : labeled('play', 'Público automático'));
});

$('auto').onclick = () => socket.emit('sim:auto', !auto);
$('restart').onclick = () => socket.emit('restart');
for (const box of document.querySelectorAll('[data-widget]')) {
  box.onchange = () => socket.emit('config:set', { widgets: { [box.dataset.widget]: box.checked } });
}

const savedUser = bootArenaUser();
let connected = false; // se pulsó Conectar en esta sesión del panel
const playOrigin = () => location.origin;
const playBase = () => {
  const url = new URL('/arena/play.html', playOrigin());
  const user = arenaUser();
  if (user) url.searchParams.set('username', user);
  if (connected) url.searchParams.set('live', '1');
  return url;
};
const playUrl = () => playBase().href;
const STUDIO_ORIGIN = 'https://readtik-signer.onrender.com';
const broadcastUrl = () => {
  const user = arenaUser();
  return user ? `${STUDIO_ORIGIN}/arena/live/${encodeURIComponent(user)}` : '';
};

/** Enlace de Studio y vista previa del usuario elegido. */
const showUser = () => {
  $('overlay-url').value = broadcastUrl();
  const preview = $('preview');
  if (preview && preview.getAttribute('src') !== playUrl()) preview.src = playUrl();
};

$('username').value = savedUser;
if (normalizeArenaUser(savedUser)) socket.bindArenaRoom(savedUser);
const previewFrame = $('preview');
if (previewFrame) previewFrame.src = playUrl();
$('status').dataset.status = 'idle';
$('status').lastElementChild.textContent = arenaUser() ? 'Pulsa Conectar para entrar al directo' : 'Escribe tu @usuario de TikTok y pulsa Conectar';
$('connect').onsubmit = (e) => {
  e.preventDefault();
  const user = $('username').value;
  if (!socket.bindArenaRoom(user)) {
    $('status').dataset.status = 'error';
    $('status').lastElementChild.textContent = 'Usuario no válido (2–24 caracteres: letras, números, . o _)';
    return;
  }
  connected = true;
  showUser();
  socket.emit('tiktok:connect', arenaUser());
};
$('disconnect-btn').onclick = () => socket.emit('tiktok:disconnect');
window.addEventListener('storage', (event) => {
  if (event.key !== 'readtik_live_user') return;
  const next = (event.newValue || '').trim().replace(/^@/, '');
  if (!next) return;
  $('username').value = next;
  socket.bindArenaRoom(next);
  connected = true;
  showUser();
  socket.emit('tiktok:connect', arenaUser());
});

// URL del juego para OBS
$('overlay-url').value = broadcastUrl();
$('copy-url').onclick = async () => {
  const input = $('overlay-url');
  try {
    await navigator.clipboard.writeText(input.value);
  } catch {
    input.focus();
    input.select();
    document.execCommand('copy');
  }
  $('copy-url').replaceChildren(labeled('check', '¡Copiada!'));
  setTimeout(() => $('copy-url').replaceChildren(labeled('copy', 'Copiar')), 1500);
};

hydrateIcons();
renderChips();
renderGames();
renderHero();
restartSlides();
document.body.classList.remove('boot');
