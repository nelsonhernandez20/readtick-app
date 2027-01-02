import { FREE_ARENA_SECONDS } from '@/lib/plan';
import { checkUserSubscription } from '@/lib/subscription';
import { createClient } from '@/utils/supabase/server';
import { createServiceRoleClient } from '@/utils/supabase/service';

export type ArenaQuotaEvent = {
  type: 'quota';
  allowed: boolean;
  pro: boolean;
  remaining: number;
  reason?: 'login' | 'limit';
};

/** Una ventana de Arena conectada al directo. Panel y vista previa son dos, pero gastan el mismo tiempo. */
type Connection = {
  isLive: () => boolean;
  send: (event: ArenaQuotaEvent) => void;
  close: () => void;
};

type Account = {
  day: string;
  used: number;
  saved: number;
  pro: boolean;
  checking: boolean;
  connections: Set<Connection>;
  timer: NodeJS.Timeout | null;
};

export type ArenaMeter = {
  state: ArenaQuotaEvent;
  join: (connection: Connection) => () => void;
};

const TICK_SECONDS = 10;
const SAVE_SECONDS = 60;
const TABLE = 'uso_diario_arena';
const accounts = new Map<string, Promise<Account>>();

/** El día cambia a medianoche de Venezuela, no a la del servidor. */
function today() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Caracas', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
}

async function loadAccount(email: string): Promise<Account> {
  const day = today();
  let used = 0;
  const db = createServiceRoleClient();
  if (db) {
    const { data, error } = await db.from(TABLE).select('seconds').eq('user_email', email).eq('date_key', day).maybeSingle();
    if (error) console.warn('[Arena] No se pudo leer el tiempo de hoy:', error.message);
    used = Number(data?.seconds) || 0;
  } else {
    console.warn('[Arena] Sin SUPABASE_SERVICE_ROLE_KEY el tiempo gratis se olvida al reiniciar el servidor.');
  }
  return { day, used, saved: used, pro: false, checking: false, connections: new Set(), timer: null };
}

async function save(email: string, account: Account) {
  if (account.used === account.saved) return;
  const db = createServiceRoleClient();
  if (!db) return;
  account.saved = account.used;
  const { error } = await db.from(TABLE).upsert(
    { user_email: email, date_key: account.day, seconds: account.used, updated_at: new Date().toISOString() },
    { onConflict: 'user_email,date_key' },
  );
  if (error) console.warn('[Arena] No se pudo guardar el tiempo de hoy:', error.message);
}

function rollDay(account: Account) {
  const day = today();
  if (account.day === day) return;
  account.day = day;
  account.used = 0;
  account.saved = 0;
}

function stateOf(account: Account): ArenaQuotaEvent {
  const remaining = Math.max(0, FREE_ARENA_SECONDS - account.used);
  const allowed = account.pro || remaining > 0;
  return { type: 'quota', allowed, pro: account.pro, remaining, ...(!allowed && { reason: 'limit' as const }) };
}

async function tick(email: string, account: Account, isPro: () => Promise<boolean>) {
  if (account.pro || account.checking) return;
  rollDay(account);
  if (Array.from(account.connections).some((connection) => connection.isLive())) account.used += TICK_SECONDS;
  if (account.used - account.saved >= SAVE_SECONDS) void save(email, account);

  if (account.used >= FREE_ARENA_SECONDS) {
    // Pudo pagar durante el directo: se mira otra vez antes de cortar
    account.checking = true;
    account.pro = await isPro().catch(() => false);
    account.checking = false;
  }
  const state = stateOf(account);
  for (const connection of Array.from(account.connections)) {
    connection.send(state);
    if (!state.allowed) connection.close();
  }
}

/** Tiempo de Arena de quien tiene la sesión abierta. */
export async function openArenaMeter(email: string): Promise<ArenaMeter> {
  const session = createClient();
  const isPro = async () => (await checkUserSubscription(email, createServiceRoleClient() ?? session)).isPro;

  let loading = accounts.get(email);
  if (!loading) {
    loading = loadAccount(email);
    accounts.set(email, loading);
    loading.catch(() => accounts.delete(email));
  }
  const [account, pro] = await Promise.all([loading, isPro()]);
  rollDay(account);
  account.pro = pro;

  return {
    state: stateOf(account),
    join(connection) {
      account.connections.add(connection);
      connection.send(stateOf(account));
      account.timer ??= setInterval(() => void tick(email, account, isPro), TICK_SECONDS * 1000);
      return () => {
        if (!account.connections.delete(connection) || account.connections.size) return;
        if (account.timer) clearInterval(account.timer);
        account.timer = null;
        void save(email, account);
      };
    },
  };
}
