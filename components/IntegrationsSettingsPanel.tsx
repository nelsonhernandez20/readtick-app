'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link2, Lock, Music, Unlink, Loader2, Sparkles } from 'lucide-react';
import type { SpotifyIntegrationSettings } from '@/types/tiktok';
import {
  DEFAULT_SPOTIFY_INTEGRATION,
  fetchSpotifyStatus,
  spotifyApiControl,
} from '@/lib/spotifyIntegration';

export default function IntegrationsSettingsPanel({
  isPro,
  spotifySettings,
  onUpdateSpotify,
  onOpenPro,
}: {
  isPro: boolean;
  spotifySettings: SpotifyIntegrationSettings;
  onUpdateSpotify: (u: Partial<SpotifyIntegrationSettings>) => void;
  onOpenPro: () => void;
}) {
  const settings = { ...DEFAULT_SPOTIFY_INTEGRATION, ...spotifySettings };
  const [connected, setConnected] = useState(false);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [manualQuery, setManualQuery] = useState('');
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopConnectPoll = useCallback(() => {
    if (pollRef.current != null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const refreshStatus = useCallback(async (): Promise<boolean> => {
    if (!isPro) return false;
    const s = await fetchSpotifyStatus();
    setConnected(s.connected);
    setDisplayName(s.displayName ?? null);
    return s.connected;
  }, [isPro]);

  useEffect(() => {
    void refreshStatus();
    return () => stopConnectPoll();
  }, [refreshStatus, stopConnectPoll]);

  const connect = () => {
    stopConnectPoll();
    window.open('/api/integrations/spotify/connect', '_blank', 'width=520,height=720');
    pollRef.current = window.setInterval(() => {
      void refreshStatus().then((ok) => {
        if (ok) stopConnectPoll();
      });
    }, 5000);
    window.setTimeout(() => stopConnectPoll(), 120_000);
  };

  const disconnect = async () => {
    setBusy(true);
    setStatus(null);
    try {
      await spotifyApiControl({ action: 'disconnect' });
      setConnected(false);
      setDisplayName(null);
      setStatus('Spotify desconectado.');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  const enqueueManual = async () => {
    const q = manualQuery.trim();
    if (!q) return;
    setBusy(true);
    setStatus(null);
    const res = await spotifyApiControl({ action: 'request', query: q });
    setBusy(false);
    if (res.ok) {
      setStatus(res.message || `Encolada: ${res.trackName}`);
      setManualQuery('');
    } else {
      setStatus(res.message || 'Error');
    }
  };

  if (!isPro) {
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-xl border border-[#292A36] bg-[#111218] text-center space-y-3">
          <Lock className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm text-slate-300">
            Spotify y pedidos de canción por regalo son función <strong className="text-[#B9FF66]">PRO</strong>.
          </p>
          <button
            type="button"
            onClick={onOpenPro}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#B9FF66] text-[#191A23] font-bold text-sm"
          >
            <Sparkles className="w-4 h-4" />
            Ver planes PRO
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl border border-[#292A36] bg-[#111218] space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Music className="w-5 h-5 text-[#1DB954]" />
            <div>
              <div className="font-bold text-[#F3F3F3]">Spotify</div>
              <div className="text-xs text-slate-400">
                Reproduce en el teléfono del LIVE (requiere Premium y Spotify abierto).
              </div>
            </div>
          </div>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${connected ? 'bg-[#1DB954]/20 text-[#1DB954]' : 'bg-slate-700 text-slate-300'}`}
          >
            {connected ? 'Conectado' : 'Sin conectar'}
          </span>
        </div>

        {displayName && (
          <p className="text-xs text-slate-400">
            Cuenta: <span className="text-[#F3F3F3]">{displayName}</span>
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {!connected ? (
            <button
              type="button"
              disabled={busy}
              onClick={connect}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#1DB954] hover:bg-[#1ed760] text-[#191A23] font-bold text-xs"
            >
              <Link2 className="w-4 h-4" />
              Conectar Spotify
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void disconnect()}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#292A36] text-slate-300 text-xs hover:bg-[#191A23]"
            >
              <Unlink className="w-4 h-4" />
              Desconectar
            </button>
          )}
          <button
            type="button"
            onClick={() => void refreshStatus()}
            className="px-3 py-2 rounded-lg border border-[#292A36] text-xs text-slate-400"
          >
            Actualizar estado
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between p-3 rounded-xl bg-[#111218] border border-[#292A36]">
        <div>
          <div className="font-semibold text-[#F3F3F3] text-sm">Activar integración</div>
          <div className="text-xs text-slate-400">Regalos + chat y controles manuales</div>
        </div>
        <button
          type="button"
          onClick={() => onUpdateSpotify({ enabled: !settings.enabled })}
          className={`w-12 h-7 rounded-full transition ${settings.enabled ? 'bg-[#B9FF66]' : 'bg-slate-600'}`}
        >
          <span
            className={`block w-5 h-5 bg-white rounded-full transition transform ${settings.enabled ? 'translate-x-6' : 'translate-x-1'}`}
          />
        </button>
      </div>

      <label className="block space-y-1">
        <span className="text-xs text-slate-400">Segundos para leer el chat tras el regalo</span>
        <input
          type="number"
          min={30}
          max={300}
          value={settings.requestWindowSec}
          onChange={(e) => onUpdateSpotify({ requestWindowSec: Number(e.target.value) || 90 })}
          className="w-full bg-[#191A23] border border-[#292A36] rounded-lg px-3 py-2 text-sm text-[#F3F3F3]"
        />
      </label>

      <label className="flex items-center gap-2 text-xs text-slate-300">
        <input
          type="checkbox"
          checked={settings.useChatPrefixes}
          onChange={(e) => onUpdateSpotify({ useChatPrefixes: e.target.checked })}
        />
        Exigir prefijo en el chat (!cancion, !song, !sr…)
      </label>

      <label className="block space-y-1">
        <span className="text-xs text-slate-400">Prefijos (separados por coma)</span>
        <input
          type="text"
          value={settings.chatPrefixes.join(', ')}
          onChange={(e) =>
            onUpdateSpotify({
              chatPrefixes: e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          className="w-full bg-[#191A23] border border-[#292A36] rounded-lg px-3 py-2 text-sm text-[#F3F3F3]"
        />
      </label>

      <p className="text-xs text-slate-500">
        En <strong>Sonidos y Regalos</strong>, elige un regalo y cambia la acción a «Pedir canción en Spotify».
        El espectador dona, escribe en el chat (ej. <code className="text-[#B9FF66]">!cancion Rosalía despechá</code>)
        y se encola en tu Spotify.
      </p>

      {settings.allowManualControl && connected && (
        <div className="p-3 rounded-xl border border-[#292A36] bg-[#14151D] space-y-2">
          <div className="text-xs font-bold text-[#F3F3F3]">Cambiar canción sin donar</div>
          <div className="flex gap-2">
            <input
              value={manualQuery}
              onChange={(e) => setManualQuery(e.target.value)}
              placeholder="Buscar y encolar…"
              className="flex-1 bg-[#191A23] border border-[#292A36] rounded-lg px-2 py-1.5 text-xs"
              onKeyDown={(e) => e.key === 'Enter' && void enqueueManual()}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void enqueueManual()}
              className="px-3 py-1.5 rounded-lg bg-[#B9FF66] text-[#191A23] text-xs font-bold"
            >
              Encolar
            </button>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const r = await spotifyApiControl({ action: 'skip' });
                setStatus(r.message || (r.ok ? 'OK' : 'Error'));
                setBusy(false);
              }}
              className="px-2 py-1 rounded border border-[#292A36] text-xs text-slate-300"
            >
              Siguiente
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const r = await spotifyApiControl({ action: 'play_pause' });
                setStatus(r.message || (r.ok ? 'OK' : 'Error'));
                setBusy(false);
              }}
              className="px-2 py-1 rounded border border-[#292A36] text-xs text-slate-300"
            >
              Play / Pausa
            </button>
          </div>
        </div>
      )}

      {busy && (
        <p className="text-xs text-slate-400 flex items-center gap-2">
          <Loader2 className="w-3 h-3 animate-spin" />
          Procesando…
        </p>
      )}
      {status && <p className="text-xs text-[#B9FF66]">{status}</p>}
    </div>
  );
}