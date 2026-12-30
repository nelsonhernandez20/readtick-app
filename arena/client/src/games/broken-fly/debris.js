import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Cada escombro se arma con piezas que son a la vez malla visible y colisionador.
// Eje largo = Z, arriba = Y.
export const BOX = 0, CYL = 1, RING = 2;

class Builder {
  constructor() { this.lit = []; this.glow = []; this.cols = []; }

  add(geo, x, y, z, color, o, col) {
    const q = new THREE.Quaternion();
    if (o.rot) q.setFromEuler(new THREE.Euler(...o.rot));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    g.applyMatrix4(m);
    const c = new THREE.Color(color);
    if (o.glow) c.multiplyScalar(o.glow === true ? 1.5 : o.glow);
    else c.offsetHSL(0, 0, (Math.random() - 0.5) * 0.035);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    (o.glow ? this.glow : this.lit).push(g);
    if (o.col !== false && !o.glow) {
      this.cols.push({ ...col, c: new THREE.Vector3(x, y, z), q: o.rot ? q : null, iq: o.rot ? q.clone().invert() : null });
    }
    return this;
  }

  box(w, h, d, x, y, z, color, o = {}) {
    return this.add(new THREE.BoxGeometry(w, h, d), x, y, z, color, o, { t: BOX, a: w / 2, b: h / 2, e: d / 2 });
  }

  // Cilindro con eje en Y (usar rot para tumbarlo).
  cyl(r, h, x, y, z, color, o = {}) {
    return this.add(new THREE.CylinderGeometry(o.top ?? r, r, h, o.seg ?? 18), x, y, z, color, o, { t: CYL, a: r, b: h / 2 });
  }

  // Aro hueco de sección rectangular: se puede correr por dentro y por fuera.
  ring(R, w, h, x, y, z, color, o = {}) {
    const i = R - w / 2, e = R + w / 2, k = h / 2;
    const pts = [[i, -k], [e, -k], [e, -k], [e, k], [e, k], [i, k], [i, k], [i, -k]].map((p) => new THREE.Vector2(...p));
    return this.add(new THREE.LatheGeometry(pts, o.seg ?? 36), x, y, z, color, o, { t: RING, a: w / 2, b: h / 2, e: R });
  }

  done() {
    const lit = mergeGeometries(this.lit);
    const glow = this.glow.length ? mergeGeometries(this.glow) : null;
    let bound = 0;
    const p = lit.attributes.position;
    for (let i = 0; i < p.count; i++) bound = Math.max(bound, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)));
    lit.computeBoundingSphere();
    let half = 0;
    lit.computeBoundingBox();
    half = Math.max(lit.boundingBox.max.z, -lit.boundingBox.min.z);
    return { lit, glow, cols: this.cols, bound, half };
  }
}

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (...a) => a[(Math.random() * a.length) | 0];
const H = Math.PI / 2;
const ND = { col: false };

const KINDS = {
  road(b, p) {
    const L = rnd(28, 38);
    b.box(13, 1.5, L, 0, 0, 0, p.base);
    b.box(12, 0.12, L - 0.4, 0, 0.78, 0, p.dark, ND);
    for (let z = -L / 2 + 2.5; z < L / 2 - 1; z += 5) b.box(0.35, 0.06, 2.6, 0, 0.87, z, p.line, ND);
    b.box(0.25, 0.06, L - 1, 5.2, 0.87, 0, '#ffffff', ND).box(0.25, 0.06, L - 1, -5.2, 0.87, 0, '#ffffff', ND);
    b.box(0.7, 1.3, L * 0.7, 6.1, 1.3, L * 0.12, p.base);
    // vigas inferiores y extremos rotos
    b.box(1.6, 1.4, L * 0.9, 3.4, -1.3, 0, p.metal).box(1.6, 1.4, L * 0.9, -3.4, -1.3, 0, p.metal);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      b.box(rnd(2, 4), rnd(0.9, 1.4), rnd(2, 4.5), -4.4 + i * 4.2, 0, s * (L / 2 + rnd(0, 1)), p.base, { rot: [0, rnd(-0.5, 0.5), 0] });
      b.cyl(0.09, 3, -4 + i * 4 + rnd(-1, 1), 0, s * (L / 2 + 2), p.a, { col: false, rot: [H + rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3)], seg: 5 });
    }
    if (Math.random() < 0.6) {
      b.cyl(0.18, 9, -6, 5, -4, p.metal, { col: false, seg: 6 }).box(3, 0.2, 0.4, -4.6, 9.4, -4, p.metal, ND);
      b.box(1.4, 0.14, 0.34, -3.8, 9.25, -4, p.glow, { glow: 2 });
    }
  },
  ramp(b, p) {
    let y = -7, z = -13, a = 0;
    for (let i = 0; i < 8; i++) {
      const st = 4.4;
      const cy = y + Math.sin(a) * st / 2, cz = z + Math.cos(a) * st / 2;
      b.box(11, 1.3, st + 1, 0, cy, cz, p.base, { rot: [-a, 0, 0] });
      const ny = Math.cos(a) * 0.7, nz = -Math.sin(a) * 0.7;
      b.box(10, 0.1, st + 0.9, 0, cy + ny, cz + nz, p.dark, { rot: [-a, 0, 0], col: false });
      b.box(0.4, 0.16, 2.2, 0, cy + ny, cz + nz, p.line, { rot: [-a, 0, 0], col: false });
      y += Math.sin(a) * st; z += Math.cos(a) * st; a += 0.19;
    }
  },
  bus(b, p) {
    const c = pick(p.a, p.b, p.c), L = 18;
    b.box(5.2, 5, L, 0, 0.3, 0, c);
    b.box(5.3, 0.5, L + 0.1, 0, -1.3, 0, p.base, ND);
    b.box(4.4, 0.3, L - 2, 0, 2.95, 0, p.base);
    b.box(2.4, 0.7, 3.4, 0, 3.1, -4, p.metal);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.box(0.12, 1.7, 2.1, s * 2.62, 1.2, -7 + i * 2.7, i === 2 ? p.glow : '#29405e', i === 2 ? { glow: 1.3 } : ND);
    b.box(4.4, 2, 0.12, 0, 1.1, L / 2 + 0.03, '#29405e', ND).box(3.4, 0.6, 0.14, 0, 2.4, L / 2 + 0.05, p.glow2, { glow: 1.6 });
    for (const s of [-1, 1]) {
      b.box(0.9, 0.5, 0.14, s * 1.8, -1.2, L / 2 + 0.05, p.glow, { glow: 2 }).box(0.7, 0.5, 0.14, s * 1.9, -1.2, -L / 2 - 0.05, '#ff3a2e', { glow: 1.6 });
      for (const z of [-5.6, 5.6]) b.cyl(1.15, 0.7, s * 2.4, -2.3, z, '#22222b', { col: false, rot: [0, 0, H], seg: 14 }).cyl(0.5, 0.74, s * 2.4, -2.3, z, p.metal, { col: false, rot: [0, 0, H], seg: 8 });
    }
  },
  car(b, p) {
    const c = pick(p.a, p.b, p.c, p.base);
    b.box(4.4, 1.7, 9, 0, 0, 0, c).box(3.8, 1.5, 4.6, 0, 1.5, -0.4, '#2b3f58').box(3.6, 0.25, 4, 0, 2.3, -0.4, c, ND);
    for (const s of [-1, 1]) {
      b.box(0.9, 0.4, 0.12, s * 1.5, 0.2, 4.52, p.glow, { glow: 2 }).box(0.9, 0.4, 0.12, s * 1.5, 0.2, -4.52, '#ff3a2e', { glow: 1.6 });
      for (const z of [-2.8, 2.8]) b.cyl(0.95, 0.6, s * 2.1, -0.8, z, '#22222b', { col: false, rot: [0, 0, H], seg: 12 });
    }
  },
  truck(b, p) {
    const c = pick(p.a, p.c, p.b);
    b.box(5, 5.4, 16, 0, 0.8, -3, p.base).box(5.1, 1.2, 16.1, 0, 0.6, -3, c, ND);
    b.box(4.6, 4.4, 4.4, 0, 0.1, 8, c).box(4, 1.5, 0.12, 0, 1, 10.22, '#29405e', ND).box(1.6, 0.8, 20, 0, -2.3, 0, p.dark);
    for (const s of [-1, 1]) {
      b.box(0.8, 0.5, 0.14, s * 1.6, -1.2, 10.23, p.glow, { glow: 2 });
      for (const z of [-8.5, -6, 7.6]) b.cyl(1.2, 0.8, s * 2.1, -2.7, z, '#22222b', { col: false, rot: [0, 0, H], seg: 12 });
    }
  },
  pillar(b, p) {
    b.cyl(2.5, 24, 0, -2, 0, p.base).box(17, 3, 6, 0, 11, 0, p.base).box(17.1, 0.5, 6.1, 0, 10, 0, p.b, ND);
    b.cyl(3.3, 1.6, 0, -13, 0, p.metal);
    for (let i = 0; i < 6; i++) b.cyl(0.1, 3.5, Math.cos(i) * 1.7, -15, Math.sin(i) * 1.7, p.a, { col: false, seg: 5 });
  },
  tunnel(b, p) {
    b.ring(8.5, 1.3, 20, 0, 0, 0, p.base, { rot: [H, 0, 0] });
    for (const z of [-7, 0, 7]) b.ring(9.3, 0.7, 1.4, 0, 0, z, p.c, { rot: [H, 0, 0] });
    for (let i = 0; i < 4; i++) { const a = i * H + 0.78; b.box(0.4, 0.4, 17, Math.cos(a) * 7.75, Math.sin(a) * 7.75, 0, p.glow, { glow: 1.5 }); }
  },
  ship(b, p) {
    const c = pick(p.a, p.c, p.dark), w = 10;
    b.box(w, 7, 26, 0, -2, -2, c).box(w / Math.SQRT2, 7, w / Math.SQRT2, 0, -2, 11, c, { rot: [0, Math.PI / 4, 0] });
    b.box(w + 0.2, 0.9, 26.1, 0, -4.4, -2, p.base, ND).box(w - 1, 0.2, 25, 0, 1.55, -2, p.b, ND);
    b.box(7.4, 4, 7, 0, 3.4, -9.5, p.base).box(5.8, 2.6, 5, 0, 6.6, -9.5, p.base);
    b.box(5.9, 1, 5.1, 0, 7, -9.4, '#24405c', ND).box(5, 0.5, 0.1, 0, 4, -5.95, p.glow, { glow: 1.6 });
    b.cyl(1.2, 4, 0, 9.4, -10.5, c, { seg: 14 }).cyl(1.25, 0.8, 0, 10.4, -10.5, p.base, { seg: 14, col: false });
    b.box(4, 3, 7, -2.2, 3, 2, pick(p.a, p.b)).box(4, 3, 7, 2.2, 3, 2.6, pick(p.c, p.b));
    b.cyl(0.18, 10, 0, 6, 9, p.metal, { col: false, seg: 6 });
  },
  containers(b, p) {
    const n = 3 + ((Math.random() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const c = pick(p.a, p.b, p.c, p.base), y = -5 + i * 4, x = rnd(-1.8, 1.8), z = rnd(-3, 3);
      b.box(5, 4, 14, x, y, z, c);
      for (let k = -6; k <= 6; k += 1.5) b.box(5.16, 3.2, 0.35, x, y, z + k, c, ND);
      b.box(4, 3.2, 0.1, x, y, z + 7.03, p.dark, ND);
    }
  },
  lighthouse(b, p) {
    for (let i = 0; i < 5; i++) b.cyl(4.4 - i * 0.35, 5.2, 0, -12 + i * 5, 0, i % 2 ? p.a : p.base, { seg: 20 });
    b.cyl(4.6, 0.8, 0, 11, 0, p.dark).cyl(2, 3, 0, 12.8, 0, p.glow, { glow: 2 }).cyl(2.1, 3, 0, 12.8, 0, p.glow, { col: true, seg: 8 });
    b.cyl(3, 2.4, 0, 15.4, 0, p.a, { top: 0.2 });
  },
  pier(b, p) {
    for (let i = 0; i < 11; i++) b.box(10 + rnd(-1.5, 1.5), 0.7, 2.5, rnd(-0.4, 0.4), 0, -14 + i * 2.7, i % 3 ? '#b98a5e' : '#a3744c');
    b.box(0.9, 1, 29, 3.6, -0.8, 0, '#7d5a3d').box(0.9, 1, 29, -3.6, -0.8, 0, '#7d5a3d');
    for (const z of [-11, 0, 11]) for (const s of [-1, 1]) b.cyl(0.75, 9, s * 4.6, -2.4, z, '#7d5a3d', { seg: 10 }).cyl(0.8, 0.5, s * 4.6, 2.1, z, p.base, { seg: 10, col: false });
  },
  building(b, p) {
    const w = rnd(12, 16), h = rnd(20, 28), d = rnd(12, 16), c = pick(p.base, p.dark, p.metal);
    b.box(w, h, d, 0, 0, 0, c);
    for (let y = -h / 2 + 2.5; y < h / 2 - 1; y += 3.4) for (let i = 0; i < 4; i++) {
      const x = -w / 2 + (i + 0.5) * w / 4, z = -d / 2 + (i + 0.5) * d / 4;
      for (const s of [-1, 1]) {
        const g1 = Math.random() < 0.45, g2 = Math.random() < 0.45;
        b.box(1.9, 1.7, 0.12, x, y, s * (d / 2 + 0.03), g1 ? p.glow : '#1d1a3a', g1 ? { glow: rnd(0.7, 1.3) } : ND);
        b.box(0.12, 1.7, 1.9, s * (w / 2 + 0.03), y, z, g2 ? pick(p.glow, p.glow2) : '#1d1a3a', g2 ? { glow: rnd(0.7, 1.3) } : ND);
      }
    }
    b.box(w + 1, 1, d + 1, 0, h / 2, 0, p.metal).box(4, 2.6, 4, -2, h / 2 + 1.6, 1, p.metal);
    for (let i = 0; i < 4; i++) b.box(rnd(3, 6), rnd(2, 5), rnd(3, 6), rnd(-w / 3, w / 3), -h / 2 - 1, rnd(-d / 3, d / 3), c, { rot: [rnd(-0.3, 0.3), rnd(0, 1), 0] });
  },
  billboard(b, p) {
    const c = pick(p.glow2, p.glow, '#ff5fae');
    b.box(20, 10, 1.4, 0, 3, 0, p.dark).box(18.6, 8.6, 0.1, 0, 3, 0.76, c, { glow: 0.85 });
    for (let i = 0; i < 4; i++) b.box(rnd(4, 14), 0.9, 0.12, rnd(-2, 2), 6 - i * 1.9, 0.84, p.dark, ND);
    b.cyl(0.8, 13, -6, -7, -0.4, p.metal, { seg: 10 }).cyl(0.8, 13, 6, -7, -0.4, p.metal, { seg: 10 }).box(20, 0.6, 2.4, 0, -2.4, 1, p.metal);
  },
  train(b, p) {
    const L = 24;
    b.box(5, 5.2, L, 0, 0, 0, p.metal).box(5.1, 0.8, L + 0.1, 0, -1.2, 0, pick(p.a, p.b, p.c), ND).box(3.6, 0.8, L - 3, 0, 2.9, 0, p.dark);
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) b.box(0.12, 1.6, 1.9, s * 2.52, 0.8, -9.8 + i * 2.8, p.glow, { glow: 0.95 });
    b.box(3.6, 2, 0.12, 0, 0.8, L / 2 + 0.03, '#1d1a3a', ND).box(3, 0.4, 0.14, 0, -1.9, L / 2 + 0.04, p.glow, { glow: 2 });
    for (const z of [-8, 8]) b.box(4, 1.2, 4.4, 0, -3, z, p.dark);
  },
  crane(b, p) {
    b.box(3.2, 3.2, 38, 0, 0, 0, p.b);
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
      b.box(0.1, 0.45, 4, s * 1.62, 0, -17 + i * 3.1, p.dark, { col: false, rot: [i % 2 ? 0.78 : -0.78, 0, 0] });
      b.box(0.45, 0.1, 4, 0, s * 1.62, -17 + i * 3.1, p.dark, { col: false, rot: [0, i % 2 ? 0.78 : -0.78, 0] });
    }
    b.box(5, 5, 5, 0, -1, -12, p.base).box(5.1, 1.8, 3.6, 0, -0.4, -11.8, '#29405e', ND).box(6, 4, 4, 0, -1, -19, p.metal);
    b.box(0.6, 0.6, 0.6, 0, 2, 18, '#ff3a2e', { glow: 2.4 });
  },
  plane(b, p) {
    const c = pick(p.a, p.c, p.b);
    b.cyl(3, 28, 0, 0, 0, p.base, { rot: [H, 0, 0], seg: 20 }).cyl(3, 4, 0, 0, 16, c, { rot: [H, 0, 0], top: 1.2, seg: 20 });
    b.cyl(3, 5, 0, 0, -16.5, p.base, { rot: [-H, 0, 0], top: 1.3, seg: 20 });
    b.box(17, 0.8, 6.5, 10, -0.8, 1, p.base, { rot: [0, 0.28, 0] }).box(9, 0.8, 6.5, -7, -0.8, 1, p.base, { rot: [0, -0.28, 0] });
    b.box(0.8, 8, 5, 0, 5.6, -14.5, c).box(13, 0.6, 3.6, 0, 1.2, -16, p.base);
    b.cyl(1.5, 5, 9, -2.6, 2.5, p.metal, { rot: [H, 0, 0], seg: 14 }).cyl(1.2, 0.2, 9, -2.6, 5.05, p.glow2, { rot: [H, 0, 0], glow: 1.5 });
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) b.box(0.1, 0.8, 0.8, s * 2.96, 0.6, -10 + i * 1.9, '#29405e', ND);
    b.box(3.4, 0.9, 0.3, 0, 1.6, 15.2, '#29405e', ND);
  },
  engine(b, p) {
    b.ring(6, 1.2, 12, 0, 0, 0, p.metal, { rot: [H, 0, 0] }).ring(6.2, 1.5, 1.4, 0, 0, 6, pick(p.a, p.c), { rot: [H, 0, 0] });
    b.cyl(1.7, 9, 0, 0, 0, p.dark, { rot: [H, 0, 0] });
    for (let i = 0; i < 6; i++) b.box(10.8, 0.5, 1.4, 0, 0, -3, p.base, { rot: [0, 0, i * Math.PI / 6] });
  },
  satellite(b, p) {
    b.box(6, 6, 9, 0, 0, 0, p.b).box(6.1, 1, 9.1, 0, 1, 0, p.base, ND);
    for (const s of [-1, 1]) {
      b.box(13, 0.7, 7, s * 11, 0, 0, p.c).cyl(0.5, 4, s * 4, 0, 0, p.metal, { rot: [0, 0, H], seg: 8, col: false });
      for (let i = 0; i < 4; i++) b.box(0.18, 0.78, 7.05, s * (6.5 + i * 3), 0, 0, p.base, ND);
    }
    b.cyl(0.4, 4, 0, 4.5, 2, p.metal, { seg: 8, col: false }).cyl(1, 1.4, 0, 6.8, 2, p.base, { top: 3.4, col: false });
    b.box(1, 0.5, 0.2, 0, 1.6, 4.6, p.glow2, { glow: 2 });
  },
  module(b, p) {
    b.cyl(4.2, 18, 0, 0, 0, p.base, { rot: [H, 0, 0], seg: 22 });
    for (const z of [-8, 0, 8]) b.cyl(4.7, 1, 0, 0, z, p.metal, { rot: [H, 0, 0], seg: 22 });
    b.cyl(2.2, 3.4, 0, 0, 10.4, p.dark, { rot: [H, 0, 0] }).cyl(1.7, 0.2, 0, 0, 12.15, p.glow, { rot: [H, 0, 0], glow: 1.3 });
    b.box(1.6, 0.9, 13, 0, 4.4, 0, p.a);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.box(0.2, 1, 1, s * 4.17, 0.4, -5.5 + i * 2.7, p.glow, { glow: 1.1 });
  },
  station(b, p) {
    b.ring(15, 2, 5, 0, 0, 0, p.base).cyl(3.2, 7, 0, 0, 0, p.metal);
    for (let i = 0; i < 2; i++) b.box(29, 1.4, 1.8, 0, 0, 0, p.metal, { rot: [0, i * H, 0] });
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; b.box(0.2, 1.2, 2.2, Math.cos(a) * 16.02, 0, Math.sin(a) * 16.02, p.glow, { glow: 1.2, rot: [0, -a, 0] }); }
  },
};

// Genera variantes de cada tipo para el mundo y una bolsa ponderada para elegir.
export function buildPrefabs(world, variants = 2) {
  const list = [], bag = [];
  for (const [kind, weight] of Object.entries(world.debris)) {
    for (let v = 0; v < variants; v++) {
      const b = new Builder();
      KINDS[kind](b, world.pal);
      const pf = b.done();
      pf.kind = kind;
      list.push(pf);
      for (let i = 0; i < weight; i++) bag.push(list.length - 1);
    }
  }
  const b = new Builder();
  const p = world.pal;
  b.box(16, 1.6, 44, 0, 0, 0, p.base).box(15, 0.12, 43.6, 0, 0.82, 0, p.dark, ND).box(2, 1.4, 40, 0, -1.3, 0, p.metal);
  for (let z = -19; z < 21; z += 5) b.box(0.45, 0.06, 2.6, 0, 0.9, z, p.line, ND);
  const start = b.done();
  start.kind = 'start';
  list.push(start);
  return { list, bag, start: list.length - 1 };
}

export function disposePrefabs(set) {
  for (const p of set.list) { p.lit.dispose(); p.glow?.dispose(); }
}
