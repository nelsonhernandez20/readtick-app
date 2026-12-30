import { NextRequest } from 'next/server';
import { subscribeArenaChannel } from '@/lib/arenaChannel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  return subscribeArenaChannel(req.signal);
}
