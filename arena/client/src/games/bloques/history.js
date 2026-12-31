// Victorias, puntos del día y donadores. Se guardan en este navegador, por usuario de TikTok.
const today = () => new Date().toLocaleDateString('sv');
const blank = () => ({ wins: {}, last: [], day: today(), points: {}, donors: {} });
const top = (map, count) => Object.entries(map).map(([id, [name, total]]) => ({ id, name, total })).sort((a, b) => b.total - a.total).slice(0, count);
const add = (map, id, name, total) => { map[id] = [name, (map[id]?.[1] || 0) + total]; };
/** Guarda solo a los mejores para no llenar el navegador. */
const trim = (map) => Object.fromEntries(top(map, 300).map(({ id, name, total }) => [id, [name, total]]));

export function createHistory(user) {
  const key = `readtik_bloques_${user || 'local'}`;
  let data = blank();
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.wins && saved?.points && saved?.donors && Array.isArray(saved.last)) data = saved;
  } catch { /* sin historial guardado */ }
  const fresh = () => { if (data.day !== today()) Object.assign(data, { day: today(), points: {}, donors: {} }); };
  const save = () => {
    for (const name of ['wins', 'points', 'donors']) data[name] = trim(data[name]);
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* navegador lleno o privado */ }
  };
  return {
    race(results) {
      fresh();
      // Los robots completan la carrera, pero no salen en el historial
      const people = results.filter((r) => !r.bot);
      const first = results[0];
      if (first && !first.bot) {
        add(data.wins, first.id, first.name, 1);
        data.last = [first.name, ...data.last].slice(0, 8);
      }
      for (const r of people) if (r.points) add(data.points, r.id, r.name, r.points);
      save();
    },
    gift(id, name, coins) {
      fresh();
      add(data.donors, id, name, coins);
      save();
    },
    wins: (id) => data.wins[id]?.[1] || 0,
    get winners() { return top(data.wins, 8); },
    get last() { return data.last; },
    get points() { fresh(); return top(data.points, 1); },
    get donors() { fresh(); return top(data.donors, 3); },
  };
}
