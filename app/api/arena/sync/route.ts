import { NextRequest } from 'next/server';
import { getArenaSync, setArenaSync } from '@/lib/arenaChannel';
import { arenaUserFrom } from '@/lib/arenaRoom';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = arenaUserFrom(req);
  if (!user) return Response.json({ ok: false });
  const row = getArenaSync(user);
  if (!row) return Response.json({ ok: false });
  return Response.json({ ok: true, game: row.game, state: row.state, at: row.at });
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const user = arenaUserFrom(req) || '';
  const game = typeof body.game === 'string' ? body.game : '';
  const state = body.state;
  if (!user || !game || state === undefined) {
    return Response.json({ ok: false, error: 'Faltan user, game o state' }, { status: 400 });
  }
  setArenaSync(user, game, state);
  return Response.json({ ok: true });
}
