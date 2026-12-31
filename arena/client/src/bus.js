import { giftByName } from '../../shared/gifts.js';
import { arenaUrl, arenaUser, isArenaViewer } from './apiRoot.js';

const TIERS = { medium: 10, large: 100 };

function toGameEvent(ev) {
  if (!ev?.type || ev.type === 'status' || ev.type === 'roomUser' || ev.type === 'share') return null;
  const uniqueId = ev.uniqueId || 'espectador';
  const nickname = String(ev.nickname || uniqueId).slice(0, 24);

  if (ev.type === 'member') return { type: 'member', uniqueId, nickname };
  if (ev.type === 'follow') return { type: 'follow', uniqueId, nickname };
  if (ev.type === 'chat') {
    const text = String(ev.comment || ev.text || '').trim().slice(0, 120);
    return text ? { type: 'chat', uniqueId, nickname, text } : null;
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

  const openChannel = () => {
    if (channel || !arenaUser()) return;
    channel = new EventSource(arenaUrl('/api/arena/channel'));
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
          if (data.username) joinLive(data.username, false);
          else if (!new URLSearchParams(location.search).get('username')) leaveLive(false);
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
    if (announce) {
      fetch(arenaUrl('/api/arena/live'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: '' }),
      }).catch(() => {});
    }
  };

  const joinLive = (username, announce) => {
    const clean = String(username || '').trim().replace(/^@/, '');
    if (!clean) return;
    if (!announce && live && liveUser === clean) return;
    clearTimeout(retry);
    live?.close();
    liveUser = clean;
    fire('status', { status: 'connecting', message: `Conectando con @${clean}...` });
    live = new EventSource(
      arenaUrl(`/api/tiktok/stream?username=${encodeURIComponent(clean)}&client=arena`)
    );
    live.onmessage = (message) => {
      try {
        const data = JSON.parse(message.data);
        if (data.type === 'status') {
          fire('status', { status: data.status, message: data.message || data.status });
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
      fire('status', { status: 'error', message: 'Conexión perdida con el servidor. Reintentando...' });
      clearTimeout(retry);
      retry = setTimeout(() => joinLive(clean, false), 3500);
    };
    if (announce) {
      sessionStorage.setItem('readtik_live_user', clean);
      localStorage.setItem('readtik_live_user', clean);
      localStorage.setItem('tiktokUser', clean);
      channel?.close();
      channel = null;
      openChannel();
      fetch(arenaUrl('/api/arena/live'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: clean }),
      }).catch(() => {});
    }
  };

  openChannel();
  const search = new URLSearchParams(location.search);
  const isViewOnly = isArenaViewer();
  const fromQuery = search.get('username');
  if (fromQuery && !isViewOnly) joinLive(fromQuery, false);

  return {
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
