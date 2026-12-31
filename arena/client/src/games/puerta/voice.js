// Voz de Puerta IA. Se prepara antes de enseñar el globo, para que texto y audio empiecen a la vez.
import { arenaApiRoot, arenaUser } from '../../apiRoot.js';

const PREPARE_MS = 9000; // si la voz de la IA tarda más, habla la del navegador
const SILENCE = 500; // amplitud (de 32768) por debajo de la cual no se oye nada

let stopCurrent = null;

export function stopVoice() {
  stopCurrent?.();
  stopCurrent = null;
}

/** Segundos en los que empieza y acaba de sonar algo: la IA deja silencios al principio y al final. */
function spokenRange(buffer) {
  const rate = new DataView(buffer).getUint32(24, true);
  const pcm = new Int16Array(buffer, 44, (buffer.byteLength - 44) >> 1);
  let from = 0;
  let to = pcm.length - 1;
  while (from < to && Math.abs(pcm[from]) < SILENCE) from++;
  while (to > from && Math.abs(pcm[to]) < SILENCE) to--;
  return [from / rate, (to + 1) / rate];
}

/** Pide el audio ya. Devuelve una promesa: el audio listo, o null si toca usar la voz del navegador. */
export async function prepareVoice(text, role, character) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), PREPARE_MS);
  try {
    const res = await fetch(`${arenaApiRoot()}/api/puerta/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: arenaUser() || 'simulador', character, role, text }),
      signal: abort.signal,
    });
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    return { buffer, range: spokenRange(buffer) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Espera a que acabe `run`, a que se corte con stopVoice o a `limit` ms. */
function session(limit, run) {
  return new Promise((resolve) => {
    let ticker = 0;
    let done = false;
    let cleanup = () => {};
    const finish = () => {
      if (done) return; // cancelar una voz avisa tarde: no debe cortar la siguiente
      done = true;
      clearInterval(ticker);
      clearTimeout(timer);
      if (stopCurrent === finish) stopCurrent = null;
      cleanup();
      resolve();
    };
    const timer = setTimeout(finish, limit);
    stopCurrent = finish;
    cleanup = run(finish, (tick) => { ticker = setInterval(tick, 50); }) || cleanup;
  });
}

function playAudio({ buffer, range: [from, to] }, onStart, onProgress) {
  let started = false;
  let failed = false;
  return session((to + 5) * 1000, (finish, every) => {
    const url = URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
    const audio = new Audio(url);
    audio.currentTime = from;
    audio.onplaying = () => {
      if (started) return;
      started = true;
      onStart();
      every(() => onProgress(Math.min(1, (audio.currentTime - from) / (to - from))));
    };
    audio.onended = finish;
    const fail = () => {
      if (audio.paused && audio.onerror === null) return; // cortado a propósito
      failed ||= !started;
      finish();
    };
    audio.onerror = fail;
    audio.play().catch(fail);
    return () => {
      audio.onended = audio.onerror = audio.onplaying = null;
      audio.pause();
      URL.revokeObjectURL(url);
    };
  }).then(() => !failed);
}

function playBrowser(text, role, onStart, onProgress) {
  const guess = 700 + text.length * 68; // ms que suele tardar en decirlo
  let started = false;
  return session(guess * 1.8 + 2500, (finish, every) => {
    let since = 0;
    let heard = 0; // último carácter que avisó la voz
    const begin = () => {
      if (started) return;
      started = true;
      since = performance.now();
      onStart();
      every(() => {
        const byTime = (performance.now() - since) / guess;
        onProgress(Math.min(1, heard ? Math.max(heard / text.length, Math.min(byTime, heard / text.length + .06)) : byTime));
        if (silent && byTime >= 1) finish();
      });
    };
    let silent = typeof speechSynthesis === 'undefined';
    let fallback = 0;
    let drop = () => {};
    if (silent) begin();
    else {
      speechSynthesis.cancel();
      const line = new SpeechSynthesisUtterance(text);
      const voices = speechSynthesis.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith('es'));
      line.lang = 'es-ES';
      line.voice = (role === 'character' ? voices[1] || voices[0] : voices[0]) || null;
      line.pitch = role === 'character' ? .7 : 1.2;
      line.rate = 1.02;
      line.onstart = begin;
      line.onboundary = (event) => { heard = event.charIndex + (event.charLength || 0); };
      // Si acaba sin haber empezado (sin voces o sin permiso), el globo se lee en silencio a su ritmo
      const mute = () => { silent = true; begin(); };
      line.onend = () => (started ? finish() : mute());
      line.onerror = mute;
      speechSynthesis.speak(line);
      // Sin permiso de audio el navegador no avisa: el turno sigue en silencio
      fallback = setTimeout(() => started || mute(), 1500);
      drop = () => { line.onstart = line.onend = line.onerror = null; };
    }
    return () => {
      clearTimeout(fallback);
      drop();
      if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    };
  });
}

/**
 * Dice `text`. `onStart` se llama justo cuando empieza a sonar y `onProgress(0..1)` mientras avanza.
 * `prepared` es lo que devolvió prepareVoice.
 */
export async function speak(prepared, text, role, onStart = () => {}, onProgress = () => {}) {
  stopVoice();
  if (prepared && await playAudio(prepared, onStart, onProgress)) return;
  await playBrowser(text, role, onStart, onProgress);
}
