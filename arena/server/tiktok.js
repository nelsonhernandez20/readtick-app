// Adaptado de readtick-app/app/api/tiktok/stream/route.ts: misma firma, configuración y
// limpieza de la conexión; la salida SSE se sustituye por una función `emit`.
import { WebcastPushConnection } from 'tiktok-live-connector/legacy';
import { RouteConfig, SignConfig } from 'tiktok-live-connector';
import { toChatEvent, toGiftEvent, toLikeEvent, toMemberEvent, toSocialEvent } from './gameEvents.js';

const signServerUrl = () =>
  (process.env.TIKTOK_SIGN_SERVER_URL || 'http://127.0.0.1:8081').trim().replace(/\/+$/, '');

const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

try {
  RouteConfig.fetchWebcastSignatureFromProvider = async ({ url, userAgent }) => {
    const targetUrl = typeof url === 'string' ? url : url.toString();
    const ua = userAgent || DEFAULT_UA;
    try {
      const res = await fetch(`${signServerUrl()}/tiktok/sign_url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl, userAgent: ua }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.response?.signedUrl) return data;
      }
    } catch (err) {
      console.warn(`[Signer] No se pudo contactar ${signServerUrl()}:`, err.message);
    }
    return { code: 200, message: 'OK', response: { signedUrl: targetUrl, userAgent: ua, tokens: { 'X-Bogus': 'bypass' } } };
  };
} catch (e) {
  console.warn('No se pudo sustituir fetchWebcastSignatureFromProvider:', e);
}

// tiktok-live-connector/legacy a veces lanza en mensajes "top viewer" sin romper el stream
process.on('unhandledRejection', (reason) => console.warn('[TikTok] Aviso no fatal:', reason?.message || reason));

function friendlyError(username, errMsg) {
  if (/isn't online|offline|Failed to retrieve Room ID|LIVE has ended/.test(errMsg))
    return `@${username} no está en vivo ahora mismo. Inicia el directo y vuelve a intentar, o usa el Room ID numérico.`;
  if (/Business plan|PremiumFeature|Failed to sign/.test(errMsg))
    return 'No se pudo verificar la firma. Comprueba que el directo sea público y reintenta.';
  if (/Rate Limited|Too many connections/.test(errMsg))
    return 'Límite temporal de solicitudes. Espera un momento antes de reconectar.';
  return `Error al conectar: ${errMsg}`;
}

/** `onConnected(connection)` se llama al entrar a un directo (para pedir el catálogo de regalos). */
export function createTikTokBridge(emit, onConnected) {
  let connection = null;
  let lastStatus = { status: 'disconnected', message: 'Sin conexión a TikTok (usa el simulador)' };

  const setStatus = (status, message) => {
    lastStatus = { status, message };
    emit('status', lastStatus);
  };

  function close() {
    if (!connection) return;
    const old = connection;
    connection = null;
    try {
      old.removeAllListeners();
      old.wsClient?.terminate?.();
      old.disconnect().catch(() => {});
    } catch (e) {
      console.warn('Error al desconectar TikTok:', e.message);
    }
  }

  function connect(rawUsername) {
    const username = String(rawUsername || '').trim().replace(/^@/, '');
    if (!/^[\w.]{1,40}$/.test(username)) return setStatus('error', 'Usuario no válido');

    close();
    setStatus('connecting', `Conectando con @${username}...`);

    const base = signServerUrl();
    if (SignConfig.basePath !== base) {
      SignConfig.basePath = base;
      SignConfig.cachedInstance = undefined;
    }

    const config = { processInitialData: false, enableExtendedGiftInfo: false, fetchRoomInfoOnConnect: false };
    const apiKey = process.env.EULERSTREAM_API_KEY;
    const sessionId = process.env.TIKTOK_SESSION_ID;
    if (apiKey) {
      SignConfig.apiKey = apiKey;
      config.signApiKey = apiKey;
    }
    if (sessionId) {
      config.session = { cookie: { type: 'cookie', value: { sessionId, ttTargetIdc: 'useast1a' } } };
    }

    try {
      const current = new WebcastPushConnection(username, config);
      connection = current;

      current.on('member', (data) => emit('game', toMemberEvent(data)));
      current.on('gift', (data) => {
        const event = toGiftEvent(data);
        if (event) emit('game', event);
      });
      current.on('like', (data) => emit('game', toLikeEvent(data)));
      current.on('follow', (data) => emit('game', toSocialEvent('follow', data)));
      current.on('chat', (data) => {
        const event = toChatEvent(data);
        if (event) emit('game', event);
      });
      current.on('roomUser', (data) => {
        if (typeof data?.viewerCount === 'number') emit('viewers', data.viewerCount);
      });
      current.on('streamEnd', () => setStatus('ended', `El directo de @${username} ha finalizado.`));
      current.on('disconnected', () => setStatus('disconnected', 'Desconectado de TikTok Live.'));
      current.on('error', (err) => {
        console.error('[TikTok] Error:', err);
        setStatus('error', err?.message || 'Error en la conexión con TikTok');
      });

      const isRoomId = /^\d{15,}$/.test(username);
      (isRoomId ? current.connect(username) : current.connect())
        .then(() => {
          if (connection !== current) return;
          setStatus('connected', `Conectado al directo de @${username}`);
          onConnected?.(current);
        })
        .catch((err) => {
          if (connection !== current) return;
          close();
          setStatus('error', friendlyError(username, err?.message || 'No se pudo conectar'));
        });
    } catch (err) {
      console.error('[TikTok] No se pudo inicializar:', err);
      setStatus('error', err.message);
    }
  }

  return {
    connect,
    disconnect() {
      close();
      setStatus('disconnected', 'Desconectado');
    },
    get status() {
      return lastStatus;
    },
  };
}
