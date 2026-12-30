import { NextRequest } from 'next/server';
import { arenaState, setArenaLiveUser } from '@/lib/arenaChannel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json({ username: arenaState().liveUsername });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const username = typeof body.username === 'string' ? body.username : '';
  return Response.json({ username: setArenaLiveUser(username) });
}
