// Iconos de la interfaz (Lucide). Solo se incluyen los que se usan.
// Se piden por nombre en kebab-case: icon('gamepad-2').
import {
  Angry, Blocks, Bomb, Brain, Calculator, Castle, CircleCheck, Circle, Coins, Copy, Crown, ExternalLink, Flag, Flame,
  Flower2, Gamepad2, Gem, Gift, Hand, Heart, HeartPulse, History, Lightbulb, MessageCircle, MessageSquare, Orbit,
  PartyPopper, Pause, Play, Plug, Rocket, RotateCcw, Search, Shield, SlidersHorizontal, Sparkles, SpellCheck, Swords,
  Timer, Trophy, Unplug, UserPlus, Users, Volume2, X, Zap, createElement,
} from 'lucide';

const ICONS = {
  Angry, Blocks, Bomb, Brain, Calculator, Castle, CircleCheck, Circle, Coins, Copy, Crown, ExternalLink, Flag, Flame,
  Flower2, Gamepad2, Gem, Gift, Hand, Heart, HeartPulse, History, Lightbulb, MessageCircle, MessageSquare, Orbit,
  PartyPopper, Pause, Play, Plug, Rocket, RotateCcw, Search, Shield, SlidersHorizontal, Sparkles, SpellCheck, Swords,
  Timer, Trophy, Unplug, UserPlus, Users, Volume2, X, Zap,
};

// 'flower-2' -> 'Flower2'
const pascal = (name) => name.replace(/(^|-)(\w)/g, (_, _dash, letter) => letter.toUpperCase());

/** Devuelve un <svg>. Por defecto mide 1em, así que hereda tamaño y color del texto. */
export function icon(name, size = '1em') {
  const node = createElement(ICONS[pascal(name)] || ICONS.Circle, { class: 'i' });
  // Por estilo (no por atributo) para que el tamaño pedido gane al CSS base de .i
  node.style.width = node.style.height = size;
  node.setAttribute('aria-hidden', 'true');
  return node;
}

/** La imagen real de un regalo de TikTok; si no carga, vuelve al icono. */
export function iconOrImage(name, image, size = '1em', emoji = '') {
  const fallback = () => {
    if (!emoji) return icon(name, size);
    const span = document.createElement('span');
    span.className = 'i gift-emoji';
    span.textContent = emoji;
    // El tamaño va en font-size; el ancho y alto (1em) se miden sobre ese mismo tamaño
    span.style.fontSize = size;
    span.style.width = span.style.height = '1em';
    span.setAttribute('aria-hidden', 'true');
    return span;
  };
  if (!image) return fallback();
  const img = document.createElement('img');
  img.className = 'i gift-img';
  img.src = image;
  img.alt = '';
  img.draggable = false;
  img.referrerPolicy = 'no-referrer';
  img.style.width = img.style.height = size;
  img.onerror = () => img.replaceWith(fallback());
  return img;
}

/** Icono (o imagen de regalo) seguido de texto. El texto va como texto, nunca como HTML. */
export function labeled(name, text, size, image, emoji) {
  const span = document.createElement('span');
  span.className = 'label';
  span.append(iconOrImage(name, image, size, emoji), document.createTextNode(text));
  return span;
}

/** Sustituye en el HTML estático cada <i data-icon="nombre"></i> por su icono. */
export function hydrateIcons(root = document) {
  for (const holder of root.querySelectorAll('[data-icon]')) {
    holder.replaceWith(icon(holder.dataset.icon, holder.dataset.size));
  }
}
