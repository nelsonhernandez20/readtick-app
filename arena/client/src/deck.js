// Mazo sin repeticiones. Lo ya mostrado se guarda en el navegador: tampoco se repite
// al recargar o al volver de otro juego. Cuando se agota todo, empieza de nuevo.
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/**
 * `groups`: { nombre: [elementos] }. Primero se sortea el grupo, para que haya variedad aunque uno sea enorme.
 * `keyOf` da un texto único y estable por elemento.
 */
export function createDeck(id, groups, keyOf) {
  const storeKey = `arenaSeen:${id}`;
  let seen = new Set();
  try {
    seen = new Set(JSON.parse(localStorage.getItem(storeKey)) || []);
  } catch {
    // Sin almacenamiento, el mazo solo recuerda esta partida
  }
  const fill = () => Object.entries(groups)
    .map(([name, items]) => [name, items.filter((item) => !seen.has(keyOf(item)))])
    .filter(([, items]) => items.length);
  let left = fill();

  return {
    draw() {
      if (!left.length) {
        seen.clear();
        left = fill();
      }
      const group = pick(left);
      const [name, items] = group;
      const [item] = items.splice(Math.floor(Math.random() * items.length), 1);
      if (!items.length) left = left.filter((one) => one !== group);
      seen.add(keyOf(item));
      try {
        localStorage.setItem(storeKey, JSON.stringify([...seen]));
      } catch {
        // Igual que arriba
      }
      return { group: name, item };
    },
  };
}
