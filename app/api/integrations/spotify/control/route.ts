import { NextRequest, NextResponse } from 'next/server';
import {
  deleteSpotifyTokens,
  spotifyQueueSongQuery,
  spotifySkipNext,
  spotifyTogglePlay,
} from '@/lib/spotifyServer';
import { getSessionUserEmail } from '@/lib/sessionUser';

export const dynamic = 'force-dynamic';

type Body = {
  action?: 'request' | 'skip' | 'play_pause' | 'disconnect';
  query?: string;
};

export async function POST(req: NextRequest) {
  const email = await getSessionUserEmail(req);
  if (!email) {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
  }

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }

  const action = body.action;
  if (!action) {
    return NextResponse.json({ error: 'Falta action' }, { status: 400 });
  }

  try {
    if (action === 'disconnect') {
      await deleteSpotifyTokens(email);
      return NextResponse.json({ ok: true, message: 'Spotify desconectado' });
    }
    if (action === 'skip') {
      await spotifySkipNext(email);
      return NextResponse.json({ ok: true, message: 'Siguiente canción' });
    }
    if (action === 'play_pause') {
      await spotifyTogglePlay(email);
      return NextResponse.json({ ok: true, message: 'Play/Pausa' });
    }
    if (action === 'request') {
      const query = body.query?.trim();
      if (!query || query.length < 2) {
        return NextResponse.json({ error: 'Escribe un nombre de canción' }, { status: 400 });
      }
      const track = await spotifyQueueSongQuery(email, query);
      const label = track.artists ? `${track.name} — ${track.artists}` : track.name;
      return NextResponse.json({
        ok: true,
        trackName: label,
        message: `Encolada: ${label}`,
      });
    }
    return NextResponse.json({ error: 'Acción no soportada' }, { status: 400 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Error Spotify';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}