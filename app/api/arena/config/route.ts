import { NextRequest } from 'next/server';
import { getArenaConfig, setArenaConfig } from '@/lib/arenaConfig';
import { broadcastArena } from '@/lib/arenaChannel';
import { arenaUserFrom } from '@/lib/arenaRoom';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = arenaUserFrom(req);
  if (!user) return Response.json({ ok: false, error: 'Falta el usuario' }, { status: 400 });
  return Response.json(getArenaConfig(user));
}

export async function POST(req: NextRequest) {
  const user = arenaUserFrom(req);
  if (!user) return Response.json({ ok: false, error: 'Falta el usuario' }, { status: 400 });
  const patch = await req.json().catch(() => ({}));
  const config = setArenaConfig(user, patch);
  broadcastArena(user, { channel: 'config', config });
  return Response.json(config);
}
