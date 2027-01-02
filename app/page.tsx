'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Header from '@/components/Header';
import AudioUnlockBanner from '@/components/AudioUnlockBanner';
import StreamerConnect from '@/components/StreamerConnect';
import QuickStats from '@/components/QuickStats';
import EventFeed from '@/components/EventFeed';
import AlertOverlay from '@/components/AlertOverlay';
import SettingsModal from '@/components/SettingsModal';
import SimulatorDrawer from '@/components/SimulatorDrawer';
import ProModal from '@/components/ProModal';
import AndroidDownloadCard from '@/components/AndroidDownloadCard';
import ReleaseNotesCard from '@/components/ReleaseNotesCard';
import {
  TikTokLiveEvent,
  GiftEvent,
  FollowEvent,
  ShareEvent,
  TTSSettings,
  SoundSettings,
  StatusEvent,
  CustomGiftSoundRule,
  SpotifyIntegrationSettings,
} from '@/types/tiktok';
import SpotifyControlBar from '@/components/SpotifyControlBar';
import {
  DEFAULT_SPOTIFY_INTEGRATION,
  parseSpotifySongQuery,
  spotifyApiControl,
  fetchSpotifyStatus,
} from '@/lib/spotifyIntegration';
import { audioEngine } from '@/lib/audioEngine';
import { ttsEngine, DEFAULT_TTS_SETTINGS, containsBannedWord } from '@/lib/ttsEngine';
import { VoiceLock } from '@/lib/voiceLock';
import { DEFAULT_SOUND_SETTINGS, POPULAR_TIKTOK_GIFTS, resolveAlertSound } from '@/lib/soundConfig';
import { createClient, isSupabaseConfigured } from '@/utils/supabase/client';
import { Sparkles } from 'lucide-react';
import {
  checkUserSubscription,
  SubscriptionInfo,
} from '@/lib/subscription';
import { flagsFromEffectsMode, nextEffectsMode } from '@/lib/effectsMode';
import { shouldAnnounceGift } from '@/lib/giftAnnounce';

export default function ReadTikApp() {
  const [username, setUsername] = useState<string>('');
  const [status, setStatus] = useState<StatusEvent['status']>('disconnected');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [userEmail, setUserEmail] = useState<string | null>(null);

  // Subscription State
  const [subscription, setSubscription] = useState<SubscriptionInfo>({
    isPro: false,
    plan: 'free',
    status: 'gratis',
    daysRemaining: 0,
    expiresAt: null,
    confirmedDate: null,
  });
  
  // Stats
  const [viewers, setViewers] = useState<number>(0);
  const [likes, setLikes] = useState<number>(0);
  const [giftsCount, setGiftsCount] = useState<number>(0);
  const [diamonds, setDiamonds] = useState<number>(0);

  // Events & Alerts
  const [events, setEvents] = useState<TikTokLiveEvent[]>([]);
  const [lastAlert, setLastAlert] = useState<TikTokLiveEvent | null>(null);

  // Modals
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isSimulatorOpen, setIsSimulatorOpen] = useState<boolean>(false);
  const [isProModalOpen, setIsProModalOpen] = useState<boolean>(false);

  // Settings
  const [ttsSettings, setTtsSettings] = useState<TTSSettings>(DEFAULT_TTS_SETTINGS);
  const [soundSettings, setSoundSettings] = useState<SoundSettings>(DEFAULT_SOUND_SETTINGS);
  const [spotifySettings, setSpotifySettings] = useState<SpotifyIntegrationSettings>(
    DEFAULT_SPOTIFY_INTEGRATION
  );
  const [spotifyConnected, setSpotifyConnected] = useState(false);

  const eventSourceRef = useRef<EventSource | null>(null);
  const spotifyPendingRef = useRef<Map<string, { until: number; giftName: string }>>(new Map());
  const isConnectingOrConnectedRef = useRef<boolean>(false);
  const lastLikeMilestoneRef = useRef<number>(0);
  const wasLiveRef = useRef(false); // ya entró al directo: al volver, el servidor insiste
  const lastChatTtsRef = useRef<Array<{ id: string; text: string }>>([]);
  const sseReconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [voiceLock] = useState(() => new VoiceLock(() => ttsEngine.stop()));
  const usernameRef = useRef(username);
  usernameRef.current = username;

  // Load saved settings from localStorage
  useEffect(() => {
    try {
      const savedTTS = localStorage.getItem('tf_tts_settings');
      if (savedTTS) {
        const parsed = JSON.parse(savedTTS);
        const merged: TTSSettings = {
          ...DEFAULT_TTS_SETTINGS,
          ...parsed,
          filterEnabled: parsed.filterEnabled !== undefined ? parsed.filterEnabled : true,
          bannedWords: Array.isArray(parsed.bannedWords)
            ? parsed.bannedWords
                .flatMap((w: unknown) => (typeof w === 'string' ? w.split(/[\r\n,;]+/) : []))
                .map((w: string) => w.trim())
                .filter(Boolean)
            : [],
        };
        setTtsSettings(merged);
        ttsEngine.updateSettings(merged);
      }
      const savedSounds = localStorage.getItem('tf_sound_settings');
      const savedSpotify = localStorage.getItem('tf_spotify_settings');
      if (savedSounds) {
        setSoundSettings((prev) => ({
          ...DEFAULT_SOUND_SETTINGS,
          ...JSON.parse(savedSounds),
        }));
      }
      if (savedSpotify) {
        setSpotifySettings((prev) => ({
          ...DEFAULT_SPOTIFY_INTEGRATION,
          ...JSON.parse(savedSpotify),
        }));
      }
      // Claves antiguas que ya no se usan
      try {
        localStorage.removeItem('tf_streamer_username');
        localStorage.removeItem('readtik_username');
      } catch {
        // ignore
      }
    } catch (e) {
      console.warn('Failed to load settings from storage', e);
    }
  }, []);

  // Cargar estado de suscripción de Supabase y consumo de alertas de voz de hoy
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();

    const loadSub = async (email?: string | null) => {
      if (email) {
        setUserEmail(email);
        const sub = await checkUserSubscription(email);
        setSubscription(sub);
      }
    };

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user?.email) loadSub(user.email);
    });

    const {
      data: { subscription: authSub },
    } = supabase.auth.onAuthStateChange((_ev, session) => {
      loadSub(session?.user?.email);
    });

    return () => {
      authSub.unsubscribe();
    };
  }, []);

  // Update TTS Settings helper
  const handleUpdateTTS = (updates: Partial<TTSSettings>) => {
    setTtsSettings((prev) => {
      const next = { ...prev, ...updates };
      ttsEngine.updateSettings(next);
      try {
        localStorage.setItem('tf_tts_settings', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Arena puede activar o quitar la lectura de comentarios
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== 'tf_tts_settings' || !event.newValue) return;
      try {
        const { readChat } = JSON.parse(event.newValue);
        if (typeof readChat !== 'boolean') return;
        setTtsSettings((prev) => (prev.readChat === readChat ? prev : { ...prev, readChat }));
        ttsEngine.updateSettings({ readChat });
        if (readChat) return;
        lastChatTtsRef.current = [];
        if (voiceLock.canSpeak()) ttsEngine.stop();
      } catch {
        // ignore
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [voiceLock]);

  // Update Sound Settings helper
  const handleUpdateSounds = (updates: Partial<SoundSettings>) => {
    setSoundSettings((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem('tf_sound_settings', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleUpdateSpotify = (updates: Partial<SpotifyIntegrationSettings>) => {
    setSpotifySettings((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem('tf_spotify_settings', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    if (!subscription.isPro || !userEmail) {
      setSpotifyConnected(false);
      return;
    }
    void fetchSpotifyStatus().then((s) => setSpotifyConnected(s.connected));
  }, [subscription.isPro, userEmail]);

  // Disparador central de voz TTS (100% ilimitado para todos los usuarios)
  const triggerTTS = useCallback(
    (text: string, forcePriority = false, bypassDisabled = false) => {
      if ((!ttsSettings.enabled && !bypassDisabled) || !text.trim()) return;
      if (!bypassDisabled && !voiceLock.canSpeak()) return; // lee otra pestaña

      // Alertas de voz 100% ilimitadas para todos los usuarios (Free y PRO)
      ttsEngine.speak(text, forcePriority, bypassDisabled);
    },
    [ttsSettings.enabled, voiceLock]
  );

  // Helper para coincidencia flexible de reglas de regalo (nombres en inglés/español, tildes, combos)
  const isRuleMatchingGift = useCallback(
    (rule: CustomGiftSoundRule, gift: GiftEvent) => {
      const norm = (s?: string) =>
        (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

      const rName = norm(rule.giftName);
      const gName = norm(gift.giftName);

      // Comprobar coincidencia con la lista de regalos oficiales de TikTok (Inglés vs Español)
      const matchesPopular = POPULAR_TIKTOK_GIFTS.some((p) => {
        const pEn = norm(p.name);
        const pEs = norm(p.spanish);
        const rMatches = rName === pEn || rName === pEs || rName.includes(pEn) || rName.includes(pEs);
        const gMatches = gName === pEn || gName === pEs || gName.includes(pEn) || gName.includes(pEs);
        return rMatches && gMatches;
      });

      const matchesNameOrId =
        (rule.giftId && gift.giftId && String(rule.giftId) === String(gift.giftId)) ||
        matchesPopular ||
        (rName && gName && (
          rName === gName ||
          gName.includes(rName) ||
          rName.includes(gName)
        ));

      if (!matchesNameOrId) return false;

      // Comprobar cantidad mínima de regalos en el combo o envío
      const count = gift.repeatCount || 1;
      if (rule.minCount && count < rule.minCount) return false;

      // Si tiene activado esperar a terminar combo, solo sonar cuando repeatEnd sea true
      if (rule.waitForComboEnd && gift.repeatEnd === false) return false;

      return true;
    },
    []
  );

  // Core event dispatcher: executes TTS, sound alerts, overlays & feed updates
  const handleIncomingEvent = useCallback(
    (ev: TikTokLiveEvent) => {
      // 1. Status event
      if (ev.type === 'status') {
        setStatus(ev.status);
        if (ev.message) setStatusMessage(ev.message);
        return;
      }

      // 2. Viewer count event
      if (ev.type === 'roomUser') {
        setViewers(ev.viewerCount);
        return;
      }

      if ((ev as { type?: string }).type === 'member') {
        return;
      }

      // Prepend to event feed (max 100 items)
      setEvents((prev) => [ev, ...prev.slice(0, 99)]);

      const isSim = typeof ev.id === 'string' && ev.id.startsWith('sim-');

      // 3. Chat Event -> TTS
      if (ev.type === 'chat') {
        const comment = (ev.comment || (ev as any).content || '').trim();
        if (!comment) return;

        if (
          (subscription.isPro || isSim) &&
          spotifySettings.enabled &&
          (spotifyConnected || isSim)
        ) {
          const pending = spotifyPendingRef.current.get(ev.uniqueId);
          if (pending && Date.now() <= pending.until) {
            const songQuery = parseSpotifySongQuery(comment, spotifySettings);
            if (songQuery) {
              spotifyPendingRef.current.delete(ev.uniqueId);
              void spotifyApiControl({ action: 'request', query: songQuery }).then((res) => {
                if (res.ok) {
                  triggerTTS(
                    res.trackName
                      ? `Spotify: ${res.trackName}`
                      : `Canción encolada para ${ev.nickname}`,
                    false,
                    isSim
                  );
                } else if (res.message) {
                  triggerTTS(`Spotify: ${res.message}`, false, isSim);
                }
              });
              return;
            }
          }
        }

        if ((ttsSettings.enabled || isSim) && (ttsSettings.readChat || isSim)) {
          // Filter out commands if enabled (unless simulated)
          const isCommand = comment.startsWith('!') || comment.startsWith('/');
          if (ttsSettings.ignoreCommands && isCommand && !isSim) {
            return;
          }

          // Filtro de Palabras (Opción 1: Exclusivo para usuarios PRO)
          const isFilterActive = (subscription.isPro || isSim) && ttsSettings.filterEnabled !== false;
          if (
            isFilterActive &&
            (containsBannedWord(comment, ttsSettings.bannedWords) ||
             containsBannedWord(ev.nickname, ttsSettings.bannedWords))
          ) {
            return;
          }

          let formatted = (ttsSettings.chatTemplate || '{user} dice: {comment}')
            .replace('{user}', ev.nickname)
            .replace('{comment}', comment);

          if (formatted.length > ttsSettings.maxCommentLength) {
            formatted = formatted.slice(0, ttsSettings.maxCommentLength) + '...';
          }

          triggerTTS(formatted, false, isSim);
          if (!lastChatTtsRef.current.some((c) => c.id === ev.id)) {
            const next = [...lastChatTtsRef.current, { id: ev.id, text: formatted }];
            lastChatTtsRef.current = next.slice(-2);
          }
        }
        return;
      }

      // 4. Gift Event -> Sound + TTS + Banner
      if (ev.type === 'gift') {
        const gift = ev as GiftEvent;
        const announceGift = isSim || shouldAnnounceGift(gift);
        if (!announceGift) {
          return;
        }
        setGiftsCount((g) => g + 1);
        setDiamonds((d) => d + (gift.diamondCount || 1));
        setLastAlert(gift);

        // Sound alert (en el simulador siempre suena para garantizar pruebas instantáneas)
        if (soundSettings.enabled || isSim) {
          const isCustomGiftAllowed = subscription.isPro || isSim;

          // 1. Buscar si existe una regla personalizada para este regalo específico (Exclusivo PRO)
          const matchedRule = isCustomGiftAllowed
            ? (soundSettings.customGiftRules || []).find((r) => isRuleMatchingGift(r, gift))
            : null;

          if (matchedRule?.actionType === 'spotify_song') {
            if (
              spotifySettings.enabled &&
              (spotifyConnected || isSim) &&
              ev.uniqueId
            ) {
              const windowMs = (spotifySettings.requestWindowSec || 90) * 1000;
              spotifyPendingRef.current.set(ev.uniqueId, {
                until: Date.now() + windowMs,
                giftName: gift.giftName,
              });
              const prompt = (spotifySettings.giftPromptTemplate ||
                '{user}, gracias por {gift}. Escribe !cancion y el nombre en el chat.')
                .replace('{user}', gift.nickname)
                .replace('{gift}', gift.giftName);
              triggerTTS(prompt, gift.diamondCount >= 100, isSim);
            }
          } else if (matchedRule) {
            // Si la regla tiene activado interrumpir música previa, cortar el sonido anterior
            if (matchedRule.interruptPrevious) {
              audioEngine.stopAll();
            }

            // Reproducir canción o sonido específico para este regalo con límite de duración para alarma
            audioEngine.enqueue(async () => {
              const ruleVolume = matchedRule.volume ?? soundSettings.volume ?? 0.8;
              const ruleLimit = matchedRule.maxDuration ?? soundSettings.maxAlertDuration ?? 5;
              await audioEngine.playSound(
                matchedRule.soundKey,
                ruleVolume,
                matchedRule.soundUrl,
                matchedRule.interruptPrevious,
                ruleLimit
              );
            });
          } else {
            const resolved = resolveAlertSound(
              soundSettings.giftSound,
              soundSettings.customGiftSoundUrl,
              isCustomGiftAllowed,
              'coin'
            );

            audioEngine.enqueue(async () => {
              await audioEngine.playSound(
                resolved.key,
                soundSettings.volume ?? 0.8,
                resolved.url,
                false,
                soundSettings.maxAlertDuration ?? 5
              );
            });
          }
        }

        // TTS announcement
        if (
          (ttsSettings.enabled || isSim) &&
          (ttsSettings.readGifts || isSim) &&
          (gift.diamondCount >= ttsSettings.minGiftDiamonds || isSim)
        ) {
          // Si el regalo tiene plantilla TTS personalizada en su regla, usarla
          const matchedRule = (soundSettings.customGiftRules || []).find((r) =>
            isRuleMatchingGift(r, gift)
          );

          const template = matchedRule?.customTTS || ttsSettings.giftTemplate || '¡{user} envió {gift}!';
          const formatted = template
            .replace('{user}', gift.nickname)
            .replace('{gift}', gift.giftName)
            .replace('{count}', String(gift.repeatCount));

          triggerTTS(formatted, gift.diamondCount >= 100, isSim);
        }
        return;
      }

      // 5. Like Event -> milestone sound
      if (ev.type === 'like') {
        setLikes(ev.totalLikeCount || ((l) => l + ev.likeCount));

        if (soundSettings.enabled || isSim) {
          const resolved = resolveAlertSound(
            soundSettings.likeMilestoneSound,
            soundSettings.customLikeSoundUrl,
            subscription.isPro || isSim,
            'ding'
          );
          const currentTotal = ev.totalLikeCount || likes + ev.likeCount;
          const step = soundSettings.likeMilestoneStep || 50;
          if (isSim || currentTotal - lastLikeMilestoneRef.current >= step) {
            lastLikeMilestoneRef.current = currentTotal;
            audioEngine.playSound(
              resolved.key,
              (soundSettings.volume ?? 0.8) * 0.7,
              resolved.url,
              false,
              soundSettings.maxAlertDuration ?? 5
            );
          }
        }
        return;
      }

      // 6. Follow Event -> Sound + TTS + Banner
      if (ev.type === 'follow') {
        const follow = ev as FollowEvent;
        setLastAlert(follow);

        if (soundSettings.enabled || isSim) {
          audioEngine.enqueue(async () => {
            const resolved = resolveAlertSound(
              soundSettings.followSound,
              soundSettings.customFollowSoundUrl,
              subscription.isPro || isSim,
              'levelup'
            );
            await audioEngine.playSound(
              resolved.key,
              soundSettings.volume ?? 0.8,
              resolved.url,
              false,
              soundSettings.maxAlertDuration ?? 5
            );
          });
        }

        if ((ttsSettings.enabled || isSim) && (ttsSettings.readFollows || isSim)) {
          const formatted = (ttsSettings.followTemplate || '¡Gracias {user} por seguirme!').replace('{user}', follow.nickname);
          triggerTTS(formatted, false, isSim);
        }
        return;
      }

      // 7. Share Event
      if (ev.type === 'share') {
        const share = ev as ShareEvent;
        setLastAlert(share);

        if (soundSettings.enabled || isSim) {
          audioEngine.enqueue(async () => {
            const resolved = resolveAlertSound(
              soundSettings.shareSound,
              soundSettings.customShareSoundUrl,
              subscription.isPro || isSim,
              'chime'
            );
            await audioEngine.playSound(
              resolved.key,
              soundSettings.volume ?? 0.8,
              resolved.url,
              false,
              soundSettings.maxAlertDuration ?? 5
            );
          });
        }

        if ((ttsSettings.enabled || isSim) && (ttsSettings.readShares || isSim)) {
          const formatted = (ttsSettings.shareTemplate || '¡{user} compartió el directo!').replace('{user}', share.nickname);
          triggerTTS(formatted, false, isSim);
        }
        return;
      }
    },
    [
      ttsSettings,
      soundSettings,
      spotifySettings,
      spotifyConnected,
      likes,
      triggerTTS,
      subscription.isPro,
    ]
  );

  // La conexión dura horas: usar siempre los ajustes actuales, no los de cuando se conectó
  const handleIncomingEventRef = useRef(handleIncomingEvent);
  handleIncomingEventRef.current = handleIncomingEvent;

  const openEventSource = useCallback(
    (clean: string, resume = false) => {
      if (eventSourceRef.current) {
        const old = eventSourceRef.current;
        eventSourceRef.current = null;
        old.onmessage = null;
        old.onerror = null;
        old.onopen = null;
        try {
          old.close();
        } catch {
          // ignore
        }
      }

      const es = new EventSource(`/api/tiktok/stream?username=${encodeURIComponent(clean)}${resume ? '&resume=1' : ''}`);
      eventSourceRef.current = es;

      // Abre el servidor, no el directo: "connected" lo dice el servidor cuando entra a TikTok
      es.onopen = () => {
        if (sseReconnectTimerRef.current) {
          clearTimeout(sseReconnectTimerRef.current);
          sseReconnectTimerRef.current = null;
        }
      };

      es.onmessage = (event) => {
        if (!isConnectingOrConnectedRef.current) return;
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'status') wasLiveRef.current = data.status === 'connected' || (data.status === 'connecting' && wasLiveRef.current);
          handleIncomingEventRef.current(data);
        } catch (err) {
          console.error('Error parsing SSE payload:', err);
        }
      };

      es.onerror = () => {
        if (!isConnectingOrConnectedRef.current) return;
        es.close(); // si no, el navegador reintenta por su cuenta y sin avisar que ya estaba en el directo
        setStatus('connecting');
        setStatusMessage('Se perdió la conexión con el servidor. Reconectando...');
        if (sseReconnectTimerRef.current) return;
        sseReconnectTimerRef.current = setTimeout(() => {
          sseReconnectTimerRef.current = null;
          if (!isConnectingOrConnectedRef.current) return;
          const user = usernameRef.current.trim().replace(/^@/, '');
          if (user) openEventSource(user, wasLiveRef.current);
        }, 3500);
      };
    },
    []
  );

  // Una sola pestaña lee en voz alta (ver lib/voiceLock.ts)
  // Mientras reconecta no suelta el turno: la voz sigue en cuanto vuelven los comentarios
  const [reading, setReading] = useState(false);
  useEffect(() => {
    if (status !== 'connecting') setReading(status === 'connected');
  }, [status]);
  useEffect(() => {
    if (!reading || !ttsSettings.enabled) return;
    voiceLock.start();
    return () => voiceLock.stop();
  }, [reading, ttsSettings.enabled, voiceLock]);

  // Connect to live stream via SSE
  const connectToStream = (targetUser: string) => {
    disconnectStream(false);

    const clean = targetUser.trim().replace(/^@/, '');
    if (!clean) return;

    isConnectingOrConnectedRef.current = true;
    setStatus('connecting');
    setStatusMessage(`Conectando con @${clean}...`);
    try {
      sessionStorage.setItem('readtik_live_user', clean);
      // En minúsculas, como lo guarda Arena: si cambiara, abrir Arena conectaría también esta página
      localStorage.setItem('readtik_live_user', clean.toLowerCase());
      localStorage.setItem('tiktokUser', clean);
    } catch {
      // ignore
    }

    audioEngine.init();
    ttsEngine.unlockTTS();
    openEventSource(clean);
  };

  const disconnectStream = (clearLiveUser = true) => {
    if (sseReconnectTimerRef.current) {
      clearTimeout(sseReconnectTimerRef.current);
      sseReconnectTimerRef.current = null;
    }
    isConnectingOrConnectedRef.current = false;
    wasLiveRef.current = false;
    lastChatTtsRef.current = [];
    const currentTarget = (username || '').trim().replace(/^@/, '');
    // Al reconectar no: cerraría también la conexión de Arena con el mismo usuario
    if (currentTarget && clearLiveUser) {
      fetch(`/api/tiktok/stream?username=${encodeURIComponent(currentTarget)}`, {
        method: 'POST',
      }).catch(() => {});
    }
    if (eventSourceRef.current) {
      const es = eventSourceRef.current;
      eventSourceRef.current = null;
      // Detach handlers before close so onerror never fires erroneously
      es.onmessage = null;
      es.onerror = null;
      es.onopen = null;
      try {
        es.close();
      } catch {
        // ignore
      }
    }
    setStatus('disconnected');
    setStatusMessage('Desconectado.');
    if (voiceLock.canSpeak()) ttsEngine.stop();
    audioEngine.stopAll();
    if (clearLiveUser) {
      try {
        sessionStorage.removeItem('readtik_live_user');
        localStorage.removeItem('readtik_live_user');
      } catch {
        // ignore
      }
    }
  };

  const connectToStreamRef = useRef(connectToStream);
  connectToStreamRef.current = connectToStream;

  // Al abrir, dejar puesto el último usuario sin conectar: eso lo decide el botón
  useEffect(() => {
    let saved = '';
    try {
      saved = sessionStorage.getItem('readtik_live_user') || localStorage.getItem('readtik_live_user') || '';
    } catch {
      // ignore
    }
    if (saved) setUsername(saved);
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== 'readtik_live_user' || !event.newValue) return;
      const next = event.newValue.trim().replace(/^@/, '');
      if (!next) return;
      const current = usernameRef.current.trim().replace(/^@/, '');
      if (isConnectingOrConnectedRef.current && current.toLowerCase() === next.toLowerCase()) return;
      setUsername(next);
      connectToStreamRef.current(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (!voiceLock.canSpeak()) return; // no cortar la voz de otra pestaña
      if (document.hidden) {
        ttsEngine.stop();
        return;
      }
      if (!isConnectingOrConnectedRef.current) return;
      ttsEngine.stop();
      if (!ttsSettings.enabled) {
        lastChatTtsRef.current = [];
        return;
      }
      lastChatTtsRef.current.forEach((line) => ttsEngine.speak(line.text));
      ttsEngine.recoverStuckQueue();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [ttsSettings.enabled, voiceLock]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isConnectingOrConnectedRef.current = false;
      if (eventSourceRef.current) {
        const es = eventSourceRef.current;
        eventSourceRef.current = null;
        es.onmessage = null;
        es.onerror = null;
        es.onopen = null;
        try {
          es.close();
        } catch {
          // ignore
        }
      }
      ttsEngine.stop();
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#191A23] text-[#F3F3F3] flex flex-col font-sans selection:bg-[#B9FF66] selection:text-[#191A23] pb-12">
      {/* Sound & TTS permission unlocker */}
      <AudioUnlockBanner />

      {/* Main App Bar */}
      <Header
        status={status}
        ttsEnabled={ttsSettings.enabled}
        soundsEnabled={soundSettings.enabled}
        onCycleEffects={() => {
          const mode = nextEffectsMode(ttsSettings.enabled, soundSettings.enabled);
          const { ttsOn, soundsOn } = flagsFromEffectsMode(mode);
          handleUpdateTTS({ enabled: ttsOn });
          handleUpdateSounds({ enabled: soundsOn });
        }}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenSimulator={() => setIsSimulatorOpen(true)}
        username={username}
        isPro={subscription.isPro}
        daysRemaining={subscription.daysRemaining}
        onOpenPaywall={() => setIsProModalOpen(true)}
      />

      {/* On-screen visual alert popup */}
      <AlertOverlay lastAlert={lastAlert} />

      {/* Main Container */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 space-y-4">
        {/* Connection Box */}
        <StreamerConnect
          username={username}
          setUsername={setUsername}
          status={status}
          statusMessage={statusMessage}
          onConnect={connectToStream}
          onDisconnect={disconnectStream}
        />

        <AndroidDownloadCard compact />

        <ReleaseNotesCard compact defaultOpen={false} />

        {/* Banner para usuarios sin PRO hacia la zona de pagos */}
        {!subscription.isPro && (
          <div className="bg-[#191A23] border border-[#B9FF66]/40 rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg shadow-[#B9FF66]/5">
            <div className="flex items-center gap-3 min-w-0 w-full sm:w-auto text-left">
              <div className="w-10 h-10 rounded-xl bg-[#B9FF66] flex items-center justify-center text-[#191A23] shrink-0 shadow-md shadow-[#B9FF66]/20">
                <Sparkles className="w-5 h-5 fill-[#191A23]" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-[#F3F3F3] flex items-center gap-1.5">
                  <span>Desbloquea ReadTik PRO</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-[#B9FF66] text-[#191A23] text-[9px] font-black uppercase">
                    PRO
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 truncate sm:whitespace-normal">
                  Arena sin límite de tiempo, canciones para cada regalo, filtro de palabras prohibidas y almacenamiento en la nube.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsProModalOpen(true)}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#191A23] hover:bg-[#B9FF66]/10 text-[#B9FF66] border border-[#B9FF66] font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 shrink-0 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#B9FF66]" />
              <span>Ir a la Zona de Pagos</span>
            </button>
          </div>
        )}

        {/* Quick Stats Grid */}
        <QuickStats
          viewers={viewers}
          likes={likes}
          giftsCount={giftsCount}
          diamonds={diamonds}
        />

        {/* Live Event Feed with Sound and TTS replay */}
        <EventFeed
          events={events}
          onClear={() => setEvents([])}
          onReplayTTS={(text) => ttsEngine.speak(text, true, true)}
          onPlaySound={(key) => audioEngine.playSound(key, soundSettings.volume)}
        />
      </main>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        ttsSettings={ttsSettings}
        onUpdateTTS={handleUpdateTTS}
        soundSettings={soundSettings}
        onUpdateSounds={handleUpdateSounds}
        isPro={subscription.isPro}
        userEmail={userEmail}
        onOpenProModal={() => setIsProModalOpen(true)}
        spotifySettings={spotifySettings}
        onUpdateSpotify={handleUpdateSpotify}
      />

      <SpotifyControlBar
        visible={
          subscription.isPro &&
          spotifyConnected &&
          spotifySettings.enabled &&
          spotifySettings.allowManualControl
        }
      />

      {/* Event Simulator Drawer */}
      <SimulatorDrawer
        isOpen={isSimulatorOpen}
        onClose={() => setIsSimulatorOpen(false)}
        onEmitEvent={handleIncomingEvent}
      />

      {/* Modal de Activación PRO en la misma página */}
      <ProModal
        isOpen={isProModalOpen}
        onClose={() => setIsProModalOpen(false)}
        userEmail={userEmail}
      />
    </div>
  );
}
