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
let unlocked = false;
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
  utter.onend = () => {
    speaking = false;
    processQueue();
  };
  utter.onerror = () => {
    speaking = false;
    processQueue();
  };
  try {
    speechSynthesis.speak(utter);
  } catch {
    speaking = false;
    processQueue();
  }
}

function speak(text, priority = false) {
  settings = loadSettings();
  if (!settings.enabled || !text?.trim() || typeof speechSynthesis === 'undefined') return;
  if (!unlocked) return;
  if (priority) queue.unshift(text);
  else {
    if (queue.length > 12) queue.splice(0, 4);
    queue.push(text);
  }
  processQueue();
}

export function unlockArenaTts() {
  if (unlocked || typeof speechSynthesis === 'undefined') return;
  unlocked = true;
  try {
    speechSynthesis.resume();
    const ping = new SpeechSynthesisUtterance(' ');
    ping.volume = 0.01;
    speechSynthesis.speak(ping);
  } catch {
    // ignore
  }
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

  const tryUnlock = () => unlockArenaTts();
  window.addEventListener('click', tryUnlock, { passive: true });
  window.addEventListener('keydown', tryUnlock, { passive: true });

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