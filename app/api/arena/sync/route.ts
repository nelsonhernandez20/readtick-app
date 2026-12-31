import { NextRequest } from 'next/server';
import { setArenaSync } from '@/lib/arenaChannel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const game = typeof body.game === 'string' ? body.game : '';
  const state = body.state;
  if (!game || state === undefined) {
    return Response.json({ ok: false, error: 'Faltan game o state' }, { status: 400 });
  }
  setArenaSync(game, state);
  return Response.json({ ok: true });
}