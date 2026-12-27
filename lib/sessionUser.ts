import { createClient } from '@/utils/supabase/server';
import { createClient as createSupabaseJs } from '@supabase/supabase-js';

export async function getSessionUserEmail(req?: Request): Promise<string | null> {
  const bearer = req?.headers.get('authorization');
  if (bearer?.startsWith('Bearer ')) {
    const token = bearer.slice(7).trim();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (token && url && anon) {
      const supabase = createSupabaseJs(url, anon, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data } = await supabase.auth.getUser(token);
      const email = data.user?.email?.trim().toLowerCase();
      if (email) return email;
    }
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const email = user?.email?.trim().toLowerCase();
  return email || null;
}