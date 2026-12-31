import { NextRequest } from 'next/server';
import { sendArenaSim, setArenaAuto } from '@/lib/arenaChannel';
import { arenaUserFrom } from '@/lib/arenaRoom';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = arenaUserFrom(req);
  if (!user) return Response.json({ ok: false, error: 'Falta el usuario' }, { status: 400 });
  const body = await req.json().catch(() => ({}));
  if (typeof body.auto === 'boolean') {
    return Response.json({ running: setArenaAuto(user, body.auto) });
  }
  if (typeof body.kind === 'string') {
    sendArenaSim(user, body.kind);
  }
  return Response.json({ ok: true });
}
