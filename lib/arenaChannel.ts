import { getArenaConfig } from '@/lib/arenaConfig';
import { normalizeArenaUser } from '@/lib/arenaRoom';
import { buildSimEvent, randomSimKind } from '@/lib/arenaSim';

type ChannelMessage =
  | { channel: 'config'; config: ReturnType<typeof getArenaConfig> }
  | { channel: 'gifts'; gifts: Record<string, never> }
  | { channel: 'game'; event: unknown }
  | { channel: 'sync'; game: string; state: unknown; at?: number; ver?: number }
  | { channel: 'restart' }
  | { channel: 'auto'; running: boolean }
  | { channel: 'live'; username: string };

type Client = {
  send: (message: ChannelMessage) => void;
  close: () => void;
};

type ArenaRoom = {
  clients: Set<Client>;
  liveUsername: string;
  autoTimer: NodeJS.Timeout | null;
  latestSync: { game: string; state: unknown; at: number } | null;
};

const globalRooms = globalThis as typeof globalThis & { __readtikArenaChannels?: Map<string, ArenaRoom> };
const rooms = globalRooms.__readtikArenaChannels ?? new Map<string, ArenaRoom>();
globalRooms.__readtikArenaChannels = rooms;

function roomOf(user: string) {
  const key = normalizeArenaUser(user);
  if (!key) return null;
  let room = rooms.get(key);
  if (!room) {
    room = { clients: new Set(), liveUsername: '', autoTimer: null, latestSync: null };
    rooms.set(key, room);
  }
  return room;
}

export function setArenaSync(user: string, game: string, state: unknown) {
  const room = roomOf(user);
  if (!room) return;
  room.latestSync = { game, state, at: Date.now() };
  broadcastArena(user, { channel: 'sync', game, state, at: room.latestSync.at, ver: 0 });
}

export function getArenaSync(user: string) {
  const room = roomOf(user);
  if (!room?.latestSync || Date.now() - room.latestSync.at > 8000) return null;
  return room.latestSync;
}

export function arenaState(user: string) {
  const room = roomOf(user);
  return {
    config: getArenaConfig(user),
    gifts: {},
    auto: Boolean(room?.autoTimer),
    liveUsername: room?.liveUsername || '',
  };
}

export function broadcastArena(user: string, message: ChannelMessage) {
  roomOf(user)?.clients.forEach((client) => client.send(message));
}

export function setArenaLiveUser(user: string, username: string) {
  const room = roomOf(user);
  if (!room) return '';
  room.liveUsername = username.trim() ? normalizeArenaUser(username) : '';
  broadcastArena(user, { channel: 'live', username: room.liveUsername });
  return room.liveUsername;
}

export function emitArenaGame(user: string, event: unknown) {
  if (event) broadcastArena(user, { channel: 'game', event });
}

export function sendArenaSim(user: string, kind: string) {
  emitArenaGame(user, buildSimEvent(kind, user));
}

export function setArenaAuto(user: string, on: boolean) {
  const room = roomOf(user);
  if (!room) return false;
  if (room.autoTimer) {
    clearInterval(room.autoTimer);
    room.autoTimer = null;
  }
  if (on) {
    room.autoTimer = setInterval(() => sendArenaSim(user, randomSimKind()), 700);
  }
  broadcastArena(user, { channel: 'auto', running: room.autoTimer !== null });
  return room.autoTimer !== null;
}

export function subscribeArenaChannel(user: string, signal: AbortSignal): Response {
  const room = roomOf(user);
  if (!room) {
    return Response.json({ ok: false, error: 'Falta el usuario' }, { status: 400 });
  }
  const encoder = new TextEncoder();
  let heartbeat: NodeJS.Timeout | null = null;
  let closed = false;
  let client: Client | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (message: ChannelMessage) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(message)}\n\n`));
        } catch {
          close();
        }
      };
      const close = () => {
        if (closed) return;
        closed = true;
        if (heartbeat) clearInterval(heartbeat);
        if (client) room.clients.delete(client);
        try {
          controller.close();
        } catch {
          // ignore
        }
      };

      client = { send, close };
      room.clients.add(client);
      const state = arenaState(user);
      send({ channel: 'config', config: state.config });
      send({ channel: 'gifts', gifts: {} });
      send({ channel: 'auto', running: state.auto });
      send({ channel: 'live', username: state.liveUsername });
      if (room.latestSync && Date.now() - room.latestSync.at < 5000) {
        send({ channel: 'sync', game: room.latestSync.game, state: room.latestSync.state });
      }
      heartbeat = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(': heartbeat\n\n'));
        } catch {
          close();
        }
      }, 15000);
      signal.addEventListener('abort', close);
    },
    cancel() {
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      if (client) room.clients.delete(client);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
