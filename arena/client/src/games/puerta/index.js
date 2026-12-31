import { arenaApiRoot, arenaUser, isArenaViewer } from '../../apiRoot.js';
import { prepareVoice, speak, stopVoice } from './voice.js';
import '@fontsource/bungee/400.css';
import '@fontsource/lilita-one/400.css';
import '@fontsource/comic-neue/700.css';
import './puerta.css';

const COPY = {
  guardia: {
    title: 'GUARDIA IA',
    ribbon: '¡NO PASARÁS!',
    prompt: 'Comenta para entrar',
    who: 'TANQUE',
  },
  payaso: {
    title: 'CONVENCE AL PAYASO',
    ribbon: 'PARA ENTRAR',
    prompt: 'Escribe por qué deberías pasar',
    who: 'PAYASO',
  },
};

// Los dibujos salen de scripts/puerta-art.mjs. Van como archivos para no mandar el SVG entero a Studio en cada copia.
const ART = '/arena/puerta';
const POSES = ['idle', 'look', 'think', 'talk', 'angry', 'happy'];
const heroes = (id) => POSES.map((pose) => `<img class="p-${pose}" src="${ART}/${id}-${pose}.svg">`).join('');

const COLORS = ['#22c1f1', '#2dd4a7', '#facc15', '#f9a8d4', '#a78bfa', '#fb923c', '#fef3c7'];
const colorFor = (name) => COLORS[[...name].reduce((sum, ch) => (sum * 31 + ch.codePointAt(0)) >>> 0, 7) % COLORS.length];
const initialOf = (name) => ([...name.replace(/^[^\p{L}\p{N}]+/u, '')][0] || '?').toUpperCase();

/** Foto de perfil redonda; debajo queda la inicial por si la foto no carga. */
function face(person) {
  const node = document.createElement('span');
  node.className = 'face';
  node.style.background = colorFor(person.nickname);
  const letter = document.createElement('b');
  letter.textContent = initialOf(person.nickname);
  node.append(letter);
  if (person.avatar) {
    const img = document.createElement('img');
    img.onerror = () => img.remove();
    img.src = person.avatar;
    node.append(img);
  }
  return node;
}

const BODY = `
<svg class="body" viewBox="0 0 200 290">
  <g stroke="#150a2a" stroke-width="9" stroke-linejoin="round" stroke-linecap="round">
    <path d="M56 150H146L142 262H108L101 186L94 262H60Z" fill="#33235c"/>
    <path d="M50 278Q50 254 76 254H96V278ZM106 278V254H126Q152 254 152 278Z" fill="#fff"/>
    <path class="shirt" d="M58 14Q100 0 142 14Q180 26 186 84Q180 112 156 104L152 168H48L44 104Q20 112 14 84Q20 26 58 14Z"/>
    <path d="M44 104Q60 120 84 108M156 104Q140 120 116 108" fill="none"/>
    <circle cx="90" cy="106" r="15" fill="#fff"/><circle cx="114" cy="106" r="15" fill="#fff"/>
  </g>
</svg>`;
const CROWN = '<svg class="crown" viewBox="0 0 120 60"><path d="M10 54L4 14L34 32L60 4L86 32L116 14L110 54Z" fill="#facc15" stroke="#150a2a" stroke-width="7" stroke-linejoin="round"/></svg>';
const STAR = '<svg viewBox="0 0 40 40"><path d="M20 3L25 15L38 16L28 24L31 37L20 30L9 37L12 24L2 16L15 15Z" stroke="#150a2a" stroke-width="3" stroke-linejoin="round"/></svg>';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function mount({ stage }) {
  const viewer = isArenaViewer();
  const root = document.createElement('div');
  root.className = 'quiz puerta';
  root.innerHTML = `
    <div class="world">
      <div class="set club">
        <img src="${ART}/club.svg">
        <div class="neon"><span class="fan">@FAN_GENEROSO</span></div>
        <img src="${ART}/gate.svg"><span class="led">SEGURIDAD</span>
        <img src="${ART}/rope.svg">
      </div>
      <div class="set circo"><img src="${ART}/circo.svg"></div>
      <div class="hero guardia">${heroes('guardia')}</div>
      <div class="hero payaso">${heroes('payaso')}</div>
      <div class="visitor"><div class="walker">${BODY}<div class="head"></div>${CROWN}</div></div>
      <div class="burst">${`<i>${STAR}</i>`.repeat(10)}</div>
      <div class="dots"><i></i><i></i><i></i></div>
    </div>
    <div class="hud">
      <div class="titleblock"><h2 class="title"></h2><div class="ribbon"></div></div>
      <div class="counts"><b class="in">0</b><b class="out">0</b></div>
      <div class="modes"><b class="mode-g">Guardia</b><b class="mode-p">Payaso</b></div>
      <div class="prompt"></div>
      <div class="prices"></div>
      <div class="talks">
        <div class="bubble comment"><div class="tag"><span class="tagface"></span><span class="who"></span></div><p class="comment-text"></p></div>
        <div class="bubble reply"><div class="tag"><span class="who"></span></div><p class="answer"><span class="said"></span><span class="rest"></span></p></div>
      </div>
      <div class="stamp"><b></b></div>
      <div class="cards"></div>
      <div class="line"><b>En fila <em>0</em></b><span class="faces"></span></div>
    </div>`;
  stage.append(root);
  const $ = (cls) => root.querySelector(`.${cls}`);

  let character = 'guardia';
  let queue = [];
  let busy = false;
  const heard = {}; // solo en Studio: voces ya pedidas por fase
  let seenPhase = '';
  let turn = 0; // al reiniciar cambia, y lo que quedó a medias se descarta
  let inside = 0;
  let rejected = 0;
  let cards = 0;
  const givers = new Map();

  /** idle · look · think · talk · yes · no: decide la pose, los globos y el sello (ver puerta.css). */
  function setPhase(phase) {
    root.className = `quiz puerta ${character} is-${phase}`;
  }

  function paintCharacter() {
    const copy = COPY[character];
    $('title').textContent = copy.title;
    $('ribbon').textContent = copy.ribbon;
    $('prompt').textContent = copy.prompt;
    $('mode-g').classList.toggle('on', character === 'guardia');
    $('mode-p').classList.toggle('on', character === 'payaso');
    root.querySelector('.reply .who').textContent = copy.who;
  }

  function setVisitor(item) {
    root.querySelector('.comment .who').textContent = item ? `@${item.nickname}` : '';
    $('comment-text').textContent = item?.comment || '';
    $('comment').classList.toggle('long', (item?.comment.length || 0) > 60);
    $('tagface').replaceChildren(...(item ? [face(item)] : []));
    $('head').replaceChildren(...(item ? [face(item)] : []));
    if (!item) return;
    const color = colorFor(item.nickname);
    root.querySelector('.comment .tag').style.background = color;
    $('shirt').setAttribute('style', `fill:${color}`);
    $('walker').classList.toggle('vip', Boolean(item.giftName));
  }

  // El texto completo está siempre en el DOM (lo que falta, invisible): el globo no cambia de tamaño
  // y la copia de Studio puede pedir su audio antes de que se vea
  function setReply(text) {
    $('said').textContent = '';
    $('rest').textContent = text;
    $('reply').classList.toggle('long', text.length > 90);
  }
  /** Descubre la respuesta al ritmo de la voz (0..1). */
  function showReply(progress) {
    const letters = [...$('answer').textContent];
    const shown = Math.ceil(letters.length * progress);
    $('said').textContent = letters.slice(0, shown).join('');
    $('rest').textContent = letters.slice(shown).join('');
  }

  function drawCounts() {
    root.querySelector('.counts .in').textContent = inside;
    root.querySelector('.counts .out').textContent = rejected;
    root.querySelector('.line em').textContent = queue.length;
    $('faces').replaceChildren(...queue.slice(0, 5).map(face));
  }

  /** Tarjeta amarilla abajo a la derecha. Las entradas no tapan a los regalos. */
  function card(name, text, picture, minor) {
    const box = $('cards');
    if (box.children.length >= 2) {
      if (minor) return;
      box.firstChild.remove();
    }
    const node = document.createElement('div');
    node.dataset.k = ++cards;
    if (picture) {
      const img = document.createElement('img');
      img.src = picture;
      node.append(img);
    }
    const copy = document.createElement('p');
    const who = document.createElement('b');
    who.textContent = `@${name}`;
    copy.append(who, text);
    node.append(copy);
    box.append(node);
    setTimeout(() => node.remove(), 5000);
  }

  async function ask(item) {
    const res = await fetch(`${arenaApiRoot()}/api/puerta/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user: arenaUser() || 'simulador',
        character,
        nickname: item.nickname,
        comment: item.comment,
        giftName: item.giftName || '',
      }),
    });
    const data = await res.json().catch(() => null);
    if (data?.ok && data.reply) return { reply: String(data.reply), decision: data.decision === 'pasa' ? 'pasa' : 'espera' };
    // Sin decisión: un fallo de la IA no cuenta como rechazo
    return { reply: String(data?.error || 'Ahora no puedo contestar. Sigue en la fila.'), decision: '' };
  }

  const lineOf = (item) => `${item.nickname} dice: ${item.comment}`;
  /** Pide la voz del comentario una sola vez, aunque se adelante mientras habla el anterior. */
  const commentVoice = (item) => (item.voice ??= prepareVoice(lineOf(item), 'comment', character));

  async function answerFor(item, mine) {
    const answer = await ask(item).catch(() => ({ reply: 'Se cortó la respuesta. Prueba con el siguiente comentario.', decision: '' }));
    // El globo sigue oculto, pero Studio ya puede ir pidiendo esta misma voz
    if (mine === turn) setReply(answer.reply);
    return { ...answer, voice: prepareVoice(answer.reply, 'character', character) };
  }

  async function runQueue() {
    if (viewer || busy) return;
    const item = queue.shift();
    drawCounts();
    if (!item) {
      setPhase('idle');
      setVisitor(null);
      setReply('');
      return;
    }
    busy = true;
    const mine = ++turn;
    // El globo sale cuando la voz ya está lista. La respuesta se prepara entre tanto.
    setVisitor(item);
    setReply('');
    const pending = answerFor(item, mine);
    const voice = await commentVoice(item);
    if (mine !== turn) return;
    await speak(voice, lineOf(item), 'comment', () => mine === turn && setPhase('look'));
    if (mine !== turn) return;
    setPhase('think');
    const [answer] = await Promise.all([pending, wait(700)]);
    if (mine !== turn) return;
    const replyVoice = await answer.voice;
    if (mine !== turn) return;
    if (queue[0]) void commentVoice(queue[0]);
    await speak(replyVoice, answer.reply, 'character', () => mine === turn && setPhase('talk'), (progress) => mine === turn && showReply(progress));
    if (mine !== turn) return;
    showReply(1);
    await wait(700);
    if (mine !== turn) return;
    if (answer.decision) {
      const ok = answer.decision === 'pasa';
      if (ok) inside++;
      else rejected++;
      root.querySelector('.stamp b').textContent = ok ? 'APROBADO' : 'RECHAZADO';
      setPhase(ok ? 'yes' : 'no');
      drawCounts();
      await wait(2300);
      if (mine !== turn) return;
    }
    setPhase('idle');
    await wait(350);
    if (mine !== turn) return;
    busy = false;
    void runQueue();
  }

  function enqueue(item, first) {
    if (first) queue.unshift(item);
    else queue.push(item);
    // Con la fila llena sale el comentario más antiguo; los regalos se quedan
    while (queue.length > 8) queue.splice(Math.max(0, queue.findIndex((one) => !one.giftName)), 1);
    drawCounts();
    void runQueue();
  }

  function setCharacter(next) {
    if (viewer || busy || next === character) return;
    character = next;
    paintCharacter();
    setPhase('idle');
  }

  $('mode-g').onclick = () => setCharacter('guardia');
  $('mode-p').onclick = () => setCharacter('payaso');

  paintCharacter();
  setPhase('idle');
  drawCounts();

  return {
    handle(actionId, event) {
      if (viewer) return;
      const nickname = event.nickname || 'Alguien';
      const avatar = event.avatar || '';
      if (actionId === 'chat') {
        const comment = String(event.text || event.comment || '').trim();
        if (comment) enqueue({ nickname, avatar, comment });
        return;
      }
      if (actionId === 'join') return card(nickname, 'Llega a la puerta', '', true);
      if (actionId === 'follow') return card(nickname, 'Te sigue y saluda al personaje', '');
      if (actionId === 'likes') return card(nickname, 'Anima la fila', '', true);
      if (actionId.startsWith('gift_')) {
        const giftName = event.giftName || 'un regalo';
        card(nickname, `${giftName}. ¡Pasa al frente de la fila!`, event.giftPicture || '/arena/gifts/rosa.png');
        // El neón es para quien más ha regalado en la partida
        givers.set(nickname, (givers.get(nickname) || 0) + (event.diamonds || 1));
        $('fan').textContent = `@${[...givers].sort((a, b) => b[1] - a[1])[0][0]}`;
        enqueue({ nickname, avatar, comment: `mandó ${giftName}`, giftName }, true);
      }
    },
    /** Regalos elegidos en el panel para este juego. */
    setGifts(pictures) {
      if (viewer) return;
      $('prices').replaceChildren(...pictures.map((src) => {
        const img = document.createElement('img');
        img.src = src;
        return img;
      }));
      if (!pictures.length) return;
      const label = document.createElement('b');
      label.textContent = 'Regala y pasa primero';
      $('prices').append(label);
    },
    update() {},
    // Studio copia lo que se ve, pero la voz suena aquí: se prepara al llegar el texto y arranca con su globo
    updateBroadcast() {
      if (!viewer) return;
      const who = root.classList.contains('payaso') ? 'payaso' : 'guardia';
      const comment = $('comment-text').textContent;
      const lines = {
        look: comment && ['comment', `${root.querySelector('.comment .who').textContent.slice(1)} dice: ${comment}`],
        talk: $('answer').textContent && ['character', $('answer').textContent],
      };
      for (const [phase, line] of Object.entries(lines)) {
        if (!line) heard[phase] = null;
        else if (heard[phase]?.text !== line[1]) heard[phase] = { text: line[1], voice: prepareVoice(line[1], line[0], who) };
      }
      const phase = root.className.match(/is-(\w+)/)?.[1] || '';
      if (phase === seenPhase) return;
      seenPhase = phase;
      if (phase === 'idle') return stopVoice();
      const now = heard[phase];
      if (now) void now.voice.then((voice) => seenPhase === phase && speak(voice, now.text, lines[phase][0]));
    },
    resize() {},
    key(code) {
      if (code === 'KeyG') setCharacter('guardia');
      if (code === 'KeyP') setCharacter('payaso');
    },
    restart() {
      turn++;
      queue = [];
      busy = false;
      inside = 0;
      rejected = 0;
      givers.clear();
      $('fan').textContent = '@FAN_GENEROSO';
      $('cards').replaceChildren();
      setPhase('idle');
      setVisitor(null);
      setReply('');
      drawCounts();
      stopVoice();
    },
    destroy() {
      turn++;
      stopVoice();
      root.remove();
    },
  };
}
