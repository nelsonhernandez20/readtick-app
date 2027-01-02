import { NextRequest } from 'next/server';
import { openArenaMeter, type ArenaMeter, type ArenaQuotaEvent } from '@/lib/arenaQuota';
import { getSessionUserEmail } from '@/lib/sessionUser';
import { isSupabaseConfigured } from '@/utils/supabase/client';
import { stopLive, subscribeLive } from '@/lib/liveHub';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Un solo aviso y fin: la página de Arena lo lee y no reintenta. */
function arenaDenied(event: ArenaQuotaEvent) {
  return new Response(`data: ${JSON.stringify(event)}\n\n`, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export async function POST(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  let username = searchParams.get('username') || '';
  username = username.trim().replace(/^@/, '');

  const result = stopLive(username || undefined);
  return new Response(JSON.stringify({ success: true, message: result.message }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  let username = searchParams.get('username') || '';
  username = username.trim().replace(/^@/, '');

  if (!username) {
    return new Response(JSON.stringify({ error: 'Username is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const arena = searchParams.get('client') === 'arena';
  let meter: ArenaMeter | undefined;
  if (arena && isSupabaseConfigured()) {
    const email = await getSessionUserEmail(req);
    if (!email) return arenaDenied({ type: 'quota', allowed: false, pro: false, remaining: 0, reason: 'login' });
    meter = await openArenaMeter(email);
    if (!meter.state.allowed) return arenaDenied(meter.state);
  }

  return subscribeLive({
    username,
    arena,
    meter,
    apiKey: process.env.EULERSTREAM_API_KEY || searchParams.get('apiKey') || '',
    sessionId: process.env.TIKTOK_SESSION_ID || searchParams.get('sessionId') || '',
    signal: req.signal,
    resume: searchParams.get('resume') === '1',
  });
}
