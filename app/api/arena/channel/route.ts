import { NextRequest } from 'next/server';
import { subscribeArenaChannel } from '@/lib/arenaChannel';
import { arenaUserFrom } from '@/lib/arenaRoom';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return subscribeArenaChannel(arenaUserFrom(req), req.signal);
}
