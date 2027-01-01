// Dibujo de Batalla de países en un canvas. Igual en el panel y en Studio: recibe la escena ya calculada.
// Medidas en centésimas del ancho del cuadro, como en battle.js.
import { BIG, FLOOR, FURY, PLATFORMS, SMALL } from './battle.js';
import { CODES, nameOf, shortName } from './teams.js';

const INK = '#17131f';
const LIME = '#b9ff66';
const GOLD = '#ffd83d';
const TAU = Math.PI * 2;
const images = new Map();
function image(src) {
  if (!images.has(src)) {
    const img = new Image();
    img.src = src;
    images.set(src, img);
  }
  const img = images.get(src);
  return img.complete && img.naturalWidth ? img : null;
}
/** Lo que hace cada acción: se explica antes de cada batalla y se recuerda durante la pelea. */
const RULES = {
  chat: ['COMENTA', 'tu país o su número', '#fff', '💬'],
  gift_small: ['CURA', 'da vida a tu país y lo revive', '#7dffa0'],
  gift_medium: ['REFUERZO', 'otro luchador para tu país', '#8ad7ff'],
  gift_large: ['COHETE', 'golpea a los rivales', '#ffb04d'],
  likes: ['10 LIKES', '+1 de vida para tu país', '#ff9ec4', '❤️'],
  follow: ['SEGUIR', 'escudo para tu país', '#9be8ff', '🛡️'],
};
const flagOf = (code) => image(`/arena/paises/${code}.svg`);

export function createView(stage) {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  stage.append(canvas);
  const g = canvas.getContext('2d');
  const back = document.createElement('canvas');
  let u = 1; // píxeles por unidad
  let tall = 177.8;
  let time = 0;
  let shake = 0;
  let effects = [];
  let lastFx = 0;
  const seen = new Map(); // luchador -> lo que necesita su animación

  const circle = (x, y, r, c = g) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
  const box = (x, y, w, h, r, fill, c = g) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };
  function text(value, x, y, size, color = '#fff', { align = 'center', edge = size * .26, max } = {}) {
    g.font = `${size}px "Lilita One", system-ui, sans-serif`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    if (edge) {
      g.lineWidth = edge;
      g.strokeStyle = INK;
      g.strokeText(value, x, y, max);
    }
    g.fillStyle = color;
    g.fillText(value, x, y, max);
  }
  const cut = (value, size) => (value.length > size ? `${value.slice(0, size - 1)}…` : value);

  function flagBall(code, x, y, r, edge = .9) {
    g.save();
    circle(x, y, r);
    g.fillStyle = '#8b8799';
    g.fill();
    g.clip();
    const flag = flagOf(code);
    if (flag) g.drawImage(flag, x - r, y - r, r * 2, r * 2);
    // Volumen: brillo arriba y sombra abajo
    const shine = g.createRadialGradient(x - r * .35, y - r * .45, r * .1, x, y, r * 1.05);
    shine.addColorStop(0, 'rgba(255,255,255,.5)');
    shine.addColorStop(.45, 'rgba(255,255,255,0)');
    shine.addColorStop(1, 'rgba(10,5,30,.5)');
    g.fillStyle = shine;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.restore();
    circle(x, y, r);
    g.lineWidth = edge;
    g.strokeStyle = INK;
    g.stroke();
  }

  /** Estadio de noche: solo cambia al cambiar el tamaño, así que se guarda pintado. */
  function paintBack() {
    back.width = canvas.width;
    back.height = canvas.height;
    const c = back.getContext('2d');
    c.scale(u, u);
    const sky = c.createLinearGradient(0, 0, 0, FLOOR);
    sky.addColorStop(0, '#171040');
    sky.addColorStop(.55, '#4b2a8c');
    sky.addColorStop(1, '#d9588f');
    c.fillStyle = sky;
    c.fillRect(0, 0, 100, tall);
    for (let i = 0; i < 50; i++) {
      c.fillStyle = `rgba(255,255,255,${.2 + (i % 5) * .12})`;
      circle((Math.sin(i * 127.1) * 43758.5 % 1 + 1) % 1 * 100, (Math.sin(i * 311.7) * 24634.6 % 1 + 1) % 1 * 66, .18 + (i % 3) * .1, c);
      c.fill();
    }
    // Focos
    for (const [x, dir] of [[10, 1], [90, -1]]) {
      const beam = c.createLinearGradient(x, 40, x + dir * 42, FLOOR);
      beam.addColorStop(0, 'rgba(255,248,210,.3)');
      beam.addColorStop(1, 'rgba(255,248,210,0)');
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(x - 3, 40);
      c.lineTo(x + 3, 40);
      c.lineTo(x + dir * 62, FLOOR);
      c.lineTo(x + dir * 14, FLOOR);
      c.fill();
      box(x - .8, 42, 1.6, FLOOR - 62, .3, '#241a52', c);
      box(x - 6, 36, 12, 7, 1, '#241a52', c);
      for (let i = 0; i < 6; i++) { circle(x - 4 + (i % 3) * 4, 38 + Math.floor(i / 3) * 3, 1.15, c); c.fillStyle = '#fff6c9'; c.fill(); }
    }
    // Gradas con público
    for (let row = 0; row < 5; row++) {
      const y = FLOOR - 31 + row * 5.4;
      c.fillStyle = ['#33246e', '#3b2a7c', '#45318c', '#50399b', '#5b41aa'][row];
      c.fillRect(0, y, 100, 7);
      for (let i = 0; i < 34; i++) {
        c.fillStyle = ['#ffb3c7', '#8ad7ff', '#ffe08a', '#b8f5a3', '#d9c2ff'][(i * 7 + row * 3) % 5];
        c.globalAlpha = .55;
        circle(i * 3 + (row % 2) * 1.5, y + ((i * 5 + row) % 3) * .35, 1.05, c);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    box(0, FLOOR - 5.5, 100, 6, 0, '#241a52', c);
    for (let i = 0; i < 10; i++) box(i * 10 + .4, FLOOR - 4.8, 9.2, 4, .4, i % 2 ? '#2f6fed' : '#e2407a', c);
    // Césped y plataformas
    box(0, FLOOR, 100, tall, 0, '#1c1436', c);
    box(0, FLOOR, 100, 3.4, 0, '#57b947', c);
    box(0, FLOOR, 100, 1.1, 0, '#8be36c', c);
    for (const [from, to, y] of PLATFORMS) {
      box(from, y + .9, to - from, 3.6, 1.6, '#150e33', c);
      box(from, y, to - from, 3.4, 1.5, '#6a4fc9', c);
      box(from, y, to - from, 1.3, .6, LIME, c);
    }
  }

  function addEffect(f) {
    if (f.kind === 'boom') {
      shake = Math.max(shake, f.size / 9);
      const bits = Array.from({ length: f.size > 10 ? 26 : 16 }, (_, i) => {
        const angle = i * 2.4;
        const speed = f.size * (1 + (i % 5) * .5);
        return [Math.cos(angle) * speed, Math.sin(angle) * speed - 8, ['#ff8a1f', GOLD, '#fff', '#ff5b6e'][i % 4], .6 + (i % 3) * .4];
      });
      effects.push({ ...f, bits, age: 0, life: .7 });
    } else effects.push({ ...f, age: 0, life: f.kind === 'shot' ? .14 : .8, lean: (f.id % 7) - 3 });
    if (effects.length > 90) effects = effects.slice(-90);
  }

  function drawEffect(e) {
    const k = e.age / e.life;
    g.globalAlpha = Math.max(0, 1 - k * k);
    if (e.kind === 'shot') {
      g.strokeStyle = '#fff3a8';
      g.lineWidth = .8 * (1 - k);
      g.beginPath();
      g.moveTo(e.x + (e.x2 - e.x) * k * .8, e.y + (e.y2 - e.y) * k * .8);
      g.lineTo(e.x2, e.y2);
      g.stroke();
      circle(e.x, e.y, 2.1 * (1 - k));
      g.fillStyle = GOLD;
      g.fill();
    } else if (e.kind === 'hit') text(`-${e.value}`, e.x + e.lean * k, e.y - 8 - k * 7, e.value >= 30 ? 4.6 : 2.9, '#ff6b6b');
    else if (e.kind === 'heal') text(`+${e.value}`, e.x + e.lean * k * .5, e.y - 9 - k * 9, 4, '#7dffa0');
    else {
      circle(e.x, e.y, e.size * (.3 + k * .8));
      g.lineWidth = 1.6 * (1 - k);
      g.strokeStyle = '#fff';
      g.stroke();
      if (k < .5) {
        circle(e.x, e.y, e.size * (.35 + k * .5));
        g.fillStyle = k < .15 ? '#fff' : 'rgba(255,150,40,.75)';
        g.fill();
      }
      for (const [vx, vy, color, size] of e.bits) {
        circle(e.x + vx * e.age * 1.4, e.y + vy * e.age * 1.4 + 30 * e.age * e.age, size * (1 - k));
        g.fillStyle = color;
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  function drawFighter(f, phase, dt) {
    const memo = seen.get(f.id) || { hp: f.hp, hurt: 0 };
    if (f.hp < memo.hp) memo.hurt = .18;
    memo.hp = f.hp;
    memo.hurt = Math.max(0, memo.hurt - dt);
    memo.at = time;
    seen.set(f.id, memo);
    const r = f.small ? SMALL : BIG;
    const { x, y } = f;
    const left = Math.cos(f.aim) < 0;
    flagBall(f.code, x, y, r);
    if (memo.hurt) {
      circle(x, y, r);
      g.fillStyle = `rgba(255,70,70,${memo.hurt * 3})`;
      g.fill();
    }
    // Cara: mira hacia donde apunta
    const lookX = Math.cos(f.aim) * r * .2;
    const lookY = Math.sin(f.aim) * r * .12;
    const blink = (time * .7 + f.id * .37) % 3 < .1;
    for (const side of [-1, 1]) {
      const ex = x + side * r * .32 + lookX;
      const ey = y - r * .18 + lookY;
      g.beginPath();
      g.ellipse(ex, ey, r * .25, blink ? r * .04 : r * .3, 0, 0, TAU);
      g.fillStyle = '#fff';
      g.fill();
      g.lineWidth = .35;
      g.strokeStyle = INK;
      g.stroke();
      if (!blink) {
        circle(ex + lookX * .45, ey + lookY * .6, r * .12);
        g.fillStyle = INK;
        g.fill();
      }
      // Cejas: enfadadas en la pelea, contentas el resto
      g.beginPath();
      const tilt = phase === 'fight' ? r * .15 : -r * .08;
      g.moveTo(ex - side * r * .26, ey - r * .34 + tilt);
      g.lineTo(ex + side * r * .28, ey - r * .42 - tilt);
      g.lineWidth = .9;
      g.lineCap = 'round';
      g.stroke();
    }
    g.beginPath();
    if (phase === 'fight') g.arc(x + lookX, y + r * .58 + lookY, r * .2, Math.PI * 1.1, Math.PI * 1.9);
    else g.arc(x + lookX, y + r * .25 + lookY, r * .28, .15 * Math.PI, .85 * Math.PI);
    g.lineWidth = .7;
    g.stroke();
    // Lanzador
    if (phase !== 'over') {
      g.save();
      g.translate(x + Math.cos(f.aim) * r * .55, y + r * .3 + Math.sin(f.aim) * r * .5);
      g.rotate(f.aim);
      if (left) g.scale(1, -1);
      box(-1.6, -1.3, r * 1.35, 2.6, .9, INK);
      box(-1.1, -.8, r * 1.1, 1.6, .5, '#ff8a1f');
      box(r * .85, -1.7, 1.6, 3.4, .6, INK);
      box(-.6, .6, 1.5, 2.2, .5, INK);
      g.restore();
    }
    if (f.shield) {
      circle(x, y, r + 1.9);
      g.fillStyle = 'rgba(110,220,255,.22)';
      g.fill();
      g.lineWidth = .6;
      g.strokeStyle = '#9be8ff';
      g.stroke();
    }
    text(String(f.hp), x, y - r - 2.3, f.small ? 2.7 : 3.3, f.hp <= 25 ? '#ff8a8a' : '#fff');
  }

  function drawRocket(rocket) {
    g.save();
    g.translate(rocket.x, rocket.y);
    g.rotate(rocket.angle * Math.PI / 180);
    const flame = 3 + Math.sin(time * 60) * 1.2;
    g.beginPath();
    g.moveTo(-3, -1.3);
    g.lineTo(-3 - flame * 1.6, 0);
    g.lineTo(-3, 1.3);
    g.fillStyle = GOLD;
    g.fill();
    g.lineWidth = .7;
    g.strokeStyle = INK;
    g.beginPath();
    g.moveTo(-3, -1.8);
    g.lineTo(3, -1.8);
    g.quadraticCurveTo(6.4, -.6, 6.6, 0);
    g.quadraticCurveTo(6.4, .6, 3, 1.8);
    g.lineTo(-3, 1.8);
    g.closePath();
    g.fillStyle = '#ff4f6d';
    g.fill();
    g.stroke();
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(-3, side * 1.8);
      g.lineTo(-5, side * 3.6);
      g.lineTo(-.6, side * 1.8);
      g.fillStyle = '#fff';
      g.fill();
      g.stroke();
    }
    g.restore();
    flagBall(rocket.code, rocket.x, rocket.y, 1.7, .5);
  }

  function drawHead(scene) {
    const { phase, left } = scene;
    const clock = Math.max(0, Math.ceil(left));
    if (phase === 'over') return;
    if (phase === 'lobby') {
      drawRules(scene.gifts);
      text('BATALLA DE PAÍSES', 50, 17, 7, GOLD);
      if (clock <= 3) text(String(clock || 1), 50, 66, 26 - (1 - (left % 1)) * 6, LIME, { edge: 4 });
      else text(`Empieza en ${clock}`, 50, 23.4, 3.6, LIME);
      return;
    }
    const fury = left <= FURY;
    const time = `${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')}`;
    const half = fury ? 27 : 12;
    box(50 - half, 18.5, half * 2, 8, 4, fury ? '#e2243b' : 'rgba(14,10,30,.82)');
    text(fury ? `${time} · ¡DAÑO DOBLE!` : time, 50, 22.8, 5.4, '#fff', { edge: 0 });
  }

  function drawToasts(toasts, top) {
    toasts.forEach((t, i) => {
      const y = top + i * 6.8;
      const pick = !t.text; // sin acción: alguien acaba de elegir país
      const size = pick ? 3.9 : 3.5;
      const line = pick ? `${cut(t.name, 13)} eligió` : `${cut(t.name, 13)} → ${shortName(t.code)}`;
      const end = pick ? nameOf(t.code) : t.text;
      g.font = `${size}px "Lilita One", system-ui, sans-serif`;
      const first = g.measureText(line).width;
      const width = Math.min(96, first + g.measureText(end).width + 12);
      const x = 50 - width / 2;
      box(x, y, width, 6.2, 3.1, pick ? LIME : 'rgba(14,10,30,.85)');
      flagBall(t.code, x + 3.6, y + 3.1, 2.5, .4);
      text(line, x + 7.4, y + 3.3, size, pick ? INK : '#fff', { align: 'left', edge: 0 });
      text(end, x + 8.6 + first, y + 3.3, size, pick ? '#4a22b8' : GOLD, { align: 'left', edge: 0, max: width - first - 10 });
    });
  }

  const picture = (gift, x, y, size) => {
    const src = gift[1].startsWith('/arena/') && image(gift[1]);
    if (src) g.drawImage(src, x, y, size, size);
    else if (RULES[gift[0]]?.[3]) text(RULES[gift[0]][3], x + size / 2, y + size / 2, size * .72, '#fff', { edge: 0 });
  };

  /** Reglas completas, sobre el campo, mientras se espera la batalla. */
  function drawRules(gifts) {
    const step = 10.8;
    const top = 27;
    box(5, top, 90, 17 + gifts.length * step, 4, 'rgba(14,9,36,.93)');
    text('CÓMO SE JUEGA', 50, top + 5.4, 5, '#fff', { edge: 0 });
    gifts.forEach((gift, i) => {
      const [title, detail, color] = RULES[gift[0]];
      const y = top + 10 + i * step;
      box(8, y, 84, step - 1.2, 2.4, 'rgba(255,255,255,.08)');
      picture(gift, 10, y + .6, 8.4);
      text(gift[2] ? `${title} · ${gift[2]}` : title, 22, y + 3.1, 4.2, color, { align: 'left', edge: 0 });
      text(detail, 22, y + 7.1, 3.6, '#fff', { align: 'left', edge: 0, max: 68 });
    });
    text('Gana el último país en pie', 50, top + 13.4 + gifts.length * step, 4, GOLD, { edge: 0 });
  }

  /** Recordatorio durante la pelea: una regla distinta cada pocos segundos y los regalos siempre a la vista. */
  function drawGifts(all) {
    const tips = all.filter(([id]) => !id.startsWith('gift_'));
    if (tips.length) {
      const [title, detail, color, emoji] = RULES[tips[Math.floor(time / 4) % tips.length][0]];
      text(`${emoji} ${title}: ${detail}`, 50, FLOOR + 6.6, 3.7, color, { edge: 0, max: 94 });
    }
    const gifts = all.filter(([id]) => id.startsWith('gift_'));
    const width = 97 / (gifts.length || 1);
    const short = { gift_small: '+vida a tu país', gift_medium: 'otro luchador', gift_large: 'golpea rivales' };
    gifts.forEach((gift, i) => {
      const x = 1.5 + i * width;
      const y = FLOOR + 9.8;
      box(x + .5, y, width - 1, 9.6, 2.2, 'rgba(255,255,255,.1)');
      picture(gift, x + 1.2, y + 1, 7.6);
      const middle = x + 9.2 + (width - 10.4) / 2;
      text(RULES[gift[0]][0], middle, y + 3.5, 3.9, RULES[gift[0]][2], { edge: 0, max: width - 11 });
      text(short[gift[0]], middle, y + 7, 2.7, '#fff', { edge: 0, max: width - 11 });
    });
  }

  function drawBoard(scene) {
    const total = new Map();
    for (const f of scene.fighters) total.set(f.code, (total.get(f.code) || 0) + f.hp);
    const picked = new Set(scene.toasts.filter((t) => !t.text).map((t) => t.code));
    const columns = 6;
    const [w, h] = [16.2, 9];
    CODES.forEach((code, i) => {
      const row = Math.floor(i / columns);
      const inRow = Math.min(columns, CODES.length - row * columns);
      const x = 50 - inRow * w / 2 + (i % columns) * w + .3;
      const y = FLOOR + 20.8 + row * h;
      const hp = total.get(code) || 0;
      const wins = scene.wins[i];
      g.globalAlpha = hp ? 1 : .35;
      if (picked.has(code)) {
        g.globalAlpha = 1;
        box(x - .5, y - .5, w + .4, h + .4, 1.9, LIME); // brilla la casilla del país recién elegido
      }
      box(x, y, w - .6, h - .6, 1.5, picked.has(code) ? '#5a3fc0' : '#2c2158');
      box(x, y, 5, 4.4, [1.5, 0, 1.5, 0], LIME);
      text(String(i + 1), x + 2.5, y + 2.4, 3.5, INK, { edge: 0 });
      flagBall(code, x + 8.2, y + 2.7, 2.2, .4);
      if (wins) text(`★${wins}`, x + w - 1.2, y + 2.4, 2.5, GOLD, { align: 'right', edge: 0 });
      text(shortName(code), x + (w - .6) / 2, y + 6.2, 2.5, '#fff', { edge: 0, max: w - 1.6 });
      box(x + 1, y + 7.4, w - 2.6, .7, .35, 'rgba(0,0,0,.5)');
      if (hp) box(x + 1, y + 7.4, Math.max(.7, (w - 2.6) * Math.min(1, hp / 100)), .7, .35, hp < 35 ? '#ff5b6e' : '#5dff8b');
      g.globalAlpha = 1;
    });
  }

  function drawResult({ code, wins, fans }) {
    g.fillStyle = 'rgba(10,6,28,.72)';
    g.fillRect(0, 0, 100, FLOOR + 3);
    for (let i = 0; i < 46; i++) {
      g.save();
      g.translate((i * 23.7 + Math.sin(time * 1.6 + i) * 4) % 100, (time * (14 + i % 9) + i * 31) % (FLOOR + 6));
      g.rotate(time * 3 + i);
      g.fillStyle = [LIME, GOLD, '#ff5b9a', '#5cc8ff', '#fff'][i % 5];
      g.fillRect(-.9, -.5, 1.8, 1);
      g.restore();
    }
    const y = 66 + Math.sin(time * 4) * 1.2;
    text('GANA', 50, 29, 7, '#fff');
    text(nameOf(code).toUpperCase(), 50, 38, 9, GOLD, { max: 92 });
    flagBall(code, 50, y, 15, 1.6);
    g.beginPath();
    g.moveTo(39, y - 11);
    for (const [x, up] of [[37, 23], [44, 17.5], [50, 25], [56, 17.5], [63, 23], [61, 11]]) g.lineTo(x, y - up);
    g.quadraticCurveTo(50, y - 15, 39, y - 11);
    g.fillStyle = GOLD;
    g.fill();
    g.lineWidth = 1.2;
    g.strokeStyle = INK;
    g.stroke();
    text(wins === 1 ? '1 victoria' : `${wins} victorias`, 50, 86, 4.4, '#fff');
    if (!fans.length) return;
    text('QUIENES MÁS AYUDARON', 50, 92.5, 3.4, LIME);
    fans.forEach(([name, points], i) => {
      box(20, 95 + i * 7.6, 60, 6.6, 2, 'rgba(255,255,255,.14)');
      text(`${i + 1}. ${cut(name, 16)}`, 23, 98.5 + i * 7.6, 3.8, '#fff', { align: 'left', edge: 0 });
      text(String(points), 77, 98.5 + i * 7.6, 3.8, GOLD, { align: 'right', edge: 0 });
    });
  }

  return {
    resize(w, h) {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      u = canvas.width / 100;
      tall = canvas.height / u;
      paintBack();
    },
    draw(scene, dt) {
      if (!canvas.width) return;
      time += dt;
      // Al recargar el panel los números vuelven a empezar
      if (scene.fx.length && scene.fx[scene.fx.length - 1].id < lastFx - 500) lastFx = 0;
      for (const f of scene.fx) if (f.id > lastFx) { lastFx = f.id; addEffect(f); }
      for (const e of effects) e.age += dt;
      effects = effects.filter((e) => e.age < e.life);
      shake = Math.max(0, shake - dt * 3.5);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(back, 0, 0);
      g.setTransform(u, 0, 0, u, Math.sin(time * 90) * shake * u * .8, Math.cos(time * 70) * shake * u * .8);
      for (const f of scene.fighters) drawFighter(f, scene.phase, dt);
      for (const rocket of scene.rockets) drawRocket(rocket);
      for (const e of effects) drawEffect(e);
      g.setTransform(u, 0, 0, u, 0, 0);
      if (scene.phase === 'over' && scene.result) drawResult(scene.result);
      drawHead(scene);
      if (scene.phase !== 'over') (scene.phase === 'lobby' ? drawToasts(scene.toasts.slice(0, 2), 109.4) : drawToasts(scene.toasts, 29.5));
      box(0, FLOOR + 3, 100, tall, 0, '#1c1436');
      drawGifts(scene.gifts);
      drawBoard(scene);
      if (seen.size > 80) for (const [id, memo] of seen) if (time - memo.at > 2) seen.delete(id);
    },
    destroy: () => canvas.remove(),
    canvas,
  };
}
