import { NextRequest } from 'next/server';
import { stopLive, subscribeLive } from '@/lib/liveHub';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  let username = searchParams.get('username') || '';
  username = username.trim().replace(/^@/, '');

  const result = stopLive(username || undefined);
  return new Response(JSON.stringify({ success: true, message: result.message }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  let username = searchParams.get('username') || '';
  username = username.trim().replace(/^@/, '');

  if (!username) {
    return new Response(JSON.stringify({ error: 'Username is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return subscribeLive({
    username,
    arena: searchParams.get('client') === 'arena',
    apiKey: process.env.EULERSTREAM_API_KEY || searchParams.get('apiKey') || '',
    sessionId: process.env.TIKTOK_SESSION_ID || searchParams.get('sessionId') || '',
    signal: req.signal,
    resume: searchParams.get('resume') === '1',
  });
}
