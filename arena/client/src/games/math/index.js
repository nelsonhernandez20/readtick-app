import { createBoard, createRoot, normalize, pick, rand } from '../lib.js';
import './math.css';

const ROUND = 14; // segundos por operación

// Las operaciones se vuelven más difíciles a medida que el chat acierta
function makeProblem(level) {
  const op = pick(['+', '-', '×']);
  if (op === '×') {
    const a = 2 + rand(9 + level);
    const b = 2 + rand(9);
    return { text: `${a} × ${b}`, answer: a * b };
  }
  const range = 30 + level * 15;
  const a = 10 + rand(range);
  const b = 10 + rand(range);
  return op === '+'
    ? { text: `${a} + ${b}`, answer: a + b }
    : { text: `${Math.max(a, b)} − ${Math.min(a, b)}`, answer: Math.abs(a - b) };
}

export function mount({ stage, ui }) {
  const [root, $] = createRoot(stage, 'math',
    '<h2>MATES RÁPIDAS</h2><p class="meta"></p><div class="problem"></div><p class="clue"></p><div class="timer"><i></i></div><p class="clock"></p><p class="hint">El primero en escribir el resultado gana</p><ol class="ranking"></ol>');
  const board = createBoard($('ranking'));

  let problem = null;
  let level = 0;
  let timer = 0;
  let total = ROUND;
  let pause = 0;
  let golden = false;

  function draw(solved = false) {
    $('problem').textContent = solved ? `${problem.text} = ${problem.answer}` : `${problem.text} = ?`;
    root.classList.toggle('golden', golden);
  }

  function next() {
    problem = makeProblem(level);
    timer = total = ROUND;
    pause = 0;
    golden = false;
    $('clue').textContent = '';
    $('meta').textContent = `Nivel ${level + 1}`;
    draw();
  }

  function finish(message, iconName) {
    pause = 3.5;
    draw(true);
    ui.banner(message, iconName, 3300);
  }

  next();

  return {
    handle(actionId, event) {
      if (pause > 0) return;
      if (actionId === 'chat') {
        const numbers = normalize(event.text).match(/-?\d+/g) || [];
        if (!numbers.includes(String(problem.answer))) return;
        const won = (10 + Math.ceil(timer)) * (golden ? 3 : 1);
        board.add(event, won);
        level = Math.min(level + 1, 8);
        ui.flash();
        finish(`${event.nickname} resolvió ${problem.text} (+${won})`, 'trophy');
        return;
      }
      if (actionId === 'gift_medium') {
        timer = total = Math.min(timer + 5, ROUND + 5);
        ui.feed(`${event.nickname} suma 5 segundos`, 'timer');
      } else if (actionId === 'gift_large') {
        golden = true;
        draw();
        ui.banner(`${event.nickname}: puntos x3`, 'sparkles');
      } else {
        $('clue').textContent = `Pista: empieza por ${String(problem.answer)[0]} y tiene ${String(problem.answer).length} cifra${String(problem.answer).length === 1 ? '' : 's'}`;
        ui.feed(`${event.nickname} da una pista`, 'lightbulb');
      }
    },
    restart() {
      board.clear();
      level = 0;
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
      if (timer <= 0) finish(`Nadie acertó: ${problem.text} = ${problem.answer}`);
      $('timer').firstElementChild.style.width = `${Math.max(0, timer / total) * 100}%`;
      $('clock').textContent = pause > 0 ? '' : `${Math.max(0, Math.ceil(timer))} s`;
    },
    destroy() {},
  };
}
