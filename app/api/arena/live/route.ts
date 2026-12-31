import { NextRequest } from 'next/server';
import { arenaState, setArenaLiveUser } from '@/lib/arenaChannel';
import { arenaUserFrom } from '@/lib/arenaRoom';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = arenaUserFrom(req);
  if (!user) return Response.json({ ok: false, error: 'Falta el usuario' }, { status: 400 });
  return Response.json({ username: arenaState(user).liveUsername });
}

export async function POST(req: NextRequest) {
  const user = arenaUserFrom(req);
  if (!user) return Response.json({ ok: false, error: 'Falta el usuario' }, { status: 400 });
  const body = await req.json().catch(() => ({}));
  const username = typeof body.username === 'string' ? body.username : '';
  return Response.json({ username: setArenaLiveUser(user, username) });
}
