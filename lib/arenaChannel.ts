import { getArenaConfig } from '@/lib/arenaConfig';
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

type ArenaRuntime = {
  clients: Set<Client>;
  liveUsername: string;
  autoTimer: NodeJS.Timeout | null;
};

const runtimeGlobal = globalThis as typeof globalThis & { __readtikArenaRuntime?: ArenaRuntime };
const runtime: ArenaRuntime = runtimeGlobal.__readtikArenaRuntime ?? {
  clients: new Set<Client>(),
  liveUsername: '',
  autoTimer: null,
};
runtimeGlobal.__readtikArenaRuntime = runtime;

const clients = runtime.clients;

let latestSync: { game: string; state: unknown; at: number } | null = null;

export function setArenaSync(game: string, state: unknown) {
  latestSync = { game, state, at: Date.now() };
  broadcastArena({ channel: 'sync', game, state, at: latestSync!.at, ver: 0 });
}

export function getArenaSync() {
  if (!latestSync || Date.now() - latestSync.at > 8000) return null;
  return latestSync;
}

export function arenaState() {
  return {
    config: getArenaConfig(),
    gifts: {},
    auto: runtime.autoTimer !== null,
    liveUsername: runtime.liveUsername,
  };
}

export function broadcastArena(message: ChannelMessage) {
  clients.forEach((client) => client.send(message));
}

export function setArenaLiveUser(username: string) {
  runtime.liveUsername = username.trim().replace(/^@/, '');
  broadcastArena({ channel: 'live', username: runtime.liveUsername });
  return runtime.liveUsername;
}

export function emitArenaGame(event: unknown) {
  if (event) broadcastArena({ channel: 'game', event });
}

export function sendArenaSim(kind: string) {
  emitArenaGame(buildSimEvent(kind));
}

export function setArenaAuto(on: boolean) {
  if (runtime.autoTimer) {
    clearInterval(runtime.autoTimer);
    runtime.autoTimer = null;
  }
  if (on) {
    runtime.autoTimer = setInterval(() => sendArenaSim(randomSimKind()), 700);
  }
  broadcastArena({ channel: 'auto', running: runtime.autoTimer !== null });
  return runtime.autoTimer !== null;
}

export function subscribeArenaChannel(signal: AbortSignal): Response {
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
        if (client) clients.delete(client);
        try {
          controller.close();
        } catch {
          // ignore
        }
      };

      client = { send, close };
      clients.add(client);
      const state = arenaState();
      send({ channel: 'config', config: state.config });
      send({ channel: 'gifts', gifts: {} });
      send({ channel: 'auto', running: state.auto });
      send({ channel: 'live', username: state.liveUsername });
      if (latestSync && Date.now() - latestSync.at < 5000) {
        send({ channel: 'sync', game: latestSync.game, state: latestSync.state });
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
      if (client) clients.delete(client);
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
