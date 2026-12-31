// Realizador: elige el plano y lo cambia cada pocos segundos, como en una retransmisión.
import { LENGTH } from './tracks.js';

const SHOTS = ['chase', 'front', 'high', 'pack', 'chase', 'side'];

export function createCamera() {
  let shot = 'chase';
  let left = 0;
  let next = 0;
  let id = '';
  let s = 0;
  let x = 0;
  let phase = '';
  let cam = [0, 5, -10, 0, 1, 0];

  const mix = (goal, dt, cut, speed = 5) => {
    const k = cut ? 1 : 1 - Math.exp(-speed * dt);
    cam = cam.map((value, i) => value + (goal[i] - value) * k);
    return cam;
  };

  return {
    /** Enseña de cerca a alguien, por ejemplo a quien acaba de regalar. */
    focus(runner) {
      shot = 'close';
      id = runner.id;
      left = 2.6;
    },
    update(race, dt) {
      const { phase: now, order, time, runners, clock } = race.state;
      const { at } = race.path;
      let cut = now !== phase;
      phase = now;
      const spot = (ds, dx, up) => { const p = at(ds, dx); return [p.x, p.y + up, p.z]; };
      if (now === 'lobby') {
        const sway = Math.sin(time * .35) * 2.4;
        left = 0;
        return mix([...spot(5.6, sway, 2.3), ...spot(-3, sway * .3, 2.15)], dt, cut, 3);
      }
      if (now === 'podium') {
        const near = clock > 7 ? 0 : 1; // primero el podio de cerca y luego la tabla
        return mix([...spot(LENGTH + 7.6 - near * 2, Math.sin(time * .5) * 1.4, 2.7 + near * .7), ...spot(LENGTH + 17, 0, 2.1 + near * 1.8)], dt, cut, 2);
      }
      const running = order.filter((r) => !r.place);
      const finishing = order[0].place > 0;
      if (cut) { shot = 'high'; left = 4; id = running[0]?.id || order[0].id; }
      if ((left -= dt) <= 0) {
        cut = true;
        shot = finishing ? 'finish' : SHOTS[next++ % SHOTS.length];
        left = shot === 'close' ? 2.6 : 5 + Math.random() * 2;
        const index = shot === 'pack' || shot === 'high' ? running.length >> 1 : shot === 'side' ? Math.min(4, running.length - 1) : shot === 'chase' ? Math.floor(Math.random() * Math.min(8, running.length)) : 0;
        id = (running[Math.max(0, index)] || order[0]).id;
      }
      if (finishing && shot !== 'close' && shot !== 'finish') { shot = 'finish'; cut = true; }
      const r = runners.get(id) || order[0];
      if (cut || Math.abs(r.s - s) > 18) { s = r.s; x = r.x; cut = true; }
      s += (r.s - s) * (1 - Math.exp(-(shot === 'close' ? 30 : 7) * dt));
      x += (r.x - x) * (1 - Math.exp(-3 * dt));
      const high = Math.max(0, r.y + r.beam);
      const goal = {
        chase: () => [...spot(s - 6.2, x * .5, 3.5 + high * .5), ...spot(s + 5, x * .4, .5 + high * .7)],
        front: () => [...spot(s + 6.4, x + 1.5, 2.3 + high * .5), ...spot(s - 1.5, x * .7, .8 + high * .7)],
        high: () => [...spot(s - 10, 0, 14), ...spot(s + 4.5, 0, 0)],
        pack: () => [...spot(s + 10, 2.4, 4.6), ...spot(s, 0, .4)],
        side: () => [...spot(s + 2.5, -8.2, 3), ...spot(s + .6, 0, .7)],
        close: () => [...spot(s + (r.ride ? 6.4 : 4.4) * r.scale, x + 1.4, Math.min(4.7, 2.1 * r.scale + high)), ...spot(s, x, 1.05 * r.scale + high)],
        finish: () => [...spot(LENGTH + 11.5, 3.6, 3.6), ...spot(LENGTH - 4, 0, 1.5)],
      }[shot]();
      return mix(goal, dt, cut || shot === 'close', 9);
    },
  };
}
