'use client';

import React, { useState } from 'react';
import { Music, SkipForward } from 'lucide-react';
import { spotifyApiControl } from '@/lib/spotifyIntegration';

export default function SpotifyControlBar({ visible }: { visible: boolean }) {
  const [query, setQuery] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!visible) return null;

  const run = async (action: 'request' | 'skip' | 'play_pause', q?: string) => {
    setBusy(true);
    setMsg(null);
    const res = await spotifyApiControl({ action, query: q });
    setBusy(false);
    setMsg(res.ok ? res.message || res.trackName || 'Listo' : res.message || 'Error');
  };

  return (
    <div className="fixed bottom-20 left-3 right-3 md:left-auto md:right-4 md:w-80 z-40 p-3 rounded-xl border border-[#292A36] bg-[#191A23]/95 backdrop-blur shadow-xl space-y-2">
      <div className="flex items-center gap-2 text-[#1DB954] text-xs font-bold">
        <Music className="w-4 h-4" />
        Spotify (control rápido)
      </div>
      <div className="flex gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Canción…"
          className="flex-1 min-w-0 bg-[#111218] border border-[#292A36] rounded-lg px-2 py-1.5 text-xs text-[#F3F3F3]"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && query.trim()) void run('request', query.trim());
          }}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => query.trim() && void run('request', query.trim())}
          className="px-2 py-1.5 rounded-lg bg-[#B9FF66] text-[#191A23] text-xs font-bold shrink-0"
        >
          + Cola
        </button>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void run('play_pause')}
          className="flex-1 py-1.5 rounded-lg border border-[#292A36] text-xs text-slate-200"
        >
          Play / Pausa
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void run('skip')}
          className="flex items-center justify-center gap-1 flex-1 py-1.5 rounded-lg border border-[#292A36] text-xs text-slate-200"
        >
          <SkipForward className="w-3 h-3" />
          Siguiente
        </button>
      </div>
      {msg && <p className="text-[10px] text-slate-400 truncate">{msg}</p>}
    </div>
  );
}