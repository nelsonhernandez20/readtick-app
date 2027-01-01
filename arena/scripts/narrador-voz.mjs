// Graba las frases fijas del narrador (Carrera de bloques y Batalla de países) en client/public/narrador/.
// Solo hace falta al cambiar frases:  node --env-file=../.env.local scripts/narrador-voz.mjs   (necesita ffmpeg)
// Google da pocas voces gratis al día: se piden varias frases por audio y se cortan por los silencios.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clipFile } from '../client/src/games/bloques/clips.js';
import { RECORDED as RACE } from '../client/src/games/bloques/phrases.js';
import { RECORDED as BATTLE } from '../client/src/games/paises/phrases.js';

const OUT = new URL('../client/public/narrador/', import.meta.url).pathname;
const MODELS = ['gemini-3.8-flash-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];
const RECORDED = [...RACE, ...BATTLE];
const PER_AUDIO = Number(process.env.PER_AUDIO) || 12; // con menos frases por audio los cortes fallan menos
const PAUSE = .9; // segundos de silencio que separan dos frases
const raw = process.env.RAW_DIR || mkdtempSync(join(tmpdir(), 'narrador-'));
mkdirSync(OUT, { recursive: true });
mkdirSync(raw, { recursive: true });

async function record(lines) {
  const prompt = `Eres un narrador deportivo alegre, con español latino neutro. Lee estas ${lines.length} frases tal cual, sin números ni palabras añadidas, y deja tres segundos de silencio total entre una frase y la siguiente:\n\n${lines.join('\n\n[silencio de 3 segundos]\n\n')}`;
  for (const model of MODELS) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      signal: AbortSignal.timeout(150000),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Fenrir' } } } },
      }),
    }).catch((error) => error);
    const data = await res.json?.().catch(() => null);
    const audio = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (audio) return Buffer.from(audio, 'base64');
    console.error(model, res.status || res.name, data?.error?.message?.slice(0, 160) || 'sin audio');
  }
  return null;
}

/** Tramos con voz de un PCM de 24 kHz, separados por al menos PAUSE segundos de silencio. */
function pieces(file) {
  const log = spawnSync('ffmpeg', ['-f', 's16le', '-ar', '24000', '-ac', '1', '-i', file, '-af', `silencedetect=noise=-38dB:d=${PAUSE}`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const starts = [...log.matchAll(/silence_start: ([\d.-]+)/g)].map((m) => Number(m[1]));
  const ends = [...log.matchAll(/silence_end: ([\d.-]+)/g)].map((m) => Number(m[1]));
  const list = [];
  let from = 0;
  starts.forEach((start, i) => {
    if (start - from > .25) list.push([from, start]);
    from = ends[i] ?? Infinity;
  });
  const total = statSync(file).size / 48000;
  if (total - from > .3) list.push([from, total]);
  return list;
}

const missing = RECORDED.filter((line) => !existsSync(OUT + clipFile(line)));
const groups = [];
for (let i = 0; i < missing.length; i += PER_AUDIO) groups.push(missing.slice(i, i + PER_AUDIO));
await Promise.all(groups.map(async (lines) => {
  const file = join(raw, `${clipFile(lines.join('|'))}.pcm`);
  if (!existsSync(file)) {
    const pcm = await record(lines);
    if (!pcm) return;
    writeFileSync(file, pcm);
  }
  const cuts = pieces(file);
  // Algunos modelos leen también la instrucción: es un primer tramo mucho más largo que cualquier frase
  while (cuts.length > lines.length && cuts[0][1] - cuts[0][0] > 8) cuts.shift();
  // Un tramo demasiado largo o corto para su frase delata que las demás están corridas
  const odd = cuts.some(([from, to], i) => { const expected = (lines[i]?.length || 0) / 15 + .4; return to - from < expected * .4 || to - from > expected * 2.6; });
  if (cuts.length !== lines.length || odd) {
    console.error(`${cuts.length} tramos para ${lines.length} frases en ${file}: no se guarda`);
    return;
  }
  cuts.forEach(([from, to], i) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', file,
    '-ss', String(Math.max(0, from - .06)), '-to', String(to + .12), '-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '24000', '-b:a', '48k', OUT + clipFile(lines[i])]));
}));
console.log(`${RECORDED.filter((line) => existsSync(OUT + clipFile(line))).length} de ${RECORDED.length} frases grabadas`);
