import { spoken } from '../bloques/narrator.js';
import { shuffle } from '../lib.js';
import { DUEL, FURY, IDLE, LOBBY, out, REVIVE, ROCKET, RULES, SQUAD, START, winner } from './phrases.js';
import { nameOf } from './teams.js';

const GAP = 9; // segundos de calma antes de una frase de relleno
const PACE = 3; // segundos mínimos entre avisos, salvo los importantes

export function createNarrator(say) {
  const bags = new Map();
  let quiet = 0;
  let fighting = false;
  let rules = []; // se explican antes de cada batalla
  const draw = (list) => {
    if (!bags.get(list)?.length) bags.set(list, shuffle(list));
    return bags.get(list).pop();
  };
  const tell = (text, recorded = text, urgent = false) => {
    if (!urgent && quiet < PACE) return;
    quiet = 0;
    say(text, recorded);
  };
  return {
    on(type, data) {
      if (type === 'lobby') { fighting = false; rules = [...RULES]; tell(draw(LOBBY), undefined, true); }
      if (type === 'start') { fighting = true; rules = []; tell(draw(START), undefined, true); }
      if (type === 'rocket') tell(`¡${spoken(data.name)} lanza un cohete por ${nameOf(data.code)}!`, ROCKET, true);
      if (type === 'squad') tell(`¡${spoken(data.name)} manda refuerzos a ${nameOf(data.code)}!`, SQUAD);
      if (type === 'revive') tell(`¡${spoken(data.name)} revive a ${nameOf(data.code)}!`, REVIVE, true);
      if (type === 'out' && data.rest > 2) tell(out(data.code));
      if (type === 'duel') tell(`¡Duelo final! ${nameOf(data.codes[0])} contra ${nameOf(data.codes[1])}.`, DUEL, true);
      if (type === 'fury') tell(FURY, undefined, true);
      if (type === 'winner') { fighting = false; tell(winner(data.code), undefined, true); }
    },
    update(dt) {
      quiet += dt;
      if (rules.length && quiet > 6) tell(rules.shift());
      if (fighting && quiet > GAP) tell(draw(IDLE));
    },
  };
}
