import { WebcastPushConnection } from 'tiktok-live-connector/legacy';
import { RouteConfig, SignConfig } from 'tiktok-live-connector';
import { TikTokLiveEvent } from '@/types/tiktok';
import type { ArenaMeter, ArenaQuotaEvent } from '@/lib/arenaQuota';

try {
  (RouteConfig as any).fetchWebcastSignatureFromProvider = async ({ url, userAgent }: any) => {
    const signServer = process.env.TIKTOK_SIGN_SERVER_URL || 'http://localhost:8080';
    const targetUrl = typeof url === 'string' ? url : url.toString();
    const ua =
      userAgent ||
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

    try {
      const res = await fetch(`${signServer}/tiktok/sign_url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl, userAgent: ua }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data?.response?.signedUrl) {
          return data;
        }
      }
    } catch (err) {
      console.warn(`[Signer] Could not contact sign server at ${signServer}:`, err);
    }

    return {
      code: 200,
      message: 'OK',
      response: {
        signedUrl: targetUrl,
        userAgent: ua,
        tokens: { 'X-Bogus': 'bypass' },
      },
    };
  };
} catch (e) {
  console.warn('Could not override fetchWebcastSignatureFromProvider:', e);
}

function normalizeSignServerUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

async function ensureSignServerReady(signServerUrl: string): Promise<void> {
  const base = normalizeSignServerUrl(signServerUrl);
  if (base.startsWith('http://localhost') || base.startsWith('http://127.0.0.1')) {
    return;
  }

  const attempts = 4;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(`${base}/health`, {
        method: 'GET',
        cache: 'no-store',
        signal: AbortSignal.timeout(60_000),
      });
      if (res.ok) return;
    } catch (err) {
      console.warn(`[Signer] Health check ${i}/${attempts} failed for ${base}:`, err);
    }
    if (i < attempts) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }

  throw new Error(
    'El servidor de firmas (readtik-signer) no respondió. En Render Free puede tardar hasta 1 minuto en despertar: abre https://readtik-signer.onrender.com/health en el navegador y vuelve a conectar.',
  );
}

function configureSignServerBasePath(signServerUrl: string): void {
  const base = normalizeSignServerUrl(signServerUrl);
  const cfg = SignConfig as { basePath?: string; cachedInstance?: unknown };
  if (cfg.basePath !== base) {
    cfg.basePath = base;
    cfg.cachedInstance = undefined;
  }
}

type HubEvent = TikTokLiveEvent | ArenaQuotaEvent | {
  type: 'member';
  id: string;
  uniqueId: string;
  nickname: string;
  profilePictureUrl?: string;
  timestamp: number;
};

type Subscriber = {
  arena: boolean;
  send: (event: HubEvent) => void;
  close: () => void;
};

type Room = {
  username: string;
  subscribers: Set<Subscriber>;
  connection: WebcastPushConnection | null;
  lastStatus: HubEvent | null;
  apiKey: string;
  sessionId: string;
  starting: boolean;
  /** Cambia en cada intento: lo que llegue de una conexión anterior se ignora. */
  run: number;
  /** Ya estuvo dentro del directo: un corte se reintenta hasta que termine o se vayan todos. */
  wasLive: boolean;
  failures: number;
  offlineReplies: number;
  retryTimer: NodeJS.Timeout | null;
  silenceTimer: NodeJS.Timeout | null;
  lastData: number;
  stop: () => void;
};

/** Espera antes de cada nuevo intento; el último valor se repite. */
const RETRY_MS = [2_000, 5_000, 10_000, 20_000, 40_000, 60_000];
const RATE_LIMIT_MS = 60_000;
/** Sin haber entrado nunca al directo no se insiste para siempre. */
const MAX_FIRST_FAILURES = 8;
/** Tras un corte, TikTok puede decir un momento que no hay directo aunque siga. */
const MAX_OFFLINE_REPLIES = 5;
/** TikTok manda datos cada pocos segundos: tanto silencio es una conexión muerta que nadie cerró. */
const SILENCE_MS = 180_000;

/** TikTok no distingue mayúsculas: "Ana" y "ana" comparten una sola conexión. */
const roomKey = (username: string) => username.trim().toLowerCase();

const hubGlobal = globalThis as typeof globalThis & {
  __readtikLiveRooms?: Map<string, Room>;
  __readtikLiveHooked?: boolean;
  __readtikKeepAwake?: NodeJS.Timeout;
};
const rooms = hubGlobal.__readtikLiveRooms ?? new Map<string, Room>();
hubGlobal.__readtikLiveRooms = rooms;

function hookParserWarnings() {
  if (hubGlobal.__readtikLiveHooked) return;
  hubGlobal.__readtikLiveHooked = true;
  process.on('unhandledRejection', (reason) => {
    console.warn('[TikTok] Parser non-fatal (top viewer / proto):', reason);
  });
}

function broadcast(room: Room, event: HubEvent, arenaOnly = false) {
  room.subscribers.forEach((subscriber) => {
    if (arenaOnly && !subscriber.arena) return;
    subscriber.send(event);
  });
}

function setStatus(room: Room, event: HubEvent) {
  room.lastStatus = event;
  broadcast(room, event);
}

function stopRoom(username: string, message = 'Desconectado de TikTok Live.') {
  const room = rooms.get(username);
  if (!room) return false;
  rooms.delete(username);
  room.stop();
  const ended: HubEvent = {
    type: 'status',
    status: 'disconnected',
    message,
    timestamp: Date.now(),
  };
  room.subscribers.forEach((subscriber) => {
    subscriber.send(ended);
    subscriber.close();
  });
  room.subscribers.clear();
  return true;
}

function leaveRoom(username: string, subscriber: Subscriber) {
  const room = rooms.get(username);
  if (!room) return;
  room.subscribers.delete(subscriber);
  if (room.subscribers.size === 0) {
    rooms.delete(username);
    room.stop();
  }
}

function roomStopped(room: Room) {
  const status = room.lastStatus && 'status' in room.lastStatus ? room.lastStatus.status : '';
  return status === 'disconnected' || status === 'error' || status === 'ended';
}

/** Entrar ya: alguien pulsó Conectar con la sala parada o esperando el próximo intento. */
function restartRoom(room: Room) {
  if (room.starting) return;
  room.stop();
  room.lastStatus = null;
  room.failures = 0;
  room.offlineReplies = 0;
  void startRoom(room, room.apiKey, room.sessionId);
}

function giveUp(room: Room, status: 'error' | 'ended', message: string) {
  room.stop();
  room.wasLive = false;
  setStatus(room, { type: 'status', status, message, timestamp: Date.now() });
}

/** Vuelve a entrar solo, cada vez más espaciado para no gastar el límite de conexiones de TikTok. */
function scheduleRetry(room: Room, reason: string, minDelay = 0) {
  room.stop();
  const delay = Math.max(minDelay, RETRY_MS[Math.min(room.failures, RETRY_MS.length - 1)]);
  room.failures += 1;
  console.warn(`[Live] @${room.username}: ${reason} Intento ${room.failures} en ${delay / 1000}s.`);
  // "connecting" y no un estado nuevo: la app Android instalada ya sabe mostrarlo
  setStatus(room, {
    type: 'status',
    status: 'connecting',
    message: `${reason} Reconectando en ${delay / 1000} s...`,
    timestamp: Date.now(),
  });
  room.retryTimer = setTimeout(() => {
    room.retryTimer = null;
    void startRoom(room, room.apiKey, room.sessionId);
  }, delay);
}

function onConnectFailed(room: Room, errMsg: string) {
  const has = (...parts: string[]) => parts.some((part) => errMsg.includes(part));

  if (has("isn't online", 'offline', 'Failed to retrieve Room ID', 'LIVE has ended')) {
    room.offlineReplies += 1;
    if (!room.wasLive) {
      giveUp(room, 'error', `@${room.username} no está transmitiendo en vivo actualmente. Inicia tu directo en TikTok y vuelve a intentar, o ingresa el Room ID numérico del live.`);
    } else if (room.offlineReplies >= MAX_OFFLINE_REPLIES) {
      giveUp(room, 'ended', `El directo de @${room.username} parece haber terminado. Si sigues en vivo, pulsa Conectar.`);
    } else {
      scheduleRetry(room, 'TikTok no encuentra el directo.');
    }
    return;
  }

  let reason = 'No se pudo conectar con TikTok.';
  let minDelay = 0;
  if (has('Rate Limited', 'Too many connections', 'rate limit')) {
    reason = 'TikTok limitó las conexiones por un momento.';
    minDelay = RATE_LIMIT_MS;
  } else if (has('Business plan', 'PremiumFeature', 'Failed to sign')) {
    reason = 'No se pudo verificar la firma de la transmisión.';
  } else if (has('502', 'Bad Gateway', 'servidor de firmas')) {
    reason = 'El servidor de firmas está despertando.';
  }

  if (!room.wasLive && room.failures >= MAX_FIRST_FAILURES) {
    giveUp(room, 'error', `${reason} Verifica que el directo esté público y vuelve a conectar. (${errMsg})`);
  } else {
    scheduleRetry(room, reason, minDelay);
  }
}

async function startRoom(room: Room, apiKey: string, sessionId: string) {
  const run = ++room.run;
  const stale = () => room.run !== run || rooms.get(room.username) !== room;
  room.starting = true;
  hookParserWarnings();
  setStatus(room, {
    type: 'status',
    status: 'connecting',
    message: `${room.wasLive ? 'Reconectando' : 'Conectando'} con el directo de @${room.username}...`,
    timestamp: Date.now(),
  });

  try {
    const signServerUrl = process.env.TIKTOK_SIGN_SERVER_URL || 'http://localhost:8080';
    configureSignServerBasePath(signServerUrl);

    if (!room.wasLive) {
      setStatus(room, {
        type: 'status',
        status: 'connecting',
        message: 'Preparando servidor de firmas (Render Free puede tardar ~30s)...',
        timestamp: Date.now(),
      });
    }
    await ensureSignServerReady(signServerUrl);
    if (stale()) return;

    if (apiKey) {
      SignConfig.apiKey = apiKey;
    }

    const connectionConfig: Record<string, any> = {
      processInitialData: false,
      enableExtendedGiftInfo: false,
      fetchRoomInfoOnConnect: false,
    };

    if (apiKey) connectionConfig.signApiKey = apiKey;
    if (sessionId) {
      connectionConfig.session = {
        cookie: {
          type: 'cookie',
          value: {
            sessionId,
            ttTargetIdc: 'useast1a',
          },
        },
      };
    }

    const connection = new WebcastPushConnection(room.username, connectionConfig);
    room.connection = connection;

    const isNumericRoomId = /^\d{15,}$/.test(room.username);
    const connectPromise = isNumericRoomId ? connection.connect(room.username) : connection.connect();

    connectPromise
      .then((state) => {
        if (stale()) {
          // Se fueron mientras entraba: sin esto quedaría abierta para siempre
          connection.disconnect().catch(() => {});
          return;
        }
        room.starting = false;
        room.wasLive = true;
        room.offlineReplies = 0;
        room.lastData = Date.now();
        const since = Date.now();
        room.silenceTimer = setInterval(() => {
          // Aguantó un minuto: el próximo corte vuelve a la espera corta. Antes no, o reintentaría cada 2 s sin parar
          if (Date.now() - since >= 60_000) room.failures = 0;
          if (Date.now() - room.lastData > SILENCE_MS) scheduleRetry(room, 'TikTok dejó de enviar datos.');
        }, 30_000);
        setStatus(room, {
          type: 'status',
          status: 'connected',
          roomId: state.roomId,
          message: `¡Conectado exitosamente al directo de @${room.username}!`,
          timestamp: Date.now(),
        });
      })
      .catch((err) => {
        if (stale()) return;
        onConnectFailed(room, err?.message || 'No se pudo conectar a la transmisión');
      });

    connection.on('websocketData', () => {
      room.lastData = Date.now();
    });

    connection.on('chat', (data: any) => {
      const commentText = (data.comment || data.content || data.text || '').trim();
      broadcast(room, {
        type: 'chat',
        id: data.msgId || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        uniqueId: data.uniqueId || data.user?.displayId || 'anónimo',
        nickname: data.nickname || data.user?.nickname || data.uniqueId || 'Anónimo',
        comment: commentText,
        profilePictureUrl: data.profilePictureUrl || data.userDetails?.profilePictureUrls,
        isModerator: !!data.isModerator,
        isSubscriber: !!data.isSubscriber,
        timestamp: Date.now(),
      });
    });

    connection.on('emote', (data: any) => {
      broadcast(room, {
        type: 'chat',
        id: data.msgId || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        uniqueId: data.uniqueId || data.user?.displayId || 'anónimo',
        nickname: data.nickname || data.user?.nickname || data.uniqueId || 'Anónimo',
        comment: '😊 (emoticono)',
        profilePictureUrl: data.profilePictureUrl || data.userDetails?.profilePictureUrls,
        isModerator: !!data.isModerator,
        isSubscriber: !!data.isSubscriber,
        timestamp: Date.now(),
      });
    });

    connection.on('gift', (data: any) => {
      const giftName = data.giftName || data.giftDetails?.giftName || data.extendedGiftInfo?.name || data.gift?.name || 'Regalo';
      const diamondUnit = data.diamondCount ?? data.giftDetails?.diamondCount ?? data.extendedGiftInfo?.diamond_count ?? data.gift?.diamond_count ?? 1;
      const repeatCount = data.repeatCount || data.gift?.repeat_count || 1;
      const giftType = data.giftType ?? data.giftDetails?.giftType ?? data.gift?.gift_type;
      const giftPictureUrl = data.giftPictureUrl || data.giftDetails?.giftImage?.url?.[0] || data.extendedGiftInfo?.image?.url_list?.[0] || data.gift?.picture_url;

      broadcast(room, {
        type: 'gift',
        id: `${data.msgId || Date.now()}-${data.giftId || 'gift'}-r${repeatCount}-${data.repeatEnd ? 'end' : 'tick'}`,
        uniqueId: data.uniqueId || data.user?.displayId || 'anónimo',
        nickname: data.nickname || data.user?.nickname || data.uniqueId || 'Anónimo',
        profilePictureUrl: data.profilePictureUrl || data.userDetails?.profilePictureUrls,
        giftId: data.giftId || data.gift?.gift_id || '0',
        giftName,
        diamondCount: diamondUnit * repeatCount,
        repeatCount,
        repeatEnd:
          data.repeatEnd != null
            ? Boolean(data.repeatEnd)
            : typeof giftType === 'number'
              ? giftType !== 1
              : true,
        giftType: typeof giftType === 'number' ? giftType : undefined,
        giftPictureUrl,
        timestamp: Date.now(),
      });
    });

    connection.on('like', (data) => {
      broadcast(room, {
        type: 'like',
        id: `like-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        uniqueId: data.uniqueId || 'espectador',
        nickname: data.nickname || data.uniqueId || 'Espectador',
        profilePictureUrl: data.profilePictureUrl,
        likeCount: data.likeCount || 1,
        totalLikeCount: data.totalLikeCount || 0,
        timestamp: Date.now(),
      });
    });

    connection.on('follow', (data) => {
      broadcast(room, {
        type: 'follow',
        id: `follow-${Date.now()}-${data.uniqueId}`,
        uniqueId: data.uniqueId || 'espectador',
        nickname: data.nickname || data.uniqueId || 'Nuevo seguidor',
        profilePictureUrl: data.profilePictureUrl,
        timestamp: Date.now(),
      });
    });

    connection.on('share', (data) => {
      broadcast(room, {
        type: 'share',
        id: `share-${Date.now()}-${data.uniqueId}`,
        uniqueId: data.uniqueId || 'espectador',
        nickname: data.nickname || data.uniqueId || 'Espectador',
        profilePictureUrl: data.profilePictureUrl,
        timestamp: Date.now(),
      });
    });

    connection.on('member', (data: any) => {
      broadcast(room, {
        type: 'member',
        id: data.msgId || `member-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        uniqueId: data.uniqueId || data.user?.displayId || 'espectador',
        nickname: data.nickname || data.user?.nickname || data.uniqueId || 'Espectador',
        profilePictureUrl: data.profilePictureUrl || data.userDetails?.profilePictureUrls,
        timestamp: Date.now(),
      }, true);
    });

    connection.on('roomUser', (data) => {
      if (data && typeof data.viewerCount === 'number') {
        broadcast(room, {
          type: 'roomUser',
          viewerCount: data.viewerCount,
          timestamp: Date.now(),
        });
      }
    });

    connection.on('streamEnd', () => {
      giveUp(room, 'ended', `El directo de @${room.username} ha finalizado.`);
    });

    connection.on('disconnected', () => {
      if (!stale()) scheduleRetry(room, 'Se cortó la conexión con TikTok.');
    });

    // Un mensaje ilegible no es un corte. Si la conexión cae de verdad, llega también 'disconnected'.
    connection.on('error', (err) => {
      console.warn(`[Live] @${room.username}: error no fatal de TikTok:`, err?.info || err?.message || err);
    });
  } catch (err: unknown) {
    if (stale()) return;
    console.error('Failed to initialize TikTok connection:', err);
    onConnectFailed(room, (err as Error)?.message || 'Error al inicializar la conexión');
  }
}

export function stopLive(username?: string): { stopped: boolean; message: string } {
  if (username) {
    username = roomKey(username);
    const stopped = stopRoom(username);
    return {
      stopped,
      message: stopped ? `Desconectado @${username}` : 'No había conexiones activas',
    };
  }

  const users = Array.from(rooms.keys());
  for (const user of users) stopRoom(user);
  return { stopped: users.length > 0, message: 'Todas las transmisiones desconectadas' };
}

/** Render Free duerme el servidor a los 15 min sin peticiones nuevas, y un lector abierto no cuenta como petición. */
const KEEP_AWAKE_MS = 10 * 60_000;

/** Con un directo en marcha, el servidor se pide una página por su dirección pública. Sin directos, lo deja dormir. */
function keepAwake() {
  const url = process.env.RENDER_EXTERNAL_URL?.trim();
  if (!url || hubGlobal.__readtikKeepAwake) return;
  hubGlobal.__readtikKeepAwake = setInterval(() => {
    if (Array.from(rooms.values()).some((room) => !roomStopped(room))) {
      fetch(`${url}/login`, { cache: 'no-store' })
        .then((res) => res.body?.cancel())
        .catch((err) => console.warn('[Live] No se pudo mantener despierto el servidor:', err?.message));
      return;
    }
    clearInterval(hubGlobal.__readtikKeepAwake);
    hubGlobal.__readtikKeepAwake = undefined;
  }, KEEP_AWAKE_MS);
}

export function subscribeLive(options: {
  username: string;
  arena: boolean;
  apiKey: string;
  sessionId: string;
  signal: AbortSignal;
  /** El navegador ya estaba conectado y vuelve tras perder el servidor: el directo existe, hay que insistir. */
  resume?: boolean;
  /** Tiempo diario de Arena: corta esta conexión cuando se acaba. */
  meter?: ArenaMeter;
}): Response {
  const username = roomKey(options.username);
  const encoder = new TextEncoder();
  let heartbeat: NodeJS.Timeout | null = null;
  let closed = false;
  let subscriber: Subscriber | null = null;
  let leaveMeter: (() => void) | undefined;

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: HubEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          close();
        }
      };

      const ping = () => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(': heartbeat\n\n'));
        } catch {
          close();
        }
      };

      const close = () => {
        if (closed) return;
        closed = true;
        if (heartbeat) {
          clearInterval(heartbeat);
          heartbeat = null;
        }
        leaveMeter?.();
        if (subscriber) leaveRoom(username, subscriber);
        try {
          controller.close();
        } catch {
          // ignore
        }
      };

      subscriber = { arena: options.arena, send, close };
      heartbeat = setInterval(ping, 15000);

      let room = rooms.get(username);
      if (!room) {
        room = {
          username,
          subscribers: new Set(),
          connection: null,
          lastStatus: null,
          apiKey: options.apiKey,
          sessionId: options.sessionId,
          starting: false,
          run: 0,
          wasLive: Boolean(options.resume),
          failures: 0,
          offlineReplies: 0,
          retryTimer: null,
          silenceTimer: null,
          lastData: 0,
          stop() {
            this.run += 1;
            this.starting = false;
            if (this.retryTimer) clearTimeout(this.retryTimer);
            if (this.silenceTimer) clearInterval(this.silenceTimer);
            this.retryTimer = null;
            this.silenceTimer = null;
            if (this.connection) {
              try {
                this.connection.removeAllListeners();
                this.connection.disconnect().catch(() => {});
              } catch (e) {
                console.warn('Error disconnecting TikTok client:', e);
              }
              this.connection = null;
            }
          },
        };
        rooms.set(username, room);
        room.subscribers.add(subscriber);
        void startRoom(room, options.apiKey, options.sessionId);
      } else {
        room.subscribers.add(subscriber);
        if (options.resume) room.wasLive = true;
        if (roomStopped(room) || (room.retryTimer && !options.resume)) restartRoom(room);
        else if (room.lastStatus) send(room.lastStatus);
      }

      const joined = room;
      leaveMeter = options.meter?.join({
        isLive: () => Boolean(joined.lastStatus && 'status' in joined.lastStatus && joined.lastStatus.status === 'connected'),
        send,
        close,
      });

      keepAwake();
      options.signal.addEventListener('abort', close);
      if (options.signal.aborted) close(); // se fue mientras se miraba su tiempo
    },
    cancel() {
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      leaveMeter?.();
      if (subscriber) leaveRoom(username, subscriber);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
