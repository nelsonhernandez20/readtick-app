// Copia el DOM del juego (panel) a la fuente de TikTok Studio como datos, nunca como HTML:
// al recibirlo solo se crean las etiquetas y atributos de estas listas.
const TAGS = new Set(['div', 'span', 'p', 'b', 'i', 'em', 'u', 'small', 'h1', 'h2', 'ol', 'ul', 'li', 'img']);
const SVG_TAGS = new Set(['svg', 'g', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'rect', 'text']);
const ATTRS = new Set([
  'class', 'style', 'hidden', 'src', 'data-k', 'viewBox', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'x1', 'x2', 'y1', 'y2',
  'points', 'width', 'height', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
  'opacity', 'text-anchor', 'font-size', 'font-family',
]);
const SVG_NS = 'http://www.w3.org/2000/svg';

const safe = (name, value) => {
  if (!ATTRS.has(name)) return false;
  if (name === 'src') return value.startsWith('/arena/') || value.startsWith('https://');
  return name !== 'style' || !/url\(/i.test(value);
};

/** Hijos de `node`: texto -> string, elemento -> [etiqueta, atributos, hijos], canvas -> 0 (cada lado pinta el suyo). */
export function snapshot(node) {
  const list = [];
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) list.push(child.data);
    else if (child.nodeType === Node.ELEMENT_NODE) {
      const tag = child.localName;
      if (tag === 'canvas') list.push(0);
      else {
        const attrs = {};
        for (const { name, value } of child.attributes) if (ATTRS.has(name)) attrs[name] = value;
        list.push([tag, attrs, snapshot(child)]);
      }
    }
  }
  return list;
}

/** Deja los hijos de `parent` como en `list`, reutilizando nodos para no cortar transiciones. */
export function patch(parent, list) {
  if (!Array.isArray(list)) return;
  let node = parent.firstChild;
  for (const item of list) {
    if (item === 0) {
      node = node?.nextSibling ?? null;
      continue;
    }
    if (typeof item === 'string') {
      if (node?.nodeType === Node.TEXT_NODE) {
        if (node.data !== item) node.data = item;
      } else node = parent.insertBefore(document.createTextNode(item), node);
      node = node.nextSibling;
      continue;
    }
    const [tag, attrs = {}, children] = Array.isArray(item) ? item : [];
    const isSvg = SVG_TAGS.has(tag);
    if (!isSvg && !TAGS.has(tag)) continue;
    // Las líneas de actividad llevan clave: al irse la primera, no se recicla su animación en la siguiente
    while (node?.dataset?.k && node.dataset.k !== attrs['data-k']) {
      const gone = node;
      node = node.nextSibling;
      gone.remove();
    }
    if (node?.localName !== tag) {
      node = parent.insertBefore(isSvg ? document.createElementNS(SVG_NS, tag) : document.createElement(tag), node);
    }
    for (const { name } of [...node.attributes]) if (!(name in attrs)) node.removeAttribute(name);
    for (const [name, raw] of Object.entries(attrs)) {
      const value = String(raw);
      if (safe(name, value) && node.getAttribute(name) !== value) node.setAttribute(name, value);
    }
    patch(node, children);
    node = node.nextSibling;
  }
  while (node) {
    const gone = node;
    node = node.nextSibling;
    gone.remove();
  }
}
