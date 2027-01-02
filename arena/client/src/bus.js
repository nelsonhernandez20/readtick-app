import { giftByName } from '../../shared/gifts.js';
import { arenaUrl, arenaUser, isArenaViewer, normalizeArenaUser } from './apiRoot.js';

const TIERS = { medium: 10, large: 100 };

/** Foto de perfil: TikTok manda una dirección o una lista. */
function avatarOf(ev) {
  const url = [ev.profilePictureUrl].flat()[0];
  return typeof url === 'string' && url.startsWith('https://') ? url : '';
}

function toGameEvent(ev) {
  if (!ev?.type || ev.type === 'status' || ev.type === 'roomUser' || ev.type === 'share') return null;
  const uniqueId = ev.uniqueId || 'espectador';
  const nickname = String(ev.nickname || uniqueId).slice(0, 24);

  if (ev.type === 'member') return { type: 'member', uniqueId, nickname };
  if (ev.type === 'follow') return { type: 'follow', uniqueId, nickname };
  if (ev.type === 'chat') {
    const text = String(ev.comment || ev.text || '').trim().slice(0, 120);
    return text ? { type: 'chat', uniqueId, nickname, avatar: avatarOf(ev), text } : null;
  }
  if (ev.type === 'like') {
    return { type: 'like', uniqueId, nickname, count: Math.max(1, Number(ev.likeCount || ev.count) || 1) };
  }
  if (ev.type === 'gift') {
    if (ev.giftType === 1 && !ev.repeatEnd) return null;
    const diamonds = Math.max(1, Number(ev.diamondCount || ev.diamonds) || 1);
    const known = giftByName(ev.giftName);
    const tier = ev.tier || (diamonds >= TIERS.large ? 'large' : diamonds >= TIERS.medium ? 'medium' : 'small');
    return {
      type: 'gift',
      tier,
      uniqueId,
      nickname,
      avatar: avatarOf(ev),
      giftName: ev.giftName || 'Regalo',
      giftId: ev.giftId && String(ev.giftId).length < 24 && !/^\d+$/.test(String(ev.giftId)) ? ev.giftId : (known?.id || ''),
      giftPicture: known?.image || ev.giftPicture || ev.giftPictureUrl || '',
      repeatCount: ev.repeatCount || 1,
      diamonds,
    };
  }
  return null;
}

export function createBus() {
  const listeners = new Map();
  const fire = (name, payload) => {
    for (const fn of listeners.get(name) || []) fn(payload);
  };

  let live = null;
  let liveUser = '';
  let channel = null;
  let retry = null;
  let wasLive = false; // ya entró al directo: al volver, el servidor insiste
  const search = new URLSearchParams(location.search);
  const isPlay = /\/play\.html$/.test(location.pathname);
  const embedded = isPlay && window.parent !== window; // vista previa: la maneja el panel

  const announceLive = (username) => {
    fetch(arenaUrl('/api/arena/live'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username }),
    }).catch(() => {});
  };

  /** Lo que el servidor recordaba al abrir el canal. No conecta el panel ni corta un directo que sigue vivo aquí. */
  const onLiveSnapshot = (username) => {
    if (username) {
      if (isPlay && !embedded) joinLive(username, false);
    } else if (!isPlay && liveUser) announceLive(liveUser); // el servidor se reinició y lo olvidó
  };

  const openChannel = () => {
    if (!arenaUser()) return;
    channel?.close();
    channel = null;
    channel = new EventSource(arenaUrl('/api/arena/channel'));
    let snapshot = true;
    channel.onopen = () => { snapshot = true; };
    channel.onmessage = (message) => {
      try {
        const data = JSON.parse(message.data);
        if (data.channel === 'config') fire('config', data.config);
        else if (data.channel === 'gifts') fire('gifts', data.gifts || {});
        else if (data.channel === 'game') fire('game', data.event);
        else if (data.channel === 'sync') fire('sync', data);
        else if (data.channel === 'restart') fire('restart');
        else if (data.channel === 'auto') fire('sim:auto', data.running);
        else if (data.channel === 'live') {
          if (isArenaViewer()) return;
          const first = snapshot;
          snapshot = false;
          if (first) onLiveSnapshot(data.username);
          else if (data.username) joinLive(data.username, false);
          else leaveLive(false);
        }
      } catch {
        // ignore
      }
    };
  };

  const leaveLive = (announce) => {
    clearTimeout(retry);
    live?.close();
    live = null;
    liveUser = '';
    fire('status', { status: 'disconnected', message: announce ? 'Arena salió del directo. El lector puede seguir conectado.' : 'Desconectado de TikTok Live.' });
    if (announce) announceLive('');
  };

  const joinLive = (username, announce, resume = false) => {
    const clean = String(username || '').trim().replace(/^@/, '');
    if (!clean) return;
    if (!announce && live && liveUser === clean) return;
    clearTimeout(retry);
    live?.close();
    liveUser = clean;
    if (!resume) wasLive = false;
    fire('status', { status: 'connecting', message: `Conectando con @${clean}...` });
    live = new EventSource(
      arenaUrl(`/api/tiktok/stream?username=${encodeURIComponent(clean)}&client=arena${resume ? '&resume=1' : ''}`)
    );
    live.onmessage = (message) => {
      try {
        const data = JSON.parse(message.data);
        if (data.type === 'status') {
          wasLive = data.status === 'connected' || (data.status === 'connecting' && wasLive);
          fire('status', { status: data.status, message: data.message || data.status });
          return;
        }
        if (data.type === 'quota') {
          fire('quota', data);
          if (!data.allowed) {
            // Sin tiempo o sin sesión: no se reintenta, o el servidor lo negaría cada 3 s
            live?.close();
            live = null;
            liveUser = '';
            fire('status', { status: 'error', message: data.reason === 'login' ? 'Inicia sesión en ReadTik para conectar Arena.' : 'Se acabó tu hora gratis de hoy.' });
          }
          return;
        }
        if (data.type === 'roomUser') {
          fire('viewers', data.viewerCount);
          return;
        }
        const game = toGameEvent(data);
        if (game) fire('game', game);
      } catch {
        // ignore
      }
    };
    live.onerror = () => {
      live?.close();
      live = null;
      fire('status', { status: 'connecting', message: 'Se perdió la conexión con el servidor. Reconectando...' });
      clearTimeout(retry);
      retry = setTimeout(() => joinLive(clean, false, wasLive), 3500);
    };
    if (announce) {
      sessionStorage.setItem('readtik_live_user', clean);
      localStorage.setItem('readtik_live_user', clean);
      localStorage.setItem('tiktokUser', clean);
      channel?.close();
      channel = null;
      openChannel();
      announceLive(clean);
    }
  };

  openChannel();
  const isViewOnly = isArenaViewer();
  const fromQuery = search.get('username');
  // La vista previa solo entra al directo cuando el panel ya pulsó Conectar (live=1)
  if (fromQuery && !isViewOnly && (!embedded || search.get('live') === '1')) joinLive(fromQuery, false);

  const bindArenaRoom = (username) => {
    const clean = normalizeArenaUser(username);
    if (!clean) return false;
    try {
      sessionStorage.setItem('readtik_live_user', clean);
      localStorage.setItem('readtik_live_user', clean);
      localStorage.setItem('tiktokUser', clean);
    } catch {
      // ignore
    }
    openChannel();
    return true;
  };

  return {
    bindArenaRoom,
    on(name, fn) {
      const list = listeners.get(name) || [];
      list.push(fn);
      listeners.set(name, list);
    },
    emit(name, payload) {
      if (name === 'tiktok:connect') joinLive(payload, true);
      if (name === 'tiktok:disconnect') leaveLive(true);
      if (name === 'config:set') {
        fetch(arenaUrl('/api/arena/config'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload || {}),
        }).catch(() => {});
      }
      if (name === 'sim') {
        fetch(arenaUrl('/api/arena/sim'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind: payload }),
        }).catch(() => {});
      }
      if (name === 'sim:auto') {
        fetch(arenaUrl('/api/arena/sim'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ auto: Boolean(payload) }),
        }).catch(() => {});
      }
      if (name === 'restart') {
        fetch(arenaUrl('/api/arena/restart'), { method: 'POST' }).catch(() => {});
      }
    },
  };
}

export function bootArenaUser() {
  try {
    return sessionStorage.getItem('readtik_live_user') || localStorage.getItem('readtik_live_user') || localStorage.getItem('tiktokUser') || '';
  } catch {
    return '';
  }
}
