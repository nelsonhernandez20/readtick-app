// Cortes del directo con un TikTok de mentira y el reloj controlado.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, mock, test } from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('./liveHub.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;

let made; // conexiones abiertas a TikTok
let failWith; // mensaje de error de las próximas
class FakeTikTok extends EventEmitter {
  closed = false;
  constructor(user) { super(); this.user = user; made.push(this); }
  async connect() { if (failWith) throw new Error(failWith); return { roomId: '1' }; }
  async disconnect() { this.closed = true; }
}
const hub = { exports: {} };
new Function('require', 'exports', code)(
  (name) => (name.endsWith('/legacy') ? { WebcastPushConnection: FakeTikTok } : { RouteConfig: {}, SignConfig: {} }),
  hub.exports,
);
const { subscribeLive, stopLive } = hub.exports;

const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const pass = async (ms) => {
  for (let left = ms; left > 0; left -= 1000) { mock.timers.tick(Math.min(1000, left)); await flush(); }
};
async function join(username, resume = false) {
  const abort = new AbortController();
  const events = [];
  const reader = subscribeLive({ username, arena: false, apiKey: '', sessionId: '', signal: abort.signal, resume }).body.getReader();
  (async () => {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      const text = new TextDecoder().decode(value);
      if (text.startsWith('data: ')) events.push(JSON.parse(text.slice(6)));
    }
  })();
  await flush();
  return { events, leave: () => abort.abort(), status: () => events.filter((e) => e.type === 'status').at(-1) };
}
const chat = (connection, comment) => connection.emit('chat', { comment, uniqueId: 'ana' });

beforeEach(() => {
  made = [];
  failWith = '';
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  mock.method(console, 'warn', () => {});
  mock.method(console, 'error', () => {});
});
afterEach(() => { stopLive(); mock.timers.reset(); mock.restoreAll(); });

test('si TikTok corta, avisa y vuelve a entrar solo', async () => {
  const web = await join('ana');
  assert.equal(web.status().status, 'connected');
  made[0].emit('disconnected', {});
  await flush();
  assert.equal(web.status().status, 'connecting');
  assert.match(web.status().message, /Reconectando/);
  await pass(2000);
  assert.equal(made.length, 2);
  assert.equal(web.status().status, 'connected');
  chat(made[1], 'sigo aquí');
  await flush();
  assert.equal(web.events.at(-1).comment, 'sigo aquí');
});

test('un error no fatal no cambia el estado', async () => {
  const web = await join('ana');
  made[0].emit('error', { info: 'Websocket message decoding failed' });
  chat(made[0], 'hola');
  await flush();
  assert.equal(web.status().status, 'connected');
  assert.equal(made.length, 1);
});

test('reintenta tras varios fallos, con esperas crecientes', async () => {
  const web = await join('ana');
  failWith = 'fetch failed';
  made[0].emit('disconnected', {});
  await pass(600_000);
  assert.ok(made.length > 8 && made.length < 17, `${made.length} intentos en 10 minutos`);
  failWith = '';
  await pass(60_000);
  assert.equal(web.status().status, 'connected');
});

test('cortes seguidos no provocan un intento cada 2 segundos', async () => {
  await join('ana');
  for (let i = 0; i < 300; i++) { made.at(-1).emit('disconnected', {}); await pass(1000); }
  assert.ok(made.length < 12, `${made.length} conexiones en 5 minutos`);
});

test('el directo que termina no se reintenta', async () => {
  const web = await join('ana');
  made[0].emit('streamEnd', {});
  made[0].emit('disconnected', {});
  await pass(300_000);
  assert.equal(web.status().status, 'ended');
  assert.equal(made.length, 1);
});

test('sin directo al conectar por primera vez, lo dice y no insiste', async () => {
  failWith = "The requested user isn't online :(";
  const web = await join('ana');
  await pass(300_000);
  assert.equal(web.status().status, 'error');
  assert.equal(made.length, 1);
});

test('al volver de un reinicio del servidor sí insiste, pero no para siempre', async () => {
  failWith = 'Failed to retrieve Room ID';
  const web = await join('ana', true);
  assert.equal(web.status().status, 'connecting');
  await pass(300_000);
  assert.equal(web.status().status, 'ended');
  assert.equal(made.length, 5);
});

test('una conexión muda se da por muerta y se renueva', async () => {
  const web = await join('ana');
  await pass(120_000);
  made[0].emit('websocketData');
  await pass(120_000);
  assert.equal(made.length, 1);
  await pass(120_000);
  assert.equal(made.length, 2);
  assert.ok(made[0].closed);
  assert.equal(web.status().status, 'connected');
});

test('Desconectar o cerrar la página cancela los reintentos', async () => {
  const web = await join('ana');
  made[0].emit('disconnected', {});
  await flush();
  web.leave();
  await pass(300_000);
  assert.equal(made.length, 1);
});

test('pulsar Conectar durante la espera entra enseguida, y las mayúsculas dan igual', async () => {
  await join('ana');
  made[0].emit('disconnected', {});
  const again = await join('Ana');
  assert.equal(made.length, 2);
  assert.equal(again.status().status, 'connected');
});

test('con un directo en marcha el servidor no se duerme; al terminar, sí', async () => {
  process.env.RENDER_EXTERNAL_URL = 'https://ejemplo.test';
  const calls = [];
  mock.method(globalThis, 'fetch', async (url) => { calls.push(url); return new Response('ok'); });
  try {
    await join('ana');
    for (let i = 0; i < 31; i++) { await pass(60_000); made[0].emit('websocketData'); }
    assert.equal(made.length, 1);
    assert.equal(calls.length, 3);
    assert.equal(calls[0], 'https://ejemplo.test/login');
    made.at(-1).emit('streamEnd', {});
    await pass(3_600_000);
    assert.equal(calls.length, 3);
  } finally { delete process.env.RENDER_EXTERNAL_URL; }
});
