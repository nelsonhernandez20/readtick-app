import { broadcastArena } from '@/lib/arenaChannel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  broadcastArena({ channel: 'restart' });
  return Response.json({ ok: true });
}
