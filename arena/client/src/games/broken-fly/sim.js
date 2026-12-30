import * as THREE from 'three';
import { BOX, CYL, buildPrefabs, disposePrefabs } from './debris.js';
import { worldAt, difficulty } from './worlds.js';

// Simulación pura (sin DOM ni render) para poder probarla también en Node.
const { Vector3, Quaternion } = THREE;
const UP = new Vector3(0, 1, 0);
export const R = 1; // distancia del centro del personaje a la superficie
export const TUNE = {
  run: 27, accel: 75, maxSpeed: 62, gravity: 30, jump: 24, jumpUp: 10, airJump: 25,
  zipSpeed: 68, zipRange: 58, zipMax: 3, nova: 78, column: 46, portalR: 19, lives: 3,
};
const T = TUNE;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const rnd = (a, b) => a + Math.random() * (b - a);
const proj = (v, n, out) => out.copy(v).addScaledVector(n, -v.dot(n));

// ---------- Distancia a los colisionadores ----------
const E = { count: 0, min: 0, d: new Float32Array(64), n: Array.from({ length: 64 }, () => new Vector3()) };
const _l = new Vector3(), _c = new Vector3();

function rect(a, b, ha, hb, out) { // sección 2D; out.x/out.y = normal
  const qa = Math.abs(a) - ha, qb = Math.abs(b) - hb;
  const sa = a < 0 ? -1 : 1, sb = b < 0 ? -1 : 1;
  if (qa > 0 && qb > 0) { const l = Math.hypot(qa, qb); out.set(sa * qa / l, sb * qb / l, 0); return l; }
  if (qa > qb) { out.set(sa, 0, 0); return qa; }
  out.set(0, sb, 0); return qb;
}

export function evalDebris(D, p) {
  const cols = D.prefab.cols;
  _l.copy(p).sub(D.pos).applyQuaternion(D.iq).divideScalar(D.scale);
  E.count = cols.length; E.min = 0;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i], n = E.n[i];
    _c.copy(_l).sub(c.c);
    if (c.iq) _c.applyQuaternion(c.iq);
    let d;
    if (c.t === BOX) {
      const qx = Math.abs(_c.x) - c.a, qy = Math.abs(_c.y) - c.b, qz = Math.abs(_c.z) - c.e;
      const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
      d = Math.hypot(mx, my, mz);
      if (d > 1e-9) n.set(mx * Math.sign(_c.x), my * Math.sign(_c.y), mz * Math.sign(_c.z)).divideScalar(d);
      else {
        d = Math.max(qx, qy, qz);
        if (d === qx) n.set(_c.x < 0 ? -1 : 1, 0, 0);
        else if (d === qy) n.set(0, _c.y < 0 ? -1 : 1, 0);
        else n.set(0, 0, _c.z < 0 ? -1 : 1);
      }
    } else {
      const rho = Math.hypot(_c.x, _c.z) || 1e-6, ux = _c.x / rho, uz = _c.z / rho;
      d = c.t === CYL ? rect(rho, _c.y, c.a, c.b, n) : rect(rho - c.e, _c.y, c.a, c.b, n);
      n.set(ux * n.x, n.y, uz * n.x);
    }
    if (c.q) n.applyQuaternion(c.q);
    n.applyQuaternion(D.quat);
    E.d[i] = d * D.scale;
    if (E.d[i] < E.d[E.min]) E.min = i;
  }
  return E;
}

// ---------- Simulación ----------
const a = new Vector3(), b = new Vector3(), c = new Vector3(), e = new Vector3();
const fwd = new Vector3(), right = new Vector3(), wish = new Vector3(), safe = new Vector3();
const q = new Quaternion();

export class Sim {
  constructor() {
    this.events = [];
    this.input = { x: 0, y: 0, jump: false, jumpHeld: false, zip: false, nova: false, grip: false };
    this.pos = new Vector3(); this.vel = new Vector3(); this.n = new Vector3(0, 1, 0);
    this.L = new Vector3(0, 0, 1); this.U = new Vector3(0, 1, 0);
    this.debris = [];
    this.target = null;
    this.prefabs = null;
    this.newGame();
  }

  emit(t, data) { this.events.push({ t, ...data }); }

  newGame() {
    this.lives = T.lives; this.sparks = 0; this.bonus = 0; this.climbed = 0; this.time = 0; this.bestCombo = 0;
    this.loadWorld(0);
  }

  get score() { return Math.round(this.climbed + Math.max(0, this.maxY)) + this.sparks * 10 + this.bonus; }

  loadWorld(i) {
    this.index = i;
    this.world = worldAt(i);
    this.diff = difficulty(i);
    this.oldPrefabs = this.prefabs;
    this.prefabs = buildPrefabs(this.world);
    if (this.oldPrefabs) disposePrefabs(this.oldPrefabs);
    this.portalY = this.diff.height;
    this.holeY = -75; this.holeWait = 4; this.maxY = 0; this.worldTime = 0;
    this.portalTimer = 0; this.angle = Math.random() * 6;
    this.zips = T.zipMax; this.energy = i === 0 ? 40 : Math.max(40, this.energy || 0); this.combo = 0;
    this.debris.length = 0;
    const start = this.makeDebris(0);
    start.prefab = this.prefabs.list[this.prefabs.start];
    start.pos.set(0, 0, 0); start.quat.identity(); start.iq.identity(); start.vel.set(0, -1.5, 0); start.spin = 0;
    start.home = 0; this.addSparks(start, 1);
    this.debris.push(start);
    for (let k = 1; k < this.diff.count; k++) {
      const D = this.makeDebris(k);
      this.debris.push(D);
      this.place(D, -60 + (k / this.diff.count) * 340 + rnd(-3, 3));
      D.scale = 1;
      if (D.pos.y > -12 && D.pos.y < 26) { // despejar la salida
        const r = Math.hypot(D.pos.x, D.pos.z) || 1, k2 = Math.max(1, (D.prefab.bound + 13) / r);
        D.pos.x *= k2; D.pos.z *= k2; D.home = Math.hypot(D.pos.x, D.pos.z);
      }
    }
    this.on = start; this.pos.set(0, 0.8 + R, -17); this.vel.set(0, 0, 0); this.n.set(0, 1, 0);
    this.U.copy(UP); this.L.set(0, 0.12, 1).normalize();
    this.resetAir();
    this.gen = (this.gen || 0) + 1;
  }

  resetAir() { this.airT = 0; this.airJump = 1; this.coyote = 0; this.zip = null; this.ignore = null; this.jumpBuf = 0; this.novaT = 0; }

  makeDebris(id) {
    return { id, gen: 0, active: true, prefab: null, pos: new Vector3(), quat: new Quaternion(), iq: new Quaternion(), dq: new Quaternion(), prev: new Vector3(), vel: new Vector3(), axis: new Vector3(0, 1, 0), spin: 0, scale: 1, kick: 0, home: 20, sparks: [], grow: 1.6 };
  }

  place(D, y, fromPortal = false) {
    const { list, bag } = this.prefabs;
    D.prefab = list[bag[(Math.random() * bag.length) | 0]];
    D.gen++; D.active = true; D.kick = 0;
    this.angle += rnd(1.5, 2.9);
    D.home = rnd(8, T.column - 6);
    const r = fromPortal ? 8 : D.home;
    D.pos.set(Math.cos(this.angle) * r, y, Math.sin(this.angle) * r);
    D.vel.set(0, -(this.diff.fall + rnd(0, 3)), 0);
    if (fromPortal) { D.vel.x = Math.cos(this.angle) * 13; D.vel.z = Math.sin(this.angle) * 13; }
    const mode = Math.random(), yaw = Math.random() * Math.PI * 2;
    const tilt = mode < 0.5 ? rnd(-0.45, 0.45) : mode < 0.85 ? -Math.PI / 2 + rnd(-0.45, 0.45) : rnd(-3, 3);
    D.quat.setFromEuler(new THREE.Euler(tilt, yaw, rnd(-0.35, 0.35), 'YXZ'));
    D.iq.copy(D.quat).invert();
    D.axis.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
    D.spin = rnd(0.03, 0.2) * this.diff.spin;
    D.scale = 0.05; D.grow = fromPortal ? 0.5 : 1.2;
    D.sparks.length = 0;
    if (Math.random() < 0.5) this.addSparks(D, Math.random() < 0.5 ? 1 : 0);
  }

  // Fila de chispas pegada a una cara cualquiera: se proyecta hacia el eje del objeto.
  addSparks(D, top) {
    const side = top ? 0 : (Math.random() * 4) | 0;
    const dir = [[0, 1], [1, 0], [0, -1], [-1, 0]][side];
    const half = D.prefab.half * 0.7, s = D.scale;
    D.scale = 1;
    for (let i = 0; i < 6; i++) {
      const lp = new Vector3(dir[0] * 26, dir[1] * 26, -half + (i / 5) * half * 2);
      let ok = false;
      for (let k = 0; k < 24; k++) {
        a.copy(lp).applyQuaternion(D.quat).add(D.pos);
        const d = evalDebris(D, a).d[E.min] - 1.3;
        if (d < 0.05) { ok = true; break; }
        lp.x -= dir[0] * d; lp.y -= dir[1] * d;
        if (lp.x * dir[0] + lp.y * dir[1] < 0) break;
      }
      if (ok) D.sparks.push({ lp, got: false });
    }
    D.scale = s;
  }

  // ---------- Cámara / mirada ----------
  look(dx, dy) {
    this.L.applyAxisAngle(this.U, -dx);
    right.crossVectors(this.L, this.U).normalize();
    const el = Math.asin(clamp(this.L.dot(this.U), -1, 1));
    const lim = this.on ? [-1.15, 1.2] : [-1.4, 1.4];
    this.L.applyAxisAngle(right, clamp(el - dy, ...lim) - el).normalize();
  }

  setUp(n, lo, hi) { // cambia el "arriba" conservando la dirección de la mirada
    proj(this.L, n, a);
    if (a.lengthSq() < 0.03) { proj(this.U, n, b); a.addScaledVector(b, this.L.dot(n) > 0 ? -1 : 1); }
    if (a.lengthSq() < 1e-6) a.set(n.y, n.z, n.x).addScaledVector(n, -(n.x * n.y + n.y * n.z + n.z * n.x));
    a.normalize();
    const el = clamp(Math.asin(clamp(this.L.dot(n), -1, 1)), lo, hi);
    this.U.copy(n);
    this.L.copy(a).multiplyScalar(Math.cos(el)).addScaledVector(n, Math.sin(el)).normalize();
  }

  axes() {
    proj(this.L, this.U, fwd).normalize();
    right.crossVectors(fwd, this.U);
    wish.set(0, 0, 0).addScaledVector(fwd, this.input.y).addScaledVector(right, this.input.x);
    if (wish.lengthSq() > 1) wish.normalize();
  }

  // ---------- Bucle ----------
  update(dt) {
    dt = Math.min(dt, 0.05);
    const steps = Math.max(1, Math.ceil(dt * 90));
    for (let i = 0; i < steps && !this.halt; i++) this.step(dt / steps);
    this.pickTarget();
  }

  step(dt) {
    const I = this.input;
    this.time += dt; this.worldTime += dt;
    this.stepDebris(dt);
    if (I.jump) this.jumpBuf = 0.14;
    if (I.zip) this.tryZip();
    if (I.nova) this.tryNova();
    I.jump = I.zip = I.nova = false;
    this.jumpBuf -= dt;
    if (this.on) this.stepGround(dt); else this.stepAir(dt);
    this.zips = Math.min(T.zipMax, this.zips + dt * (this.on ? 0.5 : 0.15));

    // agujero inferior
    if (this.holeWait > 0) this.holeWait -= dt;
    else this.holeY += this.diff.hole * dt;
    this.holeY = Math.max(this.holeY, this.pos.y - 165);
    this.maxY = Math.max(this.maxY, Math.min(this.pos.y, this.portalY));
    this.collectSparks();

    if (this.pos.y < this.holeY + 7) {
      this.lives--; this.halt = true; this.combo = 0;
      this.emit('death', { over: this.lives <= 0 });
    } else if (Math.hypot(this.pos.x, this.pos.z) < T.portalR && Math.abs(this.pos.y - this.portalY) < 9) {
      this.halt = true; this.bonus += 250;
      this.emit('portal', {});
    }
  }

  nextWorld() {
    this.climbed += this.portalY;
    this.lives = Math.min(T.lives, this.lives + 1);
    this.halt = false;
    this.loadWorld(this.index + 1);
  }

  respawn() {
    this.halt = false;
    this.holeY -= 55; this.holeWait = 3;
    let best = null, bs = 1e9;
    const want = this.holeY + 115;
    for (const D of this.debris) {
      if (!D.active || D.scale < 0.95) continue;
      const s = Math.abs(D.pos.y - want) + (D.pos.y > this.portalY - 40 ? 500 : 0);
      if (s < bs) { bs = s; best = D; }
    }
    best.spin = 0; best.vel.y = -2;
    this.pos.copy(best.pos); this.pos.y += best.prefab.bound + 4;
    for (let i = 0; i < 60; i++) {
      const d = evalDebris(best, this.pos).d[E.min];
      if (d <= R + 0.02 || this.pos.y < best.pos.y - best.prefab.bound) break;
      this.pos.y -= Math.max(0.05, d - R);
    }
    this.unstick(best);
    this.n.copy(evalDebris(best, this.pos).n[E.min]);
    this.on = best; this.vel.set(0, 0, 0); this.resetAir();
    this.L.y = 0.1; this.L.normalize(); this.setUp(this.n, -0.3, 0.5);
    this.zips = T.zipMax; this.energy = Math.max(this.energy, 50);
  }

  stepDebris(dt) {
    const list = this.debris, py = this.pos.y;
    this.portalTimer -= dt;
    for (let i = 0; i < list.length; i++) {
      const D = list[i];
      if (!D.active) {
        if (this.portalTimer <= 0) { this.place(D, this.portalY - 7, true); this.portalTimer = 0.6; }
        continue;
      }
      D.prev.copy(D.pos);
      const r = Math.hypot(D.pos.x, D.pos.z) || 1;
      const near = clamp(1 - (D.pos.y - this.holeY) / 45, 0, 1);
      const pull = (r > D.home ? -(r - D.home) * 0.5 : 0) - near * 22;
      D.vel.x += (D.pos.x / r) * pull * dt; D.vel.z += (D.pos.z / r) * pull * dt;
      const damp = Math.exp(-0.5 * dt);
      D.vel.x *= damp; D.vel.z *= damp;
      D.kick *= Math.exp(-3 * dt);
      D.pos.addScaledVector(D.vel, dt);
      D.pos.y -= (D.kick + near * near * 16) * dt;
      D.dq.setFromAxisAngle(D.axis, (D.spin + near * 1.2) * dt);
      D.quat.premultiply(D.dq).normalize();
      D.iq.copy(D.quat).invert();
      const goal = D.pos.y < this.holeY + 14 ? 0.05 : 1;
      if (D.scale < goal) D.scale = Math.min(goal, D.scale + D.grow * dt);
      else if (D.scale > goal) D.scale = Math.max(goal, D.scale - 1.6 * dt);

      if (D !== this.on && (D.pos.y < this.holeY + 3 || D.pos.y < py - 150)) {
        const y = py + rnd(235, 290);
        if (y < this.portalY - 25) this.place(D, y); else D.active = false;
        continue;
      }
      for (let j = i + 1; j < list.length; j++) { // separación suave entre escombros
        const O = list[j];
        if (!O.active) continue;
        const dy = O.pos.y - D.pos.y, m = (D.prefab.bound + O.prefab.bound) * 0.72;
        if (dy > m || dy < -m) continue;
        const dx = O.pos.x - D.pos.x, dz = O.pos.z - D.pos.z, d2 = dx * dx + dz * dz + dy * dy;
        if (d2 > m * m) continue;
        const h = Math.hypot(dx, dz) || 1, f = (1 - Math.sqrt(d2) / m) * 16 * dt / h;
        D.vel.x -= dx * f; D.vel.z -= dz * f; O.vel.x += dx * f; O.vel.z += dz * f;
      }
    }
  }

  // ---------- En superficie: la gravedad es la normal del objeto ----------
  stepGround(dt) {
    const D = this.on, I = this.input, v = this.vel, n = this.n;
    this.pos.sub(D.prev).applyQuaternion(D.dq).add(D.pos);
    v.applyQuaternion(D.dq); n.applyQuaternion(D.dq).normalize(); this.L.applyQuaternion(D.dq); this.U.copy(n);

    if (this.jumpBuf > 0) { this.doJump(); return; }

    this.axes();
    let sp = v.length();
    if (wish.lengthSq() > 0.01) {
      if (sp < T.run) sp = Math.min(T.run, sp + T.accel * dt);
      else sp -= (sp - T.run) * 0.32 * dt;
      v.lerp(a.copy(wish).multiplyScalar(sp), 1 - Math.exp(-10 * dt));
      if (v.lengthSq() < 4) v.copy(wish).multiplyScalar(3);
    } else v.multiplyScalar(Math.exp(-7 * dt));

    const steps = Math.max(1, Math.ceil(v.length() * dt / 0.2)), h = dt / steps;
    for (let s = 0; s < steps; s++) {
      safe.copy(this.pos);
      this.pos.addScaledVector(v, h);
      for (let k = 0; k < 5; k++) {
        evalDebris(D, this.pos);
        if (E.d[E.min] >= R - 1e-4) break;
        this.pos.addScaledVector(E.n[E.min], R - E.d[E.min]);
      }
      // Hueco más estrecho que el personaje: salir por encima en vez de hundirse.
      for (let k = 0; k < 14 && evalDebris(D, this.pos).d[E.min] < R - 0.04; k++) this.pos.addScaledVector(n, R - E.d[E.min] + 0.05);
      if (evalDebris(D, this.pos).d[E.min] < R - 0.1) { // rincón sin salida: volver al último punto bueno
        this.pos.copy(safe); v.multiplyScalar(0.6);
        this.unstick(D);
      }
      const spd = v.length();
      let best = -1, bs = -9;
      for (let i = 0; i < E.count; i++) {
        if (E.d[i] > R + 0.03) continue;
        const push = spd > 0.5 ? -v.dot(E.n[i]) / spd : 0;
        const sc = E.n[i].dot(n) + (push > 0.3 ? 3 * push : 0);
        if (sc > bs) { bs = sc; best = i; }
      }
      if (best < 0) {
        best = E.min;
        c.copy(E.n[best]);
        const gap = E.d[best] - R;
        // Corriendo rápido por arriba, un borde te lanza; por paredes y techos, lo rodeas.
        if (n.y > 0.6 && spd > 15 && !I.grip && v.dot(c) > 0) {
          e.copy(this.pos).addScaledVector(v, 1.6 / spd).addScaledVector(n, -1.6);
          if (evalDebris(D, e).d[E.min] > R * 0.9) { this.detach(5); this.coyote = 0.2; this.emit('ledge', {}); return; }
        }
        if (gap > 1.5) { this.detach(0); this.coyote = 0.2; return; }
        this.pos.addScaledVector(c, -gap);
      } else c.copy(E.n[best]);
      if (c.dot(n) < 0.99999) {
        if (c.dot(n) < -0.98) { this.setUp(c, -0.5, 0.5); proj(v, c, v); }
        else { q.setFromUnitVectors(n, c); v.applyQuaternion(q); this.L.applyQuaternion(q).normalize(); }
        n.copy(c); this.U.copy(n);
      }
      v.addScaledVector(n, -v.dot(n));
      if (v.lengthSq() > 1e-6) v.setLength(spd);
    }
  }

  // Garantiza que el personaje quede fuera del objeto, incluso en rincones de varias caras.
  unstick(D) {
    for (let k = 0; k < 8 && evalDebris(D, this.pos).d[E.min] < R - 0.02; k++) this.pos.addScaledVector(E.n[E.min], R - E.d[E.min]);
    if (evalDebris(D, this.pos).d[E.min] > R - 0.05) return;
    e.copy(this.pos).sub(D.pos);
    if (e.lengthSq() < 0.01) e.copy(UP);
    e.normalize();
    for (let k = 0; k < 200 && evalDebris(D, this.pos).d[E.min] < R; k++) this.pos.addScaledVector(e, 0.25);
    evalDebris(D, this.pos);
  }

  detach(hop) {
    const D = this.on;
    this.vel.add(D.vel).addScaledVector(this.n, hop);
    this.last = D; this.on = null; this.airT = 0; this.airJump = 1;
  }

  doJump() {
    this.jumpBuf = 0; this.coyote = 0;
    if (this.on) this.detach(0);
    const k = this.n.y < -0.3 ? 0 : 1;
    if (this.vel.y < 0 && k) this.vel.y *= 0.3;
    this.vel.addScaledVector(this.n, k ? T.jump : 10).addScaledVector(UP, T.jumpUp * k);
    this.airT = 0;
    this.emit('jump', {});
  }

  tryZip() {
    const tg = this.target;
    if (!tg || this.zips < 1) { this.emit('deny', {}); return; }
    this.zips -= 1;
    if (this.on) this.detach(0);
    this.ignore = this.last !== tg.D ? this.last : null;
    this.zip = { D: tg.D, gen: tg.D.gen, lp: tg.lp.clone(), t: 0 };
    this.airJump = 1; this.coyote = 0;
    this.emit('zip', {});
  }

  tryNova() {
    if (this.energy < 100) { this.emit('deny', {}); return; }
    this.energy = 0;
    if (this.on) this.detach(0);
    this.zip = null; this.airJump = 1; this.novaT = 0.55;
    this.ignore = this.last; // salir atravesando el escombro si hace falta
    this.vel.copy(UP).multiplyScalar(0.85).addScaledVector(this.L, 0.45).normalize().multiplyScalar(T.nova);
    this.emit('nova', {});
  }

  stepAir(dt) {
    const I = this.input, v = this.vel;
    this.airT += dt; this.coyote -= dt; this.novaT -= dt;
    if (this.airT > 0.3 && this.U.y < 0.9999) this.setUp(UP, -1.35, 1.35);

    if (this.jumpBuf > 0) {
      if (this.coyote > 0) this.doJump();
      else if (this.airJump > 0 && !this.zip) {
        this.airJump--; this.jumpBuf = 0;
        v.y = Math.max(v.y, 0) * 0.4 + T.airJump;
        v.addScaledVector(this.L, 7);
        this.emit('airjump', {});
      }
    }

    if (this.zip) {
      const z = this.zip;
      z.t += dt;
      if (z.t > 1.4 || !z.D.active || z.D.gen !== z.gen) { this.zip = null; this.ignore = null; }
      else {
        a.copy(z.lp).multiplyScalar(z.D.scale).applyQuaternion(z.D.quat).add(z.D.pos).sub(this.pos).normalize().multiplyScalar(T.zipSpeed).add(z.D.vel);
        v.lerp(a, 1 - Math.exp(-22 * dt));
      }
    } else {
      this.axes();
      a.set(v.x, 0, v.z);
      const h0 = a.length();
      a.addScaledVector(wish, 42 * dt); a.y = 0;
      const h1 = a.length(), cap = Math.max(T.run, h0);
      if (h1 > cap) a.multiplyScalar(cap / h1);
      v.x = a.x; v.z = a.z;
      let g = T.gravity;
      if (I.jumpHeld && v.y > 0) g *= 0.72;
      if (I.grip) g *= 2.1;
      if (this.novaT > 0) g *= 0.25;
      a.set(-this.pos.x, this.portalY - this.pos.y, -this.pos.z);
      const pd = a.length() || 1;
      if (pd < 75) { g *= 0.25; v.addScaledVector(a, (46 * dt) / pd); v.multiplyScalar(Math.exp(-0.9 * dt)); }
      v.y = Math.max(v.y - g * dt, -58);
      const r = Math.hypot(this.pos.x, this.pos.z);
      if (r > T.column + 18) { const f = (r - T.column - 18) * 2.5 * dt / r; v.x -= this.pos.x * f; v.z -= this.pos.z * f; }
    }

    const steps = Math.max(1, Math.ceil(v.length() * dt / 0.35)), h = dt / steps;
    for (let s = 0; s < steps; s++) {
      this.pos.addScaledVector(v, h);
      for (const D of this.debris) {
        if (!D.active || D === this.ignore || D.scale < 0.3) continue;
        const reach = D.prefab.bound * D.scale + 5;
        if (D.pos.distanceToSquared(this.pos) > reach * reach) continue;
        evalDebris(D, this.pos);
        const d = E.d[E.min], n = E.n[E.min];
        const vn = v.dot(n) - D.vel.dot(n);
        if (d < R) {
          this.unstick(D);
          if (vn < 0.5) { this.land(D, c.copy(E.n[E.min])); return; }
        } else if (d < 4.5 && this.airT > 0.28 && !this.zip && vn < 3 && this.novaT <= 0) {
          v.addScaledVector(n, -34 * h); // imán suave hacia la superficie cercana
        }
      }
    }
    if (this.ignore && this.airT > 0.35 && !this.zip) this.ignore = null;
  }

  land(D, n) {
    const v = this.vel, zipped = !!this.zip;
    v.sub(D.vel);
    const sp = v.length(), into = -v.dot(n);
    proj(v, n, b);
    const vt = b.length(), ratio = sp > 1 ? vt / sp : 1, airT = this.airT;
    D.kick = Math.min(9, into * 0.22);
    e.copy(b); // setUp usa los temporales a y b
    this.on = D; this.n.copy(n); this.setUp(n, -0.45, 0.6);
    const moving = this.input.x || this.input.y;
    let ns = moving ? Math.max(vt, sp * 0.72, 12) : vt * 0.8;
    let quality = 0;
    if (!zipped && airT > 0.45) {
      quality = ratio > 0.8 ? 2 : ratio > 0.5 ? 1 : 0;
      if (quality === 2) { ns *= 1.12; this.combo++; this.energy += 14 + Math.min(this.combo, 6) * 2; this.bonus += 20 * this.combo; }
      else if (quality === 1) this.energy += 7;
      else this.combo = 0;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
    }
    this.energy = Math.min(100, this.energy);
    if (ratio < 0.35) { proj(this.L, n, e); if (moving) { this.axes(); e.copy(wish); } }
    if (e.lengthSq() < 1e-6) proj(this.L, n, e);
    v.copy(e).normalize().multiplyScalar(Math.min(ns, T.maxSpeed));
    this.resetAir();
    this.emit('land', { quality, zipped, airT, impact: into });
  }

  collectSparks() {
    for (const D of this.debris) {
      if (!D.active || !D.sparks.length) continue;
      const m = D.prefab.bound + 5;
      if (D.pos.distanceToSquared(this.pos) > m * m) continue;
      for (const s of D.sparks) {
        if (s.got) continue;
        a.copy(s.lp).multiplyScalar(D.scale).applyQuaternion(D.quat).add(D.pos);
        if (a.distanceToSquared(this.pos) < 8.5) {
          s.got = true; this.sparks++;
          this.energy = Math.min(100, this.energy + 3); this.zips = Math.min(T.zipMax, this.zips + 0.12);
          this.emit('spark', { pos: a.clone() });
        }
      }
    }
  }

  // Escombro más alineado con la mira dentro del alcance del gancho.
  pickTarget() {
    if (this.zip) return;
    let best = null, bs = 1;
    const o = c.copy(this.pos).addScaledVector(this.U, 2.2);
    for (const D of this.debris) {
      if (!D.active || D === this.on || D.scale < 0.8) continue;
      if (D.pos.distanceTo(o) > T.zipRange + D.prefab.bound) continue;
      const t = clamp(a.copy(D.pos).sub(o).dot(this.L), 2, T.zipRange);
      b.copy(o).addScaledVector(this.L, t);
      evalDebris(D, b);
      if (E.d[E.min] > 0) b.addScaledVector(E.n[E.min], -E.d[E.min]);
      a.copy(b).sub(o);
      const dist = a.length();
      if (dist > T.zipRange || dist < 5) continue;
      const ang = Math.acos(clamp(a.dot(this.L) / dist, -1, 1));
      const s = ang / 0.42 + dist / 220;
      if (s < bs) { bs = s; best = { D, point: b.clone(), dist }; }
    }
    if (best) best.lp = best.point.clone().sub(best.D.pos).applyQuaternion(best.D.iq).divideScalar(best.D.scale);
    this.target = best;
  }

  // Punto de aterrizaje previsto, para dibujar el marcador.
  predict(out, outN) {
    if (this.on || this.zip) return false;
    a.copy(this.pos); b.copy(this.vel);
    for (let i = 0; i < 44; i++) {
      b.y = Math.max(b.y - T.gravity * 0.05, -58);
      a.addScaledVector(b, 0.05);
      for (const D of this.debris) {
        if (!D.active) continue;
        const m = D.prefab.bound + 2;
        if (D.pos.distanceToSquared(a) > m * m) continue;
        const d = evalDebris(D, a).d[E.min];
        if (d < R + 0.4) { outN.copy(E.n[E.min]); out.copy(a).addScaledVector(outN, -d + 0.12); return true; }
      }
    }
    return false;
  }

  nearestDistance(p, skip) { // para que la cámara no atraviese objetos
    let m = 99;
    for (const D of this.debris) {
      if (!D.active || D === skip) continue;
      const k = D.pos.distanceTo(p) - D.prefab.bound * D.scale;
      if (k > m) continue;
      m = Math.min(m, evalDebris(D, p).d[E.min]);
    }
    return m;
  }
}
