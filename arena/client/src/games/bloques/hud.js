// Marcadores sobre la carrera. Es DOM normal: el anfitrión lo copia tal cual a TikTok Studio.
import { createRoot, el } from '../lib.js';
import { TEAM, lookOf } from './looks.js';
import { FRENZY } from './race.js';
import { LENGTH, TRACKS } from './tracks.js';

const TIPS = ['Comenta = EMPUJÓN', '50 likes = ACELERÓN', 'Una palabra empuja más'];

export function createHud(stage) {
  const [root, $] = createRoot(stage, 'bloques', `
    <div class="boxes">
      <p class="winner"><small>ÚLTIMO GANADOR</small><b></b></p>
      <p class="most"><small>MÁS GANADOR</small><b></b></p>
      <p class="today"><small></small><b></b></p>
    </div>
    <div class="left">
      <ol class="order"></ol>
      <div class="taps"><small>MÁS TAPS</small><ol></ol></div>
      <div class="donors"><small>TOP DONADORES DE HOY</small><ol></ol></div>
    </div>
    <div class="center">
      <p class="count"></p><p class="where"></p>
      <p class="solo">¿Quién es el más rápido?</p>
      <div class="teams"><b></b><b></b></div>
      <div class="frenzy"><i></i><span></span></div>
      <p class="tip"></p>
    </div>
    <div class="card"></div>
    <div class="arrival"><b></b><span>¡ENTRÓ A LA CARRERA!</span></div>
    <div class="podium"><p class="crown"></p><b></b><p class="times"></p></div>
    <div class="notes"></div>
    <ul class="gifts"></ul>
    <div class="map"></div>`);
  let gifts = []; // { power, image, times }
  const giftImage = ({ image, times }) => {
    const node = el('i');
    node.append(Object.assign(document.createElement('img'), { src: image, alt: '' }));
    if (times > 1) node.append(el('u', '', `×${times}`));
    return node;
  };
  let mapOf = -1;
  let refresh = 0;
  let noteId = 0;
  let notes = []; // { node, left }
  let arrival = 0;

  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const lines = (list, rows) => list.replaceChildren(...rows);
  const pair = (left, right, className = '') => { const li = el('li', className); li.append(el('span', '', left), el('b', '', right)); return li; };

  function drawMap(path, index) {
    mapOf = index;
    const zs = path.points.map((p) => p[1]);
    const height = Math.max(...zs);
    // Vista desde arriba con la salida arriba y la meta abajo; el ancho se exagera para que se lean las curvas
    const xy = ([x, z]) => `${(50 - x * 1.25).toFixed(1)},${(8 + z / height * 100).toFixed(1)}`;
    const quarter = Math.floor(path.points.length / 4);
    const parts = [0, 1, 2, 3].map((i) => {
      const list = path.points.slice(i * quarter, (i + 1) * quarter + 1).filter((_, n) => n % 12 === 0 || n === quarter).map(xy).join(' ');
      return `<polyline points="${list}" fill="none" stroke="${TRACKS[index].zones[i].map}" stroke-width="4.6" stroke-linecap="round"/>`;
    });
    const all = path.points.filter((_, n) => n % 12 === 0).map(xy).join(' ');
    $('map').innerHTML = `<svg viewBox="0 0 100 124"><polyline points="${all}" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>${parts.join('')}<circle r="4.6" fill="#ff8a1f" stroke="#fff" stroke-width="1.8"/></svg><span>META</span>`;
    $('map').dot = (s) => {
      const p = path.points[Math.min(path.points.length - 1, Math.max(0, Math.round(s / LENGTH * (path.points.length - 1))))];
      const [cx, cy] = xy(p).split(',');
      const circle = $('map').querySelector('circle');
      circle.setAttribute('cx', cx);
      circle.setAttribute('cy', cy);
    };
  }

  function lobbyCard(clock, history) {
    const winners = history.winners;
    // Primero los poderes y luego el historial, si ya hay
    if (clock > 7.5 || !winners.length) {
      if ($('card').className === 'card powers' && $('card').gifts === gifts) return; // ya está puesta
      $('card').gifts = gifts;
      const rows = gifts.map((gift) => {
        const { power } = gift;
        const li = el('li');
        const name = el('b', '', power.name);
        name.style.color = power.color;
        li.append(giftImage(gift), el('em', '', String(power.cost)), name, el('span', '', power.info));
        return li;
      });
      const list = el('ul');
      list.append(...rows);
      $('card').className = 'card powers';
      $('card').replaceChildren(el('h3', '', '¿QUÉ ACTIVA CADA REGALO?'), list, el('p', '', 'otro regalo cuenta por sus monedas · comentar empuja'));
    } else {
      const winnersList = el('ol');
      winnersList.append(el('h4', '', 'MÁS GANADORES'), ...winners.map((w, i) => pair(`${i + 1} ${w.name}`, `🏆 ${w.total}`)));
      const last = el('ol');
      last.append(el('h4', '', 'ÚLTIMOS GANADORES'), ...history.last.map((name, i) => pair(`${i + 1} ${name}`, '')));
      const both = el('div', 'both');
      both.append(winnersList, last);
      $('card').className = 'card past';
      $('card').replaceChildren(el('h3', '', 'HISTORIAL DE VICTORIAS'), both);
    }
  }

  function resultsCard(results, team, history) {
    const list = el('ol');
    list.append(...results.slice(0, 16).map((r) => {
      const wins = history.wins(r.id);
      const li = pair(`${r.place} ${r.name}`, r.points ? `${wins ? `🏆${wins} ` : ''}+${r.points} pts` : r.taps ? `${r.taps} ♥` : '');
      li.style.background = team ? TEAM[r.team] : lookOf(r.seed ?? 0).shirt;
      return li;
    }));
    $('card').className = 'card results';
    $('card').replaceChildren(el('h3', '', 'QUÉDATE: CORRES LA PRÓXIMA'), el('p', '', 'Comenta y sales con ventaja'), list);
  }

  return {
    root,
    setGifts(next) {
      gifts = next;
      $('gifts').replaceChildren(...gifts.map((gift) => {
        const li = el('li');
        const name = el('b', '', gift.power.name);
        name.style.color = gift.power.color;
        li.append(giftImage(gift), name);
        return li;
      }));
    },
    note(title, name = '', color = '#fff') {
      const node = el('p');
      node.dataset.k = ++noteId; // el espejo de Studio no recicla avisos
      const b = el('b', '', title);
      b.style.color = color;
      node.append(b, el('span', '', name));
      $('notes').append(node);
      notes.push({ node, left: 3.4 });
      if (notes.length > 3) notes.shift().node.remove();
    },
    arrive(name) {
      text($('arrival').firstElementChild, name);
      arrival = 2.4;
    },
    update(race, history, dt) {
      const { state } = race;
      notes = notes.filter((note) => (note.left -= dt) > 0 || note.node.remove());
      if (arrival > 0) arrival -= dt;
      if (mapOf !== state.track) drawMap(race.path, state.track);
      if ((refresh -= dt) > 0) return;
      refresh = .2;

      const { phase, clock, order, event, frenzy } = state;
      const track = TRACKS[state.track];
      root.className = `quiz bloques ${phase}${state.team ? ' versus' : ''}${phase === 'lobby' && clock < 5 ? ' ready' : ''}`;
      $('arrival').classList.toggle('show', phase === 'lobby' && arrival > 0 && clock >= 5);

      text($('winner').lastElementChild, history.last[0] || '—');
      const [most] = history.winners;
      text($('most').lastElementChild, most ? `${most.name} 🏆${most.total}` : '—');
      const now = new Date();
      const minutes = 1440 - now.getHours() * 60 - now.getMinutes();
      text($('today').firstElementChild, `FINAL EN ${Math.floor(minutes / 60)} H ${minutes % 60} MIN`);
      const [best] = history.points;
      text($('today').lastElementChild, best ? `${best.name} · ${best.total} pts` : '—');

      if (phase === 'lobby') {
        text($('count'), `SALIDA EN ${Math.max(1, Math.ceil(clock))}`);
        const real = state.people;
        text($('where'), `PISTA: ${track.name.toUpperCase()}`);
        text($('solo'), real ? `${real} de 100 listos` : 'Entra al live y ya corres');
        text($('tip'), state.team ? 'ESCRIBE ROJO O AZUL' : 'ENTRAS SOLO AL LLEGAR');
        lobbyCard(clock, history);
        return;
      }
      if (phase === 'podium') {
        const winner = state.results[0];
        const wins = winner.bot ? 0 : history.wins(winner.id);
        text($('crown'), state.team ? `¡GANA EL EQUIPO ${state.score[0] > state.score[1] ? 'ROJO' : 'AZUL'}!` : '¡GANA LA CARRERA!');
        text($('podium').querySelector('b'), winner.name);
        text($('times'), wins > 1 ? `¡Ya lleva ${wins} victorias!` : wins ? '¡Su primera victoria!' : '');
        root.classList.toggle('table', clock <= 7);
        if (clock <= 7 && !$('card').classList.contains('results')) {
          resultsCard(state.results.map((r) => ({ ...r, seed: state.runners.get(r.id)?.seed })), state.team, history);
        }
        return;
      }

      const front = Math.max(0, order.find((r) => !r.place)?.s ?? LENGTH);
      const lead = order[0].place ? LENGTH : front;
      text($('where'), `${track.zones[state.zone].name.toUpperCase()} ${Math.min(100, Math.floor(lead / LENGTH * 100))}%`);
      text($('solo'), '¿Quién es el más rápido?');
      const [red, blue] = $('teams').children;
      text(red, `ROJO ${state.score[0]}`);
      text(blue, `${state.score[1]} AZUL`);
      red.style.flexGrow = Math.max(12, state.score[0]);
      blue.style.flexGrow = Math.max(12, state.score[1]);
      const [bar, label] = $('frenzy').children;
      bar.style.width = frenzy > 0 ? '100%' : `${state.likes / FRENZY * 100}%`;
      $('frenzy').classList.toggle('on', frenzy > 0);
      text(label, frenzy > 0 ? '¡FRENESÍ!' : `TOQUEN: ${state.likes} / ${FRENZY} = FRENESÍ`);

      const step = Math.floor(clock / 4);
      const tip = $('tip');
      if (event) {
        tip.className = 'tip event';
        text(tip, event.name);
      } else {
        tip.className = 'tip event';
        text(tip, TIPS[step % TIPS.length]);
      }

      lines($('order'), order.slice(0, 10).map((r, i) => {
        const wins = history.wins(r.id);
        const li = pair(`${i + 1} ${r.name}`, wins ? `🏆${wins}` : '');
        li.style.background = state.team ? TEAM[r.team] : lookOf(r.seed).shirt;
        return li;
      }));
      const tappers = [...state.runners.values()].filter((r) => r.taps).sort((a, b) => b.taps - a.taps).slice(0, 4);
      $('taps').hidden = !tappers.length;
      lines($('taps').lastElementChild, tappers.map((r) => pair(r.name, String(r.taps))));
      const donors = history.donors;
      $('donors').hidden = !donors.length;
      lines($('donors').lastElementChild, donors.map((d, i) => pair(`${i + 1} ${d.name}`, String(d.total))));
      $('map').dot(lead);
    },
  };
}
