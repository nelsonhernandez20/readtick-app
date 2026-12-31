import { FLAGS } from '../../../../shared/flags.js';
import { createDeck } from '../../deck.js';
import { createBoard, createRoot, el, phrase, rand } from '../lib.js';
import './flags.css';

const REVEAL_EVERY = 10; // segundos entre letras reveladas solas

/** ¿El texto nombra a este país? "Guinea Ecuatorial" no vale por "Guinea": gana el nombre más largo. */
function names(text, country) {
  const said = phrase(text);
  const hits = FLAGS.flatMap((one) => one.answers.map((answer) => ({ one, key: phrase(answer) }))).filter(({ key }) => said.includes(key));
  return hits.some(({ one, key }) => one === country && !hits.some((other) => other.one !== country && other.key !== key && other.key.includes(key)));
}

export function mount({ stage, ui }) {
  const [root, $] = createRoot(stage, 'flags',
    '<h2>ADIVINA LA BANDERA</h2><div class="flag"></div><div class="letters"></div><p class="meta"></p><div class="timer"><i></i></div><p class="clock"></p><p class="hint">Escribe el país en el chat</p><ol class="ranking"></ol>');
  const board = createBoard($('ranking'));

  const deck = createDeck('flags', { FLAGS }, (item) => item.code);
  let country = null;
  let revealed = new Set();
  let timer = 0;
  let pause = 0;
  let golden = false;

  const name = () => country.name.toUpperCase();
  const hiddenLetters = () => [...name()].map((c, i) => i).filter((i) => name()[i] !== ' ' && !revealed.has(i));

  function draw(all = false) {
    $('letters').replaceChildren(...[...name()].map((letter, i) => {
      if (letter === ' ') return el('b', 'gap');
      return el('b', '', all || revealed.has(i) ? letter : '');
    }));
    root.classList.toggle('golden', golden);
    const left = hiddenLetters().length;
    $('meta').textContent = `${left} letra${left === 1 ? '' : 's'} por descubrir · vale ${left * (golden ? 3 : 1)}`;
  }

  function next() {
    country = deck.draw().item;
    revealed = new Set();
    timer = REVEAL_EVERY;
    pause = 0;
    golden = false;
    $('flag').textContent = country.emoji;
    draw();
  }

  function finish(message, iconName) {
    pause = 4;
    draw(true);
    ui.banner(message, iconName, 3800);
  }

  function reveal(count) {
    for (let n = 0; n < count && pause <= 0; n++) {
      const hidden = hiddenLetters();
      if (hidden.length <= 1) return finish(`Nadie acertó: era ${country.name}`);
      revealed.add(hidden[rand(hidden.length)]);
      draw();
    }
  }

  next();

  return {
    handle(actionId, event) {
      if (pause > 0) return;
      if (actionId === 'chat') {
        if (!names(event.text, country)) return;
        const won = hiddenLetters().length * (golden ? 3 : 1);
        board.add(event, won);
        ui.flash();
        finish(`${event.nickname} acertó ${country.name} (+${won})`, 'trophy');
        return;
      }
      if (actionId === 'gift_large') {
        golden = true;
        draw();
        ui.banner(`${event.nickname} activa la ronda de oro`, 'sparkles');
        return;
      }
      ui.feed(`${event.nickname} destapa letras`, 'search');
      reveal(actionId === 'gift_medium' ? 2 : 1);
    },
    restart() {
      board.clear();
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
      timer -= dt;
      if (timer <= 0) {
        timer = REVEAL_EVERY;
        reveal(1);
      }
      $('timer').firstElementChild.style.width = `${(timer / REVEAL_EVERY) * 100}%`;
      $('clock').textContent = pause > 0 ? '' : `Siguiente letra en ${Math.ceil(timer)} s`;
    },
    destroy() {},
  };
}
