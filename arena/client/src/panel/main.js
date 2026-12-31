import { CATEGORIES, CATEGORY_ICONS, GAMES, TRIGGERS, gameById } from '../../../shared/games.js';
import { GIFTS, giftById, giftsFor } from '../../../shared/gifts.js';
import { hydrateIcons, icon, labeled } from '../icons.js';
import { bootArenaUser, createBus } from '../bus.js';
import { bindArenaTts, unlockArenaTts } from '../arenaTts.js';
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
    $('overlay-url').value = playUrl();
    const preview = $('preview');
    const hostSrc = playUrl();
    if (preview && preview.getAttribute('src') !== hostSrc) preview.src = hostSrc;
    $('overlay-url').value = broadcastUrl();
  }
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
$('username').value = savedUser;
$('connect').onsubmit = (e) => {
  e.preventDefault();
  unlockArenaTts();
  localStorage.setItem('tiktokUser', $('username').value);
  socket.emit('tiktok:connect', $('username').value);
};
$('disconnect-btn').onclick = () => socket.emit('tiktok:disconnect');
$('username').oninput = () => {
  $('overlay-url').value = broadcastUrl();
  const preview = $('preview');
  if (preview) preview.src = playUrl();
};
if (savedUser && (sessionStorage.getItem('readtik_live_user') || localStorage.getItem('readtik_live_user'))) {
  unlockArenaTts();
  socket.emit('tiktok:connect', savedUser);
}
window.addEventListener('storage', (event) => {
  if (event.key !== 'readtik_live_user') return;
  const next = (event.newValue || '').trim().replace(/^@/, '');
  if (!next) return;
  $('username').value = next;
  $('overlay-url').value = broadcastUrl();
  socket.emit('tiktok:connect', next);
});

const playOrigin = () => (location.port === '5174' ? `${location.protocol}//${location.hostname}:3000` : location.origin);
const playBase = () => {
  const url = new URL('/arena/play.html', playOrigin());
  const user = ($('username').value || savedUser).trim().replace(/^@/, '');
  if (user) url.searchParams.set('username', user);
  return url;
};
/** Vista previa del panel: aquí juegas (host). */
const playUrl = () => playBase().href;
/** TikTok Studio: HTML en readtik-signer (suele evitar captcha Cloudflare de readtik-web). */
const STUDIO_ORIGIN = 'https://readtik-signer.onrender.com';
const broadcastUrl = () => {
  const url = new URL('/arena/play.html', STUDIO_ORIGIN);
  url.searchParams.set('view', '1');
  const user = ($('username').value || savedUser).trim().replace(/^@/, '');
  if (user) url.searchParams.set('username', user);
  return url.href;
};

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
