import { formatNonJsonError, readJsonResponse } from '@/lib/httpJson';
import { createServiceRoleClient } from '@/utils/supabase/service';

const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API = 'https://api.spotify.com/v1';

export type SpotifyTokens = {
  access_token: string;
  refresh_token: string;
  expires_at: string;
  spotify_user_id?: string | null;
  display_name?: string | null;
};

function spotifyConfigured(): boolean {
  return Boolean(
    process.env.SPOTIFY_CLIENT_ID?.trim() && process.env.SPOTIFY_CLIENT_SECRET?.trim()
  );
}

export async function loadSpotifyTokens(userEmail: string): Promise<SpotifyTokens | null> {
  const db = createServiceRoleClient();
  if (!db) return null;
  const { data, error } = await db
    .from('spotify_integrations')
    .select('access_token, refresh_token, expires_at, spotify_user_id, display_name')
    .eq('user_email', userEmail.toLowerCase())
    .maybeSingle();
  if (error || !data) return null;
  return data as SpotifyTokens;
}

export async function saveSpotifyTokens(
  userEmail: string,
  tokens: {
    access_token: string;
    refresh_token: string;
    expires_in: number;
    spotify_user_id?: string;
    display_name?: string;
  }
): Promise<void> {
  const db = createServiceRoleClient();
  if (!db) throw new Error('Supabase service role no configurado');
  const expiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString();
  const row = {
    user_email: userEmail.toLowerCase(),
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_at: expiresAt,
    spotify_user_id: tokens.spotify_user_id ?? null,
    display_name: tokens.display_name ?? null,
    updated_at: new Date().toISOString(),
  };
  const { error } = await db.from('spotify_integrations').upsert(row, { onConflict: 'user_email' });
  if (error) {
    const msg = error.message || 'Error guardando tokens';
    if (msg.includes('spotify_integrations') || error.code === 'PGRST205') {
      throw new Error(
        'Tabla spotify_integrations no existe en Supabase. Ejecuta la migración 20251227_spotify_integrations.sql.'
      );
    }
    throw new Error(msg);
  }
}

export async function deleteSpotifyTokens(userEmail: string): Promise<void> {
  const db = createServiceRoleClient();
  if (!db) return;
  await db.from('spotify_integrations').delete().eq('user_email', userEmail.toLowerCase());
}

async function refreshAccessToken(refreshToken: string): Promise<{
  access_token: string;
  expires_in: number;
  refresh_token?: string;
}> {
  if (!spotifyConfigured()) throw new Error('Spotify no configurado en el servidor');
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });
  const auth = Buffer.from(
    `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
  ).toString('base64');
  const res = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  const json = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    refresh_token?: string;
    error_description?: string;
  };
  if (!res.ok || !json.access_token) {
    throw new Error(json.error_description || 'No se pudo refrescar Spotify');
  }
  return {
    access_token: json.access_token,
    expires_in: json.expires_in ?? 3600,
    refresh_token: json.refresh_token,
  };
}

export async function getValidAccessToken(userEmail: string): Promise<string> {
  const row = await loadSpotifyTokens(userEmail);
  if (!row) throw new Error('Spotify no conectado');
  const expires = new Date(row.expires_at).getTime();
  if (expires > Date.now() + 60_000) {
    return row.access_token;
  }
  const refreshed = await refreshAccessToken(row.refresh_token);
  await saveSpotifyTokens(userEmail, {
    access_token: refreshed.access_token,
    refresh_token: refreshed.refresh_token ?? row.refresh_token,
    expires_in: refreshed.expires_in,
    spotify_user_id: row.spotify_user_id ?? undefined,
    display_name: row.display_name ?? undefined,
  });
  return refreshed.access_token;
}

async function spotifyFetch(userEmail: string, path: string, init?: RequestInit) {
  const token = await getValidAccessToken(userEmail);
  const res = await fetch(`${SPOTIFY_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  return res;
}

export async function spotifySearchTrack(userEmail: string, query: string) {
  const q = encodeURIComponent(query.trim());
  const res = await spotifyFetch(userEmail, `/search?q=${q}&type=track&limit=1`);
  const json = (await res.json()) as {
    tracks?: { items?: Array<{ uri: string; name: string; artists?: Array<{ name: string }> }> };
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(json.error?.message || 'Búsqueda Spotify falló');
  }
  const item = json.tracks?.items?.[0];
  if (!item?.uri) throw new Error(`No encontré «${query}» en Spotify`);
  const artists = item.artists?.map((a) => a.name).join(', ') || '';
  return { uri: item.uri, name: item.name, artists };
}

export async function spotifyAddToQueue(userEmail: string, trackUri: string) {
  const res = await spotifyFetch(
    userEmail,
    `/me/player/queue?uri=${encodeURIComponent(trackUri)}`,
    { method: 'POST' }
  );
  if (res.status === 204) return;
  const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  if (res.status === 404) {
    throw new Error(
      'Abre Spotify en el teléfono que transmites y reproduce algo (requiere Spotify Premium).'
    );
  }
  throw new Error(json.error?.message || 'No se pudo encolar la canción');
}

export async function spotifySkipNext(userEmail: string) {
  const res = await spotifyFetch(userEmail, '/me/player/next', { method: 'POST' });
  if (res.status === 204 || res.ok) return;
  const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  throw new Error(json.error?.message || 'No se pudo cambiar de canción');
}

export async function spotifyTogglePlay(userEmail: string) {
  const res = await spotifyFetch(userEmail, '/me/player');
  if (res.status === 204) throw new Error('No hay reproducción activa en Spotify');
  const state = (await res.json()) as { is_playing?: boolean };
  const path = state.is_playing ? '/me/player/pause' : '/me/player/play';
  const action = await spotifyFetch(userEmail, path, { method: 'PUT' });
  if (!action.ok && action.status !== 204) {
    const json = (await action.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(json.error?.message || 'Control de reproducción falló');
  }
}

export async function spotifyQueueSongQuery(userEmail: string, query: string) {
  const track = await spotifySearchTrack(userEmail, query);
  await spotifyAddToQueue(userEmail, track.uri);
  return track;
}

export function getSpotifyRedirectUri(origin: string): string {
  const configured = process.env.SPOTIFY_REDIRECT_URI?.trim();
  if (configured) return configured;
  return `${origin.replace(/\/$/, '')}/api/integrations/spotify/callback`;
}

export function buildSpotifyAuthorizeUrl(origin: string, state: string): string {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  if (!clientId) throw new Error('SPOTIFY_CLIENT_ID no configurado');
  const redirectUri = getSpotifyRedirectUri(origin);
  const scopes = [
    'user-modify-playback-state',
    'user-read-playback-state',
    'user-read-currently-playing',
    'user-read-email',
  ].join(' ');
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    scope: scopes,
    redirect_uri: redirectUri,
    state,
  });
  return `https://accounts.spotify.com/authorize?${params.toString()}`;
}

export async function exchangeSpotifyCode(
  code: string,
  redirectUri: string
): Promise<{
  access_token: string;
  refresh_token: string;
  expires_in: number;
}> {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
  });
  const auth = Buffer.from(
    `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
  ).toString('base64');
  const res = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  type TokenJson = {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };
  const { data: json, text } = await readJsonResponse<TokenJson>(res);
  if (!json) {
    throw new Error(formatNonJsonError('Spotify token', res.status, text));
  }
  if (!res.ok || !json.access_token) {
    throw new Error(json.error_description || json.error || 'Intercambio OAuth falló');
  }
  return {
    access_token: json.access_token,
    refresh_token: json.refresh_token ?? '',
    expires_in: json.expires_in ?? 3600,
  };
}

export async function fetchSpotifyProfile(accessToken: string): Promise<{
  id: string;
  display_name: string;
  product: string;
  /** Si /me falló pero el token OAuth sí es válido */
  profileSkippedReason?: string;
}> {
  const res = await fetch(`${SPOTIFY_API}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  type ProfileJson = { id?: string; display_name?: string; product?: string };
  const { data: json, text } = await readJsonResponse<ProfileJson>(res);
  if (!res.ok || !json) {
    const snippet = text.replace(/\s+/g, ' ').slice(0, 200);
    return {
      id: '',
      display_name: '',
      product: '',
      profileSkippedReason:
        snippet ||
        (res.status ? `Perfil Spotify no disponible (HTTP ${res.status}).` : undefined),
    };
  }
  return {
    id: json.id ?? '',
    display_name: json.display_name ?? '',
    product: json.product ?? '',
  };
}