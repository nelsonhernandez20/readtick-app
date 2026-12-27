import { NextResponse } from 'next/server';
import { buildSpotifyAuthorizeUrl } from '@/lib/spotifyServer';
import { getPublicOrigin } from '@/lib/requestOrigin';
import { getSessionUserEmail } from '@/lib/sessionUser';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const email = await getSessionUserEmail();
  if (!email) {
    return NextResponse.json({ error: 'Inicia sesión en ReadTik primero' }, { status: 401 });
  }

  try {
    const origin = getPublicOrigin(req);
    const state = Buffer.from(JSON.stringify({ email }), 'utf8').toString('base64url');
    const url = buildSpotifyAuthorizeUrl(origin, state);
    return NextResponse.redirect(url);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Spotify no configurado';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}