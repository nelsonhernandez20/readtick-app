import { NextRequest } from 'next/server';
import { sendArenaSim, setArenaAuto } from '@/lib/arenaChannel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  if (typeof body.auto === 'boolean') {
    return Response.json({ running: setArenaAuto(body.auto) });
  }
  if (typeof body.kind === 'string') {
    sendArenaSim(body.kind);
  }
  return Response.json({ ok: true });
}
