import { NextRequest, NextResponse } from 'next/server';
import { getPublicOrigin } from '@/lib/requestOrigin';
import {
  exchangeSpotifyCode,
  fetchSpotifyProfile,
  getSpotifyRedirectUri,
  loadSpotifyTokens,
  saveSpotifyTokens,
} from '@/lib/spotifyServer';
import { createServiceRoleClient } from '@/utils/supabase/service';

export const dynamic = 'force-dynamic';

function decodeState(state: string): { email?: string } {
  try {
    const json = Buffer.from(state, 'base64url').toString('utf8');
    return JSON.parse(json) as { email?: string };
  } catch {
    return {};
  }
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');
  const err = req.nextUrl.searchParams.get('error');

  const origin = getPublicOrigin(req);
  const closeHtml = (message: string, ok: boolean) =>
    new NextResponse(
      `<!DOCTYPE html><html><body style="font-family:system-ui;background:#191A23;color:#F3F3F3;padding:2rem;text-align:center"><p>${message}</p><script>setTimeout(()=>window.close(),${ok ? 1200 : 3500});</script></body></html>`,
      { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );

  if (err) {
    return closeHtml('Conexión con Spotify cancelada.', false);
  }
  if (!code || !state) {
    return closeHtml('Faltan parámetros de Spotify.', false);
  }

  const { email } = decodeState(state);
  if (!email) {
    return closeHtml('Sesión inválida. Vuelve a intentar desde ReadTik.', false);
  }

  try {
    if (!createServiceRoleClient()) {
      return closeHtml(
        'Falta SUPABASE_SERVICE_ROLE_KEY en el servidor (Render → Environment).',
        false
      );
    }

    const redirectUri = getSpotifyRedirectUri(origin);
    const tokens = await exchangeSpotifyCode(code, redirectUri);
    let refreshToken = tokens.refresh_token;
    if (!refreshToken) {
      const existing = await loadSpotifyTokens(email);
      refreshToken = existing?.refresh_token ?? '';
    }
    if (!refreshToken) {
      return closeHtml(
        'Spotify no devolvió refresh token. En spotify.com/account/apps quita ReadTik y vuelve a conectar.',
        false
      );
    }

    const profile = await fetchSpotifyProfile(tokens.access_token);
    await saveSpotifyTokens(email, {
      access_token: tokens.access_token,
      refresh_token: refreshToken,
      expires_in: tokens.expires_in,
      spotify_user_id: profile.id || undefined,
      display_name: profile.display_name || email.split('@')[0],
    });

    let note = '';
    if (profile.product === 'premium') {
      note = ' Cuenta Premium detectada.';
    } else if (profile.profileSkippedReason) {
      const ownerPremium = profile.profileSkippedReason.includes(
        'premium subscription required for the owner'
      );
      note = ownerPremium
        ? ' Conectado. Spotify exige Premium en la cuenta dueña de la app en developer.spotify.com (puede tardar unas horas tras activarlo). El LIVE también necesita Premium para reproducir.'
        : ` Conectado. (${profile.profileSkippedReason.slice(0, 140)})`;
    } else {
      note = ' Aviso: hace falta Spotify Premium en el dispositivo del LIVE para cola y skip.';
    }
    return closeHtml(`Spotify conectado.${note} Puedes cerrar esta ventana.`, true);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Error desconocido';
    return closeHtml(`No se pudo conectar Spotify: ${msg}`, false);
  }
}