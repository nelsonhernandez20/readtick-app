-- Ejecutar en Supabase → SQL Editor → Run
-- Segundos de Arena gastados al día. Solo escribe el servidor (service role): nadie puede devolverse tiempo.
CREATE TABLE IF NOT EXISTS public.uso_diario_arena (
  user_email TEXT NOT NULL,
  date_key DATE NOT NULL,
  seconds INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (user_email, date_key)
);

ALTER TABLE public.uso_diario_arena ENABLE ROW LEVEL SECURITY;

NOTIFY pgrst, 'reload schema';
