import { NextRequest } from 'next/server';
import { broadcastArena } from '@/lib/arenaChannel';
import { arenaUserFrom } from '@/lib/arenaRoom';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = arenaUserFrom(req);
  if (!user) return Response.json({ ok: false, error: 'Falta el usuario' }, { status: 400 });
  broadcastArena(user, { channel: 'restart' });
  return Response.json({ ok: true });
}
