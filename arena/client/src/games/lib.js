// Piezas comunes de los juegos hechos con DOM. Todo texto de espectadores se
// inserta con textContent, nunca como HTML.
import './lib.css';

export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const rand = (n) => Math.floor(Math.random() * n);

export const shuffle = (list) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

// Minúsculas y sin tildes: "Perú" y "peru" son lo mismo
export const normalize = (text) => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Texto como palabras sueltas entre espacios, para buscar frases completas con includes()
export const phrase = (text) => ` ${normalize(text).replace(/[^a-z0-9]+/g, ' ').trim()} `;

export function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

/** Contenedor del juego. `html` es siempre una plantilla fija, sin datos externos. */
export function createRoot(stage, name, html) {
  const root = el('div', `quiz ${name}`);
  root.innerHTML = html;
  stage.append(root);
  return [root, (cls) => root.querySelector(`.${cls}`)];
}

/** Marcador de los 5 mejores sobre una <ol>. */
export function createBoard(list) {
  const scores = new Map();
  const render = () => {
    const top = [...scores.values()].sort((a, b) => b.points - a.points).slice(0, 5);
    list.replaceChildren(...top.map((p) => el('li', '', `${p.nickname} · ${p.points}`)));
  };
  return {
    add({ uniqueId, nickname }, points) {
      const player = scores.get(uniqueId) || { nickname, points: 0 };
      player.points += points;
      scores.set(uniqueId, player);
      render();
    },
    clear() {
      scores.clear();
      render();
    },
  };
}
