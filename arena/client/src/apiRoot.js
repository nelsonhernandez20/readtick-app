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

/** Modo transmisión: /arena/live, o el enlace antiguo play.html?view=1. LIVE Studio guarda en disco todo enlace con «?». */
export function isArenaViewer() {
  return /\/arena\/live\/?$/.test(location.pathname) || new URLSearchParams(location.search).get('view') === '1';
}

export function arenaUrl(path) {
  const root = arenaApiRoot();
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${root}${p}`;
}

const SIGNER_SYNC_PROD = 'https://readtik-signer.onrender.com';

/** Estado Castillo → Studio: siempre por readtik-signer (una sola instancia en Render). */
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
  const base = arenaSyncUrl();
  return base ? `${base}/arena/sync` : arenaUrl('/api/arena/sync');
}