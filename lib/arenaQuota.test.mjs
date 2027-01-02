// La hora diaria de Arena, con una base de datos de mentira y el reloj controlado.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, mock, test } from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('./arenaQuota.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;

let rows; // tabla uso_diario_arena
let pro;
const db = {
  from: () => {
    const where = {};
    const query = {
      select: () => query,
      eq: (key, value) => { where[key] = value; return query; },
      maybeSingle: async () => ({ data: rows.get(`${where.user_email}|${where.date_key}`) ?? null }),
      upsert: async (row) => { rows.set(`${row.user_email}|${row.date_key}`, row); return {}; },
    };
    return query;
  },
};
/** Cada carga es un servidor recién arrancado. */
function server() {
  const mod = { exports: {} };
  new Function('require', 'exports', code)((name) => ({
    '@/lib/plan': { FREE_ARENA_SECONDS: 3600 },
    '@/lib/subscription': { checkUserSubscription: async () => ({ isPro: pro }) },
    '@/utils/supabase/server': { createClient: () => db },
    '@/utils/supabase/service': { createServiceRoleClient: () => db },
  })[name], mod.exports);
  return mod.exports.openArenaMeter;
}
const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const pass = async (seconds) => {
  for (let left = seconds; left > 0; left -= 10) { mock.timers.tick(10_000); await flush(); }
};
function windowOf(meter, live = true) {
  const win = { live, events: [], closed: false };
  win.leave = meter.join({ isLive: () => win.live, send: (e) => win.events.push(e), close: () => { win.closed = true; win.leave(); } });
  return win;
}

beforeEach(() => {
  rows = new Map();
  pro = false;
  mock.timers.enable({ apis: ['setInterval', 'Date'], now: new Date('2027-01-02T15:00:00Z') });
});
afterEach(() => mock.timers.reset());

test('corta a la hora, y panel y vista previa gastan el mismo tiempo', async () => {
  const open = server();
  const [a, b] = await Promise.all([open('a@x.com'), open('a@x.com')]);
  const panel = windowOf(a);
  const preview = windowOf(b);
  await pass(3590);
  assert.equal(panel.closed, false);
  assert.equal(panel.events.at(-1).remaining, 10);
  await pass(10);
  assert.equal(panel.closed && preview.closed, true);
  assert.equal(panel.events.at(-1).reason, 'limit');
  assert.equal((await open('a@x.com')).state.allowed, false);
});

test('sin directo conectado no gasta', async () => {
  const win = windowOf(await server()('a@x.com'), false);
  await pass(7200);
  assert.equal(win.closed, false);
  assert.equal(win.events.at(-1).remaining, 3600);
});

test('reiniciar el servidor no devuelve el tiempo', async () => {
  const win = windowOf(await server()('a@x.com'));
  await pass(1200);
  win.leave();
  await flush();
  assert.equal((await server()('a@x.com')).state.remaining, 2400);
});

test('PRO no tiene límite, y pagar durante el directo evita el corte', async () => {
  const win = windowOf(await server()('a@x.com'));
  await pass(1800);
  pro = true;
  await pass(7200);
  assert.equal(win.closed, false);
  assert.equal(win.events.at(-1).pro, true);
});

test('vuelve la hora a medianoche de Venezuela', async () => {
  const open = server();
  windowOf(await open('a@x.com'));
  await pass(3600);
  mock.timers.setTime(new Date('2027-01-03T03:59:00Z').getTime());
  assert.equal((await open('a@x.com')).state.allowed, false);
  mock.timers.setTime(new Date('2027-01-03T04:00:00Z').getTime());
  assert.equal((await open('a@x.com')).state.remaining, 3600);
});
