import { NextRequest } from 'next/server';
import { getArenaConfig, setArenaConfig } from '@/lib/arenaConfig';
import { broadcastArena } from '@/lib/arenaChannel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(getArenaConfig());
}

export async function POST(req: NextRequest) {
  const patch = await req.json().catch(() => ({}));
  const config = setArenaConfig(patch);
  broadcastArena({ channel: 'config', config });
  return Response.json(config);
}
