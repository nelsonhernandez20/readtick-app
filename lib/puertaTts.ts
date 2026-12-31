import { cleanPuertaText, type PuertaCharacter } from '@/lib/puerta';

const MODELS = ['gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];
const MINUTE_MS = 60_000;
const MAX_PER_MINUTE = 24;
const MAX_PER_DAY = 800;

// Google da muy pocas voces gratis al día: tras un corte no se insiste, y habla enseguida la voz del navegador
const QUOTA_REST_MS = 10 * MINUTE_MS;
const restingUntil = new Map<string, number>();

const minuteHits: number[] = [];
let dayKey = '';
let dayCount = 0;

export type PuertaVoiceRole = 'comment' | 'character';

function pacificDay() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Los_Angeles',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function takeQuota() {
  const now = Date.now();
  while (minuteHits.length && now - minuteHits[0] >= MINUTE_MS) minuteHits.shift();
  const today = pacificDay();
  if (today !== dayKey) {
    dayKey = today;
    dayCount = 0;
  }
  if (minuteHits.length >= MAX_PER_MINUTE) {
    return { ok: false as const, error: 'La voz ya habló muchas veces en este minuto.' };
  }
  if (dayCount >= MAX_PER_DAY) {
    return { ok: false as const, error: 'Se acabaron las voces gratis de hoy.' };
  }
  minuteHits.push(now);
  dayCount += 1;
  return { ok: true as const };
}

function voiceFor(role: PuertaVoiceRole, character: PuertaCharacter) {
  if (role === 'comment') return 'Leda';
  return character === 'payaso' ? 'Puck' : 'Charon';
}

function styleFor(role: PuertaVoiceRole, character: PuertaCharacter) {
  if (role === 'comment') return 'Lee el comentario en español, con voz clara de público, sin añadir palabras.';
  if (character === 'payaso') return 'Habla en español como un payaso de circo, alegre y un poco burlón, sin añadir palabras.';
  return 'Habla en español como un guardia de puerta, grave, seco y con humor, sin añadir palabras.';
}

function wavFromPcm(pcm: Buffer, rate = 24000) {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function asWav(raw: Buffer) {
  if (raw.subarray(0, 4).toString('ascii') === 'RIFF') return raw;
  return wavFromPcm(raw);
}

type Line = { text: string; role: PuertaVoiceRole; character: PuertaCharacter };

// El panel y la fuente de Studio piden la misma frase: se genera una vez y suena a la vez en los dos.
const MAX_CACHED = 24;
const cache = new Map<string, ReturnType<typeof generateLine>>();

export function speakPuertaLine(input: Line) {
  const key = `${input.role}|${input.character}|${cleanPuertaText(input.text, 220)}`;
  const known = cache.get(key);
  if (known) return known;
  const made = generateLine(input);
  cache.set(key, made);
  if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value as string);
  void made.then((result) => {
    if (!result.ok && cache.get(key) === made) cache.delete(key);
  });
  return made;
}

async function generateLine(input: Line) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return { ok: false as const, status: 503, error: 'Falta GEMINI_API_KEY en el servidor.' };

  const text = cleanPuertaText(input.text, 220);
  if (!text) return { ok: false as const, status: 400, error: 'Falta el texto.' };

  const models = MODELS.filter((model) => (restingUntil.get(model) || 0) < Date.now());
  if (!models.length) return { ok: false as const, status: 429, error: 'Google cortó la cuota de la voz.' };

  const quota = takeQuota();
  if (!quota.ok) return { ok: false as const, status: 429, error: quota.error };

  const voice = voiceFor(input.role, input.character);
  const prompt = `${styleFor(input.role, input.character)} Di exactamente: ${text}`;
  let lastError = 'La voz no respondió.';

  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
            },
          },
        }),
        signal: controller.signal,
      });
      const data = (await res.json().catch(() => null)) as {
        error?: { message?: string };
        candidates?: { content?: { parts?: { inlineData?: { data?: string }; inline_data?: { data?: string } }[] } }[];
      } | null;
      if (!res.ok) {
        if (res.status === 429) restingUntil.set(model, Date.now() + QUOTA_REST_MS);
        lastError = res.status === 429 ? 'Google cortó la cuota de la voz.' : 'La voz no pudo hablar ahora.';
        continue;
      }
      const part = data?.candidates?.[0]?.content?.parts?.[0];
      const encoded = part?.inlineData?.data || part?.inline_data?.data || '';
      if (!encoded) {
        lastError = 'La voz devolvió audio vacío.';
        continue;
      }
      return { ok: true as const, wav: asWav(Buffer.from(encoded, 'base64')), voice, model };
    } catch {
      lastError = 'La voz tardó demasiado.';
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false as const, status: 502, error: lastError };
}
