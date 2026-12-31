/** API de Arena en readtik-web cuando el HTML se sirve desde readtik-signer (menos Cloudflare en Studio). */
export function arenaApiRoot() {
  const forced = new URLSearchParams(location.search).get('api');
  if (forced) return forced.replace(/\/$/, '');
  const host = location.hostname;
  if (host.includes('readtik-signer') || host.includes('-signer.onrender.com')) {
    if (location.port === '5174') return `${location.protocol}//${location.hostname}:3000`;
    return 'https://readtik-web.onrender.com';
  }
  return '';
}

export function normalizeArenaUser(value) {
  const user = String(value || '').trim().replace(/^@/, '').toLowerCase();
  return /^[a-z0-9._]{2,24}$/.test(user) ? user : '';
}

/** Usuario de esta partida: el del enlace de Studio, el de la vista previa o el guardado en el panel. */
export function arenaUser() {
  const fromPath = location.pathname.match(/\/arena\/live\/([^/]+)\/?$/);
  if (fromPath) {
    try {
      return normalizeArenaUser(decodeURIComponent(fromPath[1]));
    } catch {
      return '';
    }
  }
  const fromQuery = normalizeArenaUser(new URLSearchParams(location.search).get('username'));
  if (fromQuery) return fromQuery;
  try {
    return normalizeArenaUser(
      sessionStorage.getItem('readtik_live_user') || localStorage.getItem('readtik_live_user') || localStorage.getItem('tiktokUser') || ''
    );
  } catch {
    return '';
  }
}

/** Modo transmisión: /arena/live o /arena/live/usuario, o el enlace antiguo play.html?view=1. */
export function isArenaViewer() {
  return /\/arena\/live(?:\/[^/]+)?\/?$/.test(location.pathname) || new URLSearchParams(location.search).get('view') === '1';
}

export function arenaUrl(path) {
  const root = arenaApiRoot();
  const p = path.startsWith('/') ? path : `/${path}`;
  const user = arenaUser();
  if (!user || !p.startsWith('/api/arena/')) return `${root}${p}`;
  return `${root}${p}${p.includes('?') ? '&' : '?'}user=${encodeURIComponent(user)}`;
}

const SIGNER_SYNC_PROD = 'https://readtik-signer.onrender.com';

/** Estado del juego → Studio: siempre por readtik-signer (una sola instancia en Render). */
export function arenaSyncUrl() {
  const forced = new URLSearchParams(location.search).get('sync');
  if (forced) return forced.replace(/\/$/, '');
  const host = location.hostname;
  if (host.includes('readtik-signer') || host.includes('-signer.onrender.com')) {
    if (location.port === '8080' || location.port === '5174') {
      return `${location.protocol}//${location.hostname}:${location.port === '5174' ? '8080' : location.port}`;
    }
    return SIGNER_SYNC_PROD;
  }
  if (host.endsWith('.onrender.com') || host.includes('readtik-web')) {
    return SIGNER_SYNC_PROD;
  }
  return '';
}

export function arenaSyncEndpoint() {
  const user = arenaUser();
  if (!user) return '';
  const base = arenaSyncUrl();
  return base ? `${base}/arena/sync/${encodeURIComponent(user)}` : arenaUrl('/api/arena/sync');
}
