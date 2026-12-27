import type { SpotifyIntegrationSettings } from '@/types/tiktok';

export const DEFAULT_SPOTIFY_INTEGRATION: SpotifyIntegrationSettings = {
  enabled: true,
  requestWindowSec: 90,
  useChatPrefixes: true,
  chatPrefixes: ['!cancion', '!song', '!sr', '!spotify'],
  allowManualControl: true,
  giftPromptTemplate:
    '{user}, gracias por {gift}. Escribe el nombre de la canción en el chat (ejemplo: !cancion Bad Bunny Monaco).',
};

export function parseSpotifySongQuery(
  comment: string,
  settings: SpotifyIntegrationSettings
): string | null {
  const raw = comment.trim();
  if (!raw) return null;

  if (settings.useChatPrefixes) {
    const lower = raw.toLowerCase();
    for (const prefix of settings.chatPrefixes) {
      const p = prefix.trim().toLowerCase();
      if (!p) continue;
      if (lower === p) return null;
      if (lower.startsWith(p + ' ')) {
        const q = raw.slice(prefix.length).trim();
        return q.length >= 2 ? q : null;
      }
    }
    return null;
  }

  return raw.length >= 2 ? raw : null;
}

export async function spotifyApiControl(
  body: Record<string, unknown>
): Promise<{ ok: boolean; message?: string; trackName?: string }> {
  const res = await fetch('/api/integrations/spotify/control', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    message?: string;
    trackName?: string;
  };
  if (!res.ok) {
    return { ok: false, message: data.error || data.message || 'Error Spotify' };
  }
  return { ok: true, message: data.message, trackName: data.trackName };
}

export async function fetchSpotifyStatus(): Promise<{
  connected: boolean;
  displayName?: string;
  premium?: boolean | null;
}> {
  const res = await fetch('/api/integrations/spotify/status', { cache: 'no-store' });
  if (!res.ok) return { connected: false };
  const data = (await res.json().catch(() => null)) as {
    connected?: boolean;
    displayName?: string;
    premium?: boolean | null;
  } | null;
  if (!data) return { connected: false };
  return {
    connected: Boolean(data.connected),
    displayName: data.displayName,
    premium: data.premium,
  };
}