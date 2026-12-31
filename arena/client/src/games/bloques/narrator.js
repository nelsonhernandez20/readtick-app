// Narrador con frases fijas: cuenta la carrera y anima al chat. Sin IA.
import { shuffle } from '../lib.js';
import { enter, EVENTS, FRENZY, LAST, LOBBY, next, POWER, SOLO, START, TEAMS, WINNER } from './phrases.js';

const GAP = 7; // segundos de calma antes de una frase de relleno

/** Los apodos llegan con símbolos y emojis que la voz deletrea: aquí queda solo lo que se puede leer. */
export const spoken = (name) => name.normalize('NFKC').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim() || 'alguien';

export function createNarrator(say) {
  const bags = new Map();
  let quiet = 0;
  let team = false;
  let racing = false;
  let ending = false;
  let waiting = [];
  /** Saca una frase sin repetir hasta que salgan todas. */
  const draw = (list) => {
    if (!bags.get(list)?.length) bags.set(list, shuffle(list));
    return bags.get(list).pop();
  };
  const tell = (text, recorded = text) => { quiet = 0; say(text, recorded); };

  return {
    on(type, data) {
      if (type === 'lobby') {
        racing = ending = false;
        team = data.team;
        waiting = [draw(LOBBY)];
        tell(next(data.track, team));
      }
      if (type === 'start') { racing = true; tell(draw(START)); }
      if (type === 'zone') tell(enter(data.zone));
      if (type === 'event') tell(EVENTS[data.id]);
      if (type === 'last') { ending = true; tell(draw(LAST)); }
      if (type === 'frenzy') tell(FRENZY);
      if (type === 'gift' && !data.saved && POWER[data.power.id]) {
        const [named, plain] = POWER[data.power.id];
        tell(named(spoken(data.r.name)), plain);
      }
      if (type === 'finish') {
        racing = false;
        waiting = [];
        const [first] = data.results;
        const side = !data.team ? 'free' : data.team[0] > data.team[1] ? 'red' : 'blue';
        const team = { free: '', red: ' Gana el equipo rojo.', blue: ' Gana el equipo azul.' }[side];
        tell(`¡Tenemos ganador! ${spoken(first.name)}.${team} Un aplauso para los tres primeros.`, WINNER[side]);
      }
    },
    update(dt) {
      quiet += dt;
      if (quiet < GAP) return;
      if (waiting.length) tell(waiting.pop());
      else if (racing && !ending) tell(draw(team && Math.random() < .4 ? TEAMS : SOLO));
    },
  };
}
