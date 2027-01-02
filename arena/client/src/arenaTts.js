import { clipFile } from './games/bloques/clips.js';

/** Voz en Arena: usa tf_tts_settings del lector principal (misma pestaña / mismo dominio). */
const DEFAULT = {
  enabled: true,
  voiceName: '',
  rate: 1.1,
  pitch: 1.0,
  volume: 1.0,
  readChat: true,
  readGifts: true,
  readFollows: true,
  readShares: false,
  minGiftDiamonds: 1,
  chatTemplate: '{user} dice: {comment}',
  giftTemplate: '¡{user} envió {gift}!',
  followTemplate: '¡Gracias {user} por seguirme!',
  shareTemplate: '¡{user} compartió el directo!',
  ignoreCommands: true,
  maxCommentLength: 120,
  filterEnabled: true,
  bannedWords: [],
};

let settings = loadSettings();
let doorMode = false;

export function setArenaDoorMode(on) {
  doorMode = !!on;
}

/** Leer comentarios: mismo ajuste que en Inicio, así vale para la pestaña que esté leyendo. */
export function readsChat() {
  return loadSettings().readChat;
}

export function setReadsChat(on) {
  settings = { ...loadSettings(), readChat: on };
  localStorage.setItem('tf_tts_settings', JSON.stringify(settings));
  if (on) return;
  queue = [];
  if (speaking) speechSynthesis.cancel();
}

let queue = [];
let headline = null; // lo último que quiere decir el narrador de un juego: { text, recorded }
let speaking = false;
let watchdog = null;
let current = null; // referencia viva: sin ella Chrome puede perder el evento `end`
let voices = [];

function loadSettings() {
  try {
    const raw = localStorage.getItem('tf_tts_settings');
    return raw ? { ...DEFAULT, ...JSON.parse(raw) } : { ...DEFAULT };
  } catch {
    return { ...DEFAULT };
  }
}

function normalizeForFilter(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function containsBanned(text, list) {
  if (!list?.length || !text?.trim()) return false;
  const normalized = normalizeForFilter(text);
  for (const raw of list) {
    if (typeof raw !== 'string') continue;
    const word = normalizeForFilter(raw.trim());
    if (!word) continue;
    if (word.includes(' ')) {
      if (normalized.includes(word)) return true;
      continue;
    }
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(^|\\W)${escaped}(\\W|$)`, 'i').test(normalized)) return true;
  }
  return false;
}

function pickVoice() {
  if (!voices.length && typeof speechSynthesis !== 'undefined') {
    voices = speechSynthesis.getVoices();
  }
  if (settings.voiceName) {
    const v = voices.find((x) => x.name === settings.voiceName);
    if (v) return v;
  }
  return voices.find((v) => v.lang?.startsWith('es')) || voices[0];
}

/** Avisa de cómo suena la voz: 'ok', 'recorded' (el navegador no habla: narrador grabado), 'click' (falta un clic) o 'mute'. */
let onVoice = () => {};
export function watchVoice(listener) {
  onVoice = listener;
}

const NARRATOR_KEY = 'readtik_narrator';
/** El narrador tiene interruptor propio: no depende de «Solo sonido» ni de «Leer comentarios». */
export function narratorOn() {
  return localStorage.getItem(NARRATOR_KEY) !== 'off';
}
export function setNarrator(on) {
  localStorage.setItem(NARRATOR_KEY, on ? 'on' : 'off');
  if (on) return;
  headline = null;
  clip?.pause();
}

function processQueue() {
  if (speaking || !(headline || queue.length)) return;
  speaking = true;
  const line = headline;
  headline = null;
  if (line && browserMute) playClip(line.recorded);
  else say(line?.text || queue.shift(), pickVoice(), line?.recorded);
}

let browserMute = false; // la voz del navegador no arranca: el narrador usa sus grabaciones
let clip = null;
let lastTry = 0;

/** Frase grabada: suena como cualquier otro audio, sin depender de la voz del navegador. */
function playClip(recorded) {
  const audio = new Audio(`/arena/narrador/${clipFile(recorded)}`);
  clip = audio;
  audio.volume = Math.max(0.1, Math.min(1, settings.volume ?? 1));
  let over = false;
  const done = (state) => {
    if (over) return;
    over = true;
    clearTimeout(limit);
    if (state) onVoice(state);
    speaking = false;
    setTimeout(processQueue, 120);
  };
  const limit = setTimeout(() => { audio.pause(); done(); }, 15000);
  audio.onplaying = () => onVoice('recorded');
  audio.onended = () => done();
  audio.onpause = () => done();
  audio.onerror = () => done('mute');
  audio.play().catch((error) => done(error.name === 'NotAllowedError' ? 'click' : 'mute'));
}

function say(text, voice, recorded = '', retried = false) {
  const utter = new SpeechSynthesisUtterance(text);
  utter.rate = Math.max(0.2, Math.min(2.5, settings.rate || 1.1));
  utter.pitch = Math.max(0, Math.min(2, settings.pitch || 1));
  utter.volume = Math.max(0.1, Math.min(1, settings.volume ?? 1));
  if (voice) utter.voice = voice;
  utter.lang = voice?.lang || 'es-ES';
  current = utter;
  let started = false;
  const done = (event) => {
    if (current !== utter) return;
    clearTimeout(watchdog);
    clearTimeout(silent);
    current = null;
    const cut = event?.error === 'canceled' || event?.error === 'interrupted';
    if (!started && !cut) {
      // Terminó sin llegar a sonar: se intenta una vez con otra voz instalada en el equipo
      const other = !retried && !event?.stuck && voices.find((v) => v !== voice && v.localService && v.lang?.startsWith('es'));
      if (other) {
        say(text, other, recorded, true);
        return;
      }
      if (event?.error !== 'not-allowed') browserMute = true;
      if (recorded && browserMute) {
        playClip(recorded);
        return;
      }
      onVoice(browserMute ? 'mute' : 'click');
    }
    speaking = false;
    setTimeout(processQueue, 120);
  };
  utter.onstart = () => {
    started = true;
    browserMute = false;
    clearTimeout(silent);
    onVoice('ok');
  };
  utter.onend = done;
  utter.onerror = done;
  // Con el motor de voz atascado Chrome no avisa de nada: si no arranca pronto, no va a hablar
  const silent = setTimeout(() => {
    utter.onstart = null;
    done({ stuck: true });
    speechSynthesis.cancel();
  }, 3500);
  // Si Chrome se queda colgado, se descarta la frase y sigue con la cola
  watchdog = setTimeout(() => {
    speechSynthesis.cancel();
    done();
  }, 15000);
  try {
    speechSynthesis.speak(utter);
  } catch {
    done();
  }
}

/** Inicio mantiene este bloqueo mientras lee; así no se oye todo dos veces. */
async function readerIsSpeaking() {
  try {
    const { held } = await navigator.locks.query();
    return held.some((lock) => lock.name === 'readtik-voice');
  } catch {
    return false;
  }
}

async function speak(text, priority = false) {
  settings = loadSettings();
  if (!settings.enabled || !text?.trim() || typeof speechSynthesis === 'undefined') return;
  // El navegador exige un clic o tecla; jugar en la vista previa también cuenta
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  if (await readerIsSpeaking()) return;
  // Con la voz averiada se prueba un comentario de vez en cuando, por si vuelve, sin tapar al narrador
  if (browserMute && Date.now() - lastTry < 60000) return;
  lastTry = Date.now();
  if (priority) queue.unshift(text);
  else {
    if (queue.length > 12) queue.splice(0, 4);
    queue.push(text);
  }
  processQueue();
}

/**
 * Voz del narrador de un juego. Va antes que los comentarios en cola y, si se acumula,
 * solo queda la última frase. En la vista previa habla el panel, para que todo salga por una sola cola.
 */
export function announce(text, recorded = text) {
  if (window.parent !== window) {
    window.parent.postMessage({ type: 'arena-announce', text, recorded }, location.origin);
    return;
  }
  if (!narratorOn()) return;
  if (typeof speechSynthesis === 'undefined') browserMute = true;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) {
    onVoice('click');
    return;
  }
  settings = loadSettings();
  headline = { text: String(text).slice(0, 200), recorded: String(recorded) };
  processQueue();
}

export function bindArenaTts(socket) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  window.addEventListener('message', (e) => {
    if (e.origin === location.origin && e.data?.type === 'arena-announce') announce(e.data.text, e.data.recorded);
  });

  speechSynthesis.addEventListener('voiceschanged', () => {
    voices = speechSynthesis.getVoices();
  });
  voices = speechSynthesis.getVoices();

  window.addEventListener('storage', (e) => {
    if (e.key === 'tf_tts_settings') settings = loadSettings();
  });

  socket.on('game', (event) => {
    settings = loadSettings();
    // En La Puerta habla el juego: dos voces a la vez se cortarían entre sí
    if (!settings.enabled || doorMode) return;

    if (event.type === 'chat') {
      if (!settings.readChat) return;
      const comment = String(event.text || event.comment || '').trim();
      if (!comment) return;
      if (settings.ignoreCommands && (comment.startsWith('!') || comment.startsWith('/'))) return;
      if (
        settings.filterEnabled &&
        (containsBanned(comment, settings.bannedWords) ||
          containsBanned(event.nickname, settings.bannedWords))
      ) {
        return;
      }
      let line = (settings.chatTemplate || DEFAULT.chatTemplate)
        .replace('{user}', event.nickname || 'Alguien')
        .replace('{comment}', comment);
      if (line.length > settings.maxCommentLength) {
        line = `${line.slice(0, settings.maxCommentLength)}...`;
      }
      speak(line);
      return;
    }

    if (event.type === 'gift') {
      if (!settings.readGifts) return;
      const diamonds = event.diamonds ?? event.diamondCount ?? 1;
      if (diamonds < (settings.minGiftDiamonds ?? 1)) return;
      const line = (settings.giftTemplate || DEFAULT.giftTemplate)
        .replace('{user}', event.nickname || 'Alguien')
        .replace('{gift}', event.giftName || 'regalo');
      speak(line, diamonds >= 100);
      return;
    }

    if (event.type === 'follow' && settings.readFollows) {
      const line = (settings.followTemplate || DEFAULT.followTemplate).replace(
        '{user}',
        event.nickname || 'Alguien',
      );
      speak(line);
    }
  });
}