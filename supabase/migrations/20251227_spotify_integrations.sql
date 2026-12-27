-- Spotify OAuth tokens (solo servidor con service role)
CREATE TABLE IF NOT EXISTS public.spotify_integrations (
  user_email TEXT PRIMARY KEY,
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  spotify_user_id TEXT,
  display_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.spotify_integrations ENABLE ROW LEVEL SECURITY;