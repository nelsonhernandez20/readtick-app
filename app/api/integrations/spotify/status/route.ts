import { NextResponse } from 'next/server';
import { loadSpotifyTokens } from '@/lib/spotifyServer';
import { getSessionUserEmail } from '@/lib/sessionUser';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const email = await getSessionUserEmail(req);
  if (!email) {
    return NextResponse.json({ connected: false });
  }
  const row = await loadSpotifyTokens(email);
  if (!row) {
    return NextResponse.json({ connected: false });
  }
  return NextResponse.json({
    connected: true,
    displayName: row.display_name || row.spotify_user_id,
    premium: null,
  });
}