import { WebcastPushConnection } from 'tiktok-live-connector/legacy';
import { RouteConfig, SignConfig } from 'tiktok-live-connector';
import { TikTokLiveEvent } from '@/types/tiktok';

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

type HubEvent = TikTokLiveEvent | {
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
  heartbeat: NodeJS.Timeout | null;
  lastStatus: HubEvent | null;
  apiKey: string;
  sessionId: string;
  starting: boolean;
  stop: () => void;
};

const hubGlobal = globalThis as typeof globalThis & {
  __readtikLiveRooms?: Map<string, Room>;
  __readtikLiveHooked?: boolean;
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

/** Si TikTok cortó la sala, el siguiente que se conecta tiene que volver a entrar. Si no, todos reciben el corte viejo. */
function restartRoom(room: Room) {
  if (room.starting) return;
  room.stop();
  room.lastStatus = null;
  void startRoom(room, room.apiKey, room.sessionId);
}

async function startRoom(room: Room, apiKey: string, sessionId: string) {
  room.starting = true;
  hookParserWarnings();
  setStatus(room, {
    type: 'status',
    status: 'connecting',
    message: `Conectando con el directo de @${room.username}...`,
    timestamp: Date.now(),
  });

  try {
    const signServerUrl = process.env.TIKTOK_SIGN_SERVER_URL || 'http://localhost:8080';
    configureSignServerBasePath(signServerUrl);

    setStatus(room, {
      type: 'status',
      status: 'connecting',
      message: 'Preparando servidor de firmas (Render Free puede tardar ~30s)...',
      timestamp: Date.now(),
    });
    await ensureSignServerReady(signServerUrl);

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
        room.starting = false;
        if (rooms.get(room.username) !== room) return;
        setStatus(room, {
          type: 'status',
          status: 'connected',
          roomId: state.roomId,
          message: `¡Conectado exitosamente al directo de @${room.username}!`,
          timestamp: Date.now(),
        });
      })
      .catch((err) => {
        room.starting = false;
        if (rooms.get(room.username) !== room) return;
        const errMsg = err?.message || 'No se pudo conectar a la transmisión';
        let friendlyMsg = `Error al conectar: ${errMsg}`;

        if (errMsg.includes("isn't online") || errMsg.includes('offline') || errMsg.includes('Failed to retrieve Room ID') || errMsg.includes('LIVE has ended')) {
          friendlyMsg = `@${room.username} no está transmitiendo en vivo actualmente. Inicia tu directo en TikTok y vuelve a intentar, o ingresa el Room ID numérico del live.`;
        } else if (errMsg.includes('Business plan') || errMsg.includes('PremiumFeature') || errMsg.includes('Failed to sign')) {
          friendlyMsg = `No se pudo verificar la firma de la transmisión. Verifica que el directo esté público y vuelve a intentar.`;
        } else if (errMsg.includes('Rate Limited') || errMsg.includes('Too many connections')) {
          friendlyMsg = `Límite de solicitudes temporales alcanzado. Espera unos momentos antes de volver a conectar.`;
        } else if (errMsg.includes('502') || errMsg.includes('Bad Gateway')) {
          friendlyMsg =
            'El servidor de firmas está despertando o no está disponible (502). Espera ~1 minuto, abre https://readtik-signer.onrender.com/health y vuelve a conectar.';
        }

        setStatus(room, {
          type: 'status',
          status: 'error',
          message: friendlyMsg,
          timestamp: Date.now(),
        });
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
      setStatus(room, {
        type: 'status',
        status: 'ended',
        message: `El directo de @${room.username} ha finalizado.`,
        timestamp: Date.now(),
      });
    });

    connection.on('disconnected', () => {
      setStatus(room, {
        type: 'status',
        status: 'disconnected',
        message: 'Desconectado de TikTok Live.',
        timestamp: Date.now(),
      });
    });

    connection.on('error', (err) => {
      console.error('TikTok connection error:', err);
      setStatus(room, {
        type: 'status',
        status: 'error',
        message: err?.message || 'Error en la conexión con TikTok',
        timestamp: Date.now(),
      });
    });
  } catch (err: unknown) {
    const error = err as Error;
    room.starting = false;
    console.error('Failed to initialize TikTok connection:', error);
    setStatus(room, {
      type: 'status',
      status: 'error',
      message: error?.message || 'Error al inicializar la conexión',
      timestamp: Date.now(),
    });
  }
}

export function stopLive(username?: string): { stopped: boolean; message: string } {
  if (username) {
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

export function subscribeLive(options: {
  username: string;
  arena: boolean;
  apiKey: string;
  sessionId: string;
  signal: AbortSignal;
}): Response {
  const encoder = new TextEncoder();
  let heartbeat: NodeJS.Timeout | null = null;
  let closed = false;
  let subscriber: Subscriber | null = null;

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
        if (subscriber) leaveRoom(options.username, subscriber);
        try {
          controller.close();
        } catch {
          // ignore
        }
      };

      subscriber = { arena: options.arena, send, close };
      heartbeat = setInterval(ping, 15000);

      let room = rooms.get(options.username);
      if (!room) {
        room = {
          username: options.username,
          subscribers: new Set(),
          connection: null,
          heartbeat: null,
          lastStatus: null,
          apiKey: options.apiKey,
          sessionId: options.sessionId,
          starting: false,
          stop() {
            if (this.connection) {
              try {
                this.connection.removeAllListeners();
                (this.connection as any).wsClient?.terminate?.();
                this.connection.disconnect().catch(() => {});
              } catch (e) {
                console.warn('Error disconnecting TikTok client:', e);
              }
              this.connection = null;
            }
          },
        };
        rooms.set(options.username, room);
        room.subscribers.add(subscriber);
        void startRoom(room, options.apiKey, options.sessionId);
      } else {
        room.subscribers.add(subscriber);
        if (roomStopped(room)) restartRoom(room);
        else if (room.lastStatus) send(room.lastStatus);
      }

      options.signal.addEventListener('abort', close);
    },
    cancel() {
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      if (subscriber) leaveRoom(options.username, subscriber);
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
