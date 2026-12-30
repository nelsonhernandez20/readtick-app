// Imágenes reales de los regalos de TikTok.
// TikTok solo entrega el catálogo (con imágenes) cuando hay un directo conectado. Aquí se
// elige un regalo representativo por nivel, se descarga la imagen a data/gifts/ y se sirve
// desde el propio servidor: las URLs del CDN de TikTok caducan, así que no se enlazan directas.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TIERS } from './gameEvents.js';

export const GIFT_DIR = fileURLToPath(new URL('../data/gifts/', import.meta.url));
const INDEX = `${GIFT_DIR}index.json`;
const EXT = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/gif': 'gif' };
const MAX_BYTES = 1_000_000;

// Regalo que representa cada nivel (por nombre en el catálogo de TikTok)
const FEATURED = {
  gift_small: ['rose', 'rosa'],
  gift_medium: ['perfume'],
  gift_large: ['lion', 'leon'],
};
// Si no aparece por nombre, se usa el más cercano a este valor en diamantes, dentro del nivel
const TARGET = { gift_small: 1, gift_medium: TIERS.medium, gift_large: TIERS.large };
const RANGE = { gift_small: [0, TIERS.medium], gift_medium: [TIERS.medium, TIERS.large], gift_large: [TIERS.large, Infinity] };

const norm = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Solo https con nombre de dominio: nada de IPs, localhost ni otros esquemas. */
export function isSafeUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && /\.[a-z]/i.test(u.hostname);
  } catch {
    return false;
  }
}

/** Reduce un regalo del catálogo de TikTok a { id, name, diamonds, url }, o null si no sirve. */
export function normalizeGift(raw) {
  const url = [raw?.image?.url_list, raw?.image?.url, raw?.icon?.url_list, raw?.giftImage?.url]
    .flat()
    .find(isSafeUrl);
  const name = String(raw?.name || '').slice(0, 40);
  if (!url || !name) return null;
  return { id: String(raw.id ?? name), name, diamonds: Number(raw.diamond_count ?? raw.diamondCount) || 0, url };
}

/** Elige un regalo del catálogo para cada nivel. */
export function pickFeatured(gifts) {
  const picked = {};
  for (const tier of Object.keys(FEATURED)) {
    const byName = gifts.find((g) => FEATURED[tier].includes(norm(g.name)));
    const [min, max] = RANGE[tier];
    const nearest = gifts
      .filter((g) => g.diamonds >= min && g.diamonds < max)
      .sort((a, b) => Math.abs(a.diamonds - TARGET[tier]) - Math.abs(b.diamonds - TARGET[tier]))[0];
    if (byName || nearest) picked[tier] = byName || nearest;
  }
  return picked;
}

async function download(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const ext = EXT[res.headers.get('content-type')?.split(';')[0]];
  if (!ext) throw new Error('no es una imagen');
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > MAX_BYTES) throw new Error('imagen demasiado grande');
  return { buffer, ext };
}

export function createGiftStore() {
  let featured = load();

  /** Lee data/gifts/index.json; solo incluye imágenes que existan en disco. */
  function load() {
    try {
      const index = JSON.parse(readFileSync(INDEX, 'utf8'));
      const result = {};
      for (const [tier, entry] of Object.entries(index)) {
        const valid = Object.hasOwn(FEATURED, tier) && /^[\w.-]+$/.test(entry.file) && existsSync(GIFT_DIR + entry.file);
        if (valid) result[tier] = { name: entry.name, diamonds: entry.diamonds, image: `/gift-img/${entry.file}?v=${Number(entry.v) || 0}` };
      }
      return result;
    } catch {
      return {};
    }
  }

  return {
    /** { gift_small: { name, diamonds, image }, ... } con lo que haya guardado. */
    get featured() {
      return featured;
    },
    /** Recibe el catálogo de TikTok, guarda las imágenes y devuelve los regalos destacados. */
    async refresh(rawList) {
      const gifts = (Array.isArray(rawList) ? rawList : []).map(normalizeGift).filter(Boolean);
      const index = {};
      mkdirSync(GIFT_DIR, { recursive: true });
      for (const [tier, gift] of Object.entries(pickFeatured(gifts))) {
        try {
          const { buffer, ext } = await download(gift.url);
          const file = `${tier}.${ext}`;
          writeFileSync(GIFT_DIR + file, buffer);
          index[tier] = { name: gift.name, diamonds: gift.diamonds, file, v: Date.now() };
        } catch (err) {
          console.warn(`[Regalos] No se pudo guardar "${gift.name}":`, err.message);
        }
      }
      if (Object.keys(index).length) {
        writeFileSync(INDEX, JSON.stringify(index, null, 2));
        featured = load();
      }
      return featured;
    },
  };
}
