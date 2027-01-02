// Voz de La Puerta: la del navegador, sin servicios de pago.
let stopCurrent = null;

// Voces masculinas en español de macOS, Windows, Edge y Android, de más a menos natural. El navegador no dice el género
const DEEP = ['alvaro', 'jorge', 'juan', 'diego', 'carlos', 'pablo', 'raul', 'enrique', 'rocko', 'reed', 'eddy'];
const plain = (name) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const depth = (voice) => DEEP.findIndex((name) => plain(voice.name).split(/[^a-z]+/).includes(name));

/** Una voz para el personaje y otra para quien está en la fila. Con una sola en español, las separa el tono. */
export function castVoices(all) {
  const voices = all.filter((voice) => voice.lang.toLowerCase().startsWith('es'));
  const deep = voices.filter((voice) => depth(voice) >= 0).sort((a, b) => depth(a) - depth(b));
  const character = deep[0] || voices[1] || voices[0] || null;
  const comment = voices.find((voice) => depth(voice) < 0 && voice !== character) || voices.find((voice) => voice !== character) || character;
  return { character, comment };
}

// Chrome carga la lista tarde: se pide ya para tenerla en el primer turno
if (typeof speechSynthesis !== 'undefined') speechSynthesis.getVoices();

export function stopVoice() {
  stopCurrent?.();
  stopCurrent = null;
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

let works = true; // la última frase llegó a sonar
/** ¿Este navegador puede hablar en español? Studio se lo dice al panel, que entonces calla. */
export function canSpeak() {
  return works && typeof speechSynthesis !== 'undefined' && Boolean(castVoices(speechSynthesis.getVoices()).character);
}

function playBrowser(text, role, onStart, onProgress, quiet) {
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
      line.lang = 'es-ES';
      line.voice = castVoices(speechSynthesis.getVoices())[role];
      line.pitch = role === 'character' ? .7 : 1.2;
      line.rate = 1.02;
      // Callada, pero dicha: así los globos llevan el mismo ritmo que la voz de Studio
      line.volume = quiet ? 0 : 1;
      line.onstart = () => { works = true; begin(); };
      line.onboundary = (event) => { heard = event.charIndex + (event.charLength || 0); };
      // Si acaba sin haber empezado (sin voces o sin permiso), el globo se lee en silencio a su ritmo
      const mute = () => { works = false; silent = true; begin(); };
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

/** Dice `text`. `onStart` se llama justo cuando empieza a sonar y `onProgress(0..1)` mientras avanza. `quiet`: sin sonido. */
export async function speak(text, role, onStart = () => {}, onProgress = () => {}, quiet = false) {
  stopVoice();
  await playBrowser(text, role, onStart, onProgress, quiet);
}
