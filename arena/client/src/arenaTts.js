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
let queue = [];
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

function processQueue() {
  if (speaking || !queue.length || typeof speechSynthesis === 'undefined') return;
  speaking = true;
  const text = queue.shift();
  const utter = new SpeechSynthesisUtterance(text);
  utter.rate = Math.max(0.2, Math.min(2.5, settings.rate || 1.1));
  utter.pitch = Math.max(0, Math.min(2, settings.pitch || 1));
  utter.volume = Math.max(0.1, Math.min(1, settings.volume ?? 1));
  const voice = pickVoice();
  if (voice) utter.voice = voice;
  utter.lang = voice?.lang || 'es-ES';
  current = utter;
  const done = () => {
    if (current !== utter) return;
    clearTimeout(watchdog);
    current = null;
    speaking = false;
    setTimeout(processQueue, 120);
  };
  utter.onend = done;
  utter.onerror = done;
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
  if (priority) queue.unshift(text);
  else {
    if (queue.length > 12) queue.splice(0, 4);
    queue.push(text);
  }
  processQueue();
}

export function bindArenaTts(socket) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  speechSynthesis.addEventListener('voiceschanged', () => {
    voices = speechSynthesis.getVoices();
  });
  voices = speechSynthesis.getVoices();

  window.addEventListener('storage', (e) => {
    if (e.key === 'tf_tts_settings') settings = loadSettings();
  });

  socket.on('game', (event) => {
    settings = loadSettings();
    if (!settings.enabled) return;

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