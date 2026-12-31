import { TRIVIA } from '../../../../shared/trivia.js';
import { createDeck } from '../../deck.js';
import { createBoard, createRoot, el, shuffle } from '../lib.js';
import './trivia.css';

const ROUND = 15; // segundos para responder
const KEYS = ['A', 'B', 'C', 'D'];
const ANSWER = /^\s*([a-d])\s*[).:!-]?\s*$/i;

export function mount({ stage, ui }) {
  const [root, $] = createRoot(stage, 'trivia',
    '<h2>TRIVIA</h2><p class="question"></p><div class="options"></div><div class="timer"><i></i></div><p class="clock"></p><p class="hint">Responde A, B, C o D en el chat</p><ol class="ranking"></ol>');
  const board = createBoard($('ranking'));

  const deck = createDeck('trivia', TRIVIA, (one) => one.question);
  let item = null;
  let options = [];
  let votes = new Map(); // uniqueId -> { nickname, index }
  let removed = new Set();
  let timer = 0;
  let total = ROUND;
  let pause = 0;
  let golden = false;

  function paint(showAnswer = false) {
    const counts = options.map((_, i) => [...votes.values()].filter((v) => v.index === i).length);
    const most = Math.max(1, ...counts);
    $('options').replaceChildren(...options.map((option, i) => {
      const state = showAnswer ? (option.correct ? ' right' : ' wrong') : removed.has(i) ? ' off' : '';
      const row = el('div', `opt${state}`);
      const bar = el('i');
      bar.style.width = `${(counts[i] / most) * 100}%`;
      row.append(bar, el('span', 'key', KEYS[i]), el('span', 'text', option.text), el('em', '', counts[i] || ''));
      return row;
    }));
    root.classList.toggle('golden', golden);
  }

  function next() {
    item = deck.draw().item;
    const wrong = shuffle(item.pool()).slice(0, 3);
    options = shuffle([{ text: item.answer, correct: true }, ...wrong.map((text) => ({ text, correct: false }))]);
    votes = new Map();
    removed = new Set();
    golden = false;
    timer = total = ROUND;
    pause = 0;
    $('question').textContent = item.question;
    paint();
  }

  function reveal() {
    const right = options.findIndex((o) => o.correct);
    const winners = [...votes].filter(([, v]) => v.index === right);
    for (const [uniqueId, v] of winners) board.add({ uniqueId, nickname: v.nickname }, golden ? 20 : 10);
    if (winners.length) ui.flash();
    ui.banner(`${KEYS[right]}: ${options[right].text} · ${winners.length} acierto${winners.length === 1 ? '' : 's'}`, 'circle-check', 3600);
    pause = 4;
    paint(true);
  }

  next();

  return {
    handle(actionId, event) {
      if (pause > 0) return;
      if (actionId === 'chat') {
        const match = ANSWER.exec(event.text);
        if (!match) return;
        const index = KEYS.indexOf(match[1].toUpperCase());
        if (removed.has(index) || votes.has(event.uniqueId)) return; // la primera respuesta es la que vale
        votes.set(event.uniqueId, { nickname: event.nickname, index });
        paint();
        return;
      }
      if (actionId === 'gift_small') {
        const wrong = options.map((o, i) => i).filter((i) => !options[i].correct && !removed.has(i));
        for (const i of shuffle(wrong).slice(0, 2)) removed.add(i);
        ui.feed(`${event.nickname} elimina opciones`, 'gift');
        paint();
      } else if (actionId === 'gift_medium') {
        timer = total = Math.min(timer + 8, ROUND + 8);
        ui.feed(`${event.nickname} suma 8 segundos`, 'timer');
      } else if (actionId === 'gift_large') {
        golden = true;
        ui.banner(`${event.nickname}: puntos dobles`, 'sparkles');
        paint();
      }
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
      if (timer <= 0) reveal();
      $('timer').firstElementChild.style.width = `${Math.max(0, timer / total) * 100}%`;
      $('clock').textContent = pause > 0 ? '' : `${Math.max(0, Math.ceil(timer))} s · ${votes.size} respuesta${votes.size === 1 ? '' : 's'}`;
    },
    destroy() {},
  };
}
