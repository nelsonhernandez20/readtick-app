import { WORDS } from '../../../../shared/words.js';
import { createDeck } from '../../deck.js';
import './words.css';

const REVEAL_EVERY = 12; // segundos
const GOLD_COINS = 30; // los regalos medianos más baratos destapan dos letras
const SHOW_FIRST = 2; // segundos que se ve una palabra antes de darla por comprada
const clean = (text) => text.toUpperCase().replace(/[ÁÀÄ]/g, 'A').replace(/[ÉÈË]/g, 'E').replace(/[ÍÌÏ]/g, 'I').replace(/[ÓÒÖ]/g, 'O').replace(/[ÚÙÜ]/g, 'U');

export function mount({ stage, ui }) {
  const root = document.createElement('div');
  root.className = 'words';
  root.innerHTML = '<h2>PALABRA SECRETA</h2><p class="category"></p><div class="letters"></div><p class="meta"></p><div class="timer"><i></i></div><p class="clock"></p><p class="hint">Escribe tu respuesta en el chat</p><ol class="ranking"></ol>';
  stage.append(root);
  const $ = (name) => root.querySelector(`.${name}`);

  const deck = createDeck('words', WORDS, (item) => item);
  const points = new Map();
  let word = '';
  let revealed = new Set();
  let timer = 0;
  let pause = 0;
  let golden = false;
  // Regalos que llegan entre palabra y palabra: cuentan para la siguiente, no se pierden
  let buyers = [];
  let goldNext = 0;
  let buyIn = 0;

  function draw(all = false) {
    $('letters').replaceChildren(...[...word].map((letter, i) => {
      const box = document.createElement('b');
      box.textContent = all || revealed.has(i) ? letter : '';
      return box;
    }));
    root.classList.toggle('golden', golden);
    const left = word.length - revealed.size;
    $('meta').textContent = `${left} letra${left === 1 ? '' : 's'} por descubrir · vale ${(left) * (golden ? 3 : 1)}`;
  }

  function ranking() {
    const top = [...points.values()].sort((a, b) => b.points - a.points).slice(0, 5);
    $('ranking').replaceChildren(...top.map((p) => {
      const li = document.createElement('li');
      li.textContent = `${p.nickname} · ${p.points}`;
      return li;
    }));
  }

  function next() {
    const { group, item } = deck.draw();
    word = item;
    revealed = new Set();
    timer = REVEAL_EVERY;
    pause = 0;
    golden = goldNext > 0;
    if (golden) goldNext--;
    buyIn = SHOW_FIRST;
    $('category').textContent = group;
    draw();
  }

  function finish(message, iconName) {
    pause = 4;
    draw(true);
    ui.banner(message, iconName, 3800);
  }

  function score(event, won) {
    const player = points.get(event.uniqueId) || { nickname: event.nickname, points: 0 };
    player.points += won;
    points.set(event.uniqueId, player);
    ranking();
    ui.flash();
  }

  /** Vale la palabra entera, aunque ya tenga letras destapadas. */
  function buy(event) {
    const won = word.length * (golden ? 3 : 1);
    score(event, won);
    finish(`${event.nickname} compró ${word} (+${won})`, 'gift');
  }

  function reveal(count) {
    for (let n = 0; n < count && pause <= 0; n++) {
      const hidden = [...word].map((_, i) => i).filter((i) => !revealed.has(i));
      revealed.add(hidden[Math.floor(Math.random() * hidden.length)]);
      if (hidden.length <= 1) finish(`Nadie acertó: era ${word}`);
      else draw();
    }
  }

  next();

  return {
    handle(actionId, event) {
      if (actionId === 'gift_large') {
        if (pause > 0 || buyers.length) buyers.push(event);
        else buy(event);
        return;
      }
      if (actionId === 'gift_medium' && (event.chosen || event.diamonds >= GOLD_COINS)) {
        if (pause > 0 || golden) goldNext++;
        else {
          golden = true;
          draw();
        }
        ui.banner(`${event.nickname} activa la ronda de oro`, 'sparkles');
        return;
      }
      if (pause > 0) return;
      if (actionId === 'chat') {
        // La Ñ se respeta; solo se ignoran las tildes
        if (!clean(event.text).split(/[^A-ZÑ]+/).includes(word)) return;
        const won = (word.length - revealed.size) * (golden ? 3 : 1);
        score(event, won);
        finish(`${event.nickname} acertó ${word} (+${won})`, 'trophy');
        return;
      }
      ui.feed(`${event.nickname} destapa letras`, 'search');
      reveal(actionId === 'gift_medium' ? 2 : 1);
    },
    restart() {
      points.clear();
      buyers = [];
      goldNext = 0;
      ranking();
      next();
    },
    key(code) {
      if (code === 'KeyR') next();
    },
    resize() {},
    update(dt) {
      if (pause > 0) {
        if ((pause -= dt) <= 0) next();
        return;
      }
      if (buyers.length && (buyIn -= dt) <= 0) {
        buy(buyers.shift());
        return;
      }
      timer -= dt;
      if (timer <= 0) {
        timer = REVEAL_EVERY;
        reveal(1);
      }
      $('timer').firstElementChild.style.width = `${(timer / REVEAL_EVERY) * 100}%`;
      $('clock').textContent = pause > 0 ? '' : `Siguiente letra en ${Math.ceil(timer)} s`;
    },
    destroy() {},
    debug: () => ({ get word() { return word; }, points }),
  };
}
