// Muñecos de bloques. Cada pieza se dibuja de una vez para todos, así caben 100 en pantalla.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FACES, HATS, PATTERNS, TEAM, lookOf } from './looks.js';
import { MAX_RUNNERS } from './race.js';

const COUNT = MAX_RUNNERS + 8;
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const stud = (x, y, z, r = .1) => new THREE.CylinderGeometry(r, r, .07, 10).translate(x, y, z).toNonIndexed();
const join = (...parts) => mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)));

// Desde la parte de arriba de la cabeza: [pieza principal, detalle]
const HAT = [
  [join(box(.56, .16, .52, 0, .04), box(.56, .34, .12, 0, -.1, -.22)), stud(0, .15, 0)], // pelo
  [join(box(.74, .42, .68, 0, .12), box(.74, .3, .2, 0, -.12, -.26)), stud(0, .36, 0)], // afro
  [join(box(.56, .2, .52, 0, .06), box(.5, .06, .3, 0, 0, .36)), stud(0, .19, 0)], // gorra
  [join(box(.6, .3, .56, 0, .06), box(.6, .2, .14, 0, -.12, -.24)), box(.12, .34, .6, 0, .08)], // casco con raya
  [join(box(.56, .22, .52, 0, .07)), join(box(.6, .1, .56, 0, -.04), box(.18, .18, .18, 0, .27))], // gorro con pompón
  [join(box(.96, .08, .9, 0, .02), box(.5, .26, .46, 0, .16)), join(box(.52, .07, .48, 0, .09), box(1, .05, .94, 0, -.02))], // sombrero
  [join(box(.6, .26, .56, 0, .06)), join(box(.12, .34, .12, -.38, .18), box(.12, .34, .12, .38, .18), box(.14, .12, .12, -.32, .04), box(.14, .12, .12, .32, .04))], // cuernos
  [join(box(.54, .14, .5, 0, .03)), join(box(.1, .1, .16, -.31, -.02), box(.14, .28, .26, -.33, -.24), box(.14, .28, .26, .33, -.24), box(.76, .08, .16, 0, .14), box(.1, .3, .16, .33, 0), box(.1, .3, .16, -.33, 0))], // audífonos
  [join(box(.18, .34, .5, 0, .16), box(.16, .2, .16, 0, .1, -.3)), box(.52, .05, .48, 0, 0)], // cresta
];

const PATTERN = [
  join(box(.66, .1, .4, 0, .14), box(.66, .1, .4, 0, -.06), box(.66, .1, .4, 0, -.24)), // rayas
  join(box(.2, .56, .4)), // franja
  join(box(.2, .2, .4, -.21, .16), box(.2, .2, .4, .19, .16), box(.2, .2, .4, 0, -.05), box(.2, .12, .4, -.21, -.22), box(.2, .12, .4, .2, -.22)), // cuadros
  join(box(.14, .56, .4, -.24), box(.14, .56, .4, .24), box(.2, .2, .4, 0, .02)), // chaleco
];

function faceTexture(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const rect = (color, ...list) => { g.fillStyle = color; for (const [x, y, w, h] of list) g.fillRect(x, y, w, h); };
  const ink = '#17110f';
  if (kind === 2) rect(ink, [4, 20, 56, 14], [10, 34, 18, 5], [36, 34, 18, 5]); // lentes
  else if (kind === 3) { rect(ink, [0, 16, 64, 20]); rect('#fff', [13, 23, 11, 7], [40, 23, 11, 7]); } // antifaz
  else {
    rect('#fff', [11, 20, 13, 14], [40, 20, 13, 14]);
    rect(ink, [17, 22, 7, 12], [40, 22, 7, 12]);
    if (kind === 1 || kind === 5) rect(ink, [9, 13, 17, 4], [38, 13, 17, 4]);
  }
  if (kind === 0) { rect(ink, [19, 43, 26, 11]); rect('#fff', [21, 45, 22, 4]); }
  if (kind === 1) rect(ink, [22, 46, 20, 4]);
  if (kind === 2) rect(ink, [26, 46, 20, 4]);
  if (kind === 3) { rect(ink, [20, 45, 24, 8]); rect('#fff', [22, 45, 20, 3]); }
  if (kind === 4) rect(ink, [26, 42, 12, 13]);
  if (kind === 5) rect(ink, [17, 42, 5, 5], [22, 47, 20, 5], [42, 42, 5, 5]);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  return texture;
}

export function createRunners(scene) {
  const plastic = new THREE.MeshStandardMaterial({ roughness: .42 });
  const part = (geometry, count = COUNT, material = plastic) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.castShadow = material === plastic;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.setColorAt(0, new THREE.Color());
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  };
  const legs = part(box(.27, .5, .32, 0, -.25), COUNT * 2);
  const torso = part(box(.62, .56, .36));
  const arms = part(box(.19, .38, .24, 0, -.17), COUNT * 2);
  const hands = part(box(.2, .15, .24, 0, -.43), COUNT * 2);
  const head = part(box(.5, .46, .46));
  const patterns = PATTERN.map((geometry) => part(geometry));
  const hats = HAT.map(([main, detail]) => [part(main), part(detail)]);
  const faces = Array.from({ length: FACES }, (_, i) => part(new THREE.PlaneGeometry(.48, .46), COUNT,
    new THREE.MeshStandardMaterial({ map: faceTexture(i), transparent: true, alphaTest: .4, roughness: .5 })));
  const all = [legs, torso, arms, hands, head, ...patterns, ...hats.flat(), ...faces];
  if (PATTERNS !== PATTERN.length || HATS !== HAT.length) throw new Error('looks.js y runners.js no coinciden');

  const base = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const angles = new THREE.Euler(0, 0, 0, 'YXZ');
  const color = new THREE.Color();
  const put = (mesh, tint, x, y, z, rx = 0, rz = 0) => {
    local.makeRotationFromEuler(angles.set(rx, 0, rz)).setPosition(x, y, z).premultiply(base);
    mesh.setMatrixAt(mesh.count, local);
    mesh.setColorAt(mesh.count++, color.set(tint));
  };

  return {
    draw(runners, time, team) {
      for (const mesh of all) mesh.count = 0;
      for (const r of runners.slice(0, COUNT)) {
        const look = lookOf(r.seed);
        const beat = time * (r.fast ? 17 : 11) + r.seed % 7;
        let swing = 0;
        let arm = 0;
        let lean = 0;
        let roll = 0;
        let spread = .06;
        let lift = 0;
        if (r.kind === 'run') { swing = Math.sin(beat) * .95; arm = -swing; lean = r.fast ? .3 : .1; lift = Math.abs(Math.cos(beat)) * .09; }
        if (r.kind === 'jump') { swing = .6; arm = -2.4; lean = -.1; }
        if (r.kind === 'idle') { arm = Math.sin(time * 3 + r.seed) * .12; lift = Math.max(0, Math.sin(time * 5 + r.seed)) * .04; }
        if (r.kind === 'cheer') { arm = -2.8 + Math.sin(time * 9 + r.seed) * .4; spread = .3; }
        if (r.kind === 'stun') { lean = -1.35; arm = -1.2; spread = .7; lift = .12; roll = Math.sin(time * 7) * .15; }
        if (r.kind === 'float') { swing = Math.sin(time * 8) * .5; arm = -2; spread = .7; roll = Math.sin(time * 3) * .3; }
        if (r.kind === 'dragon') { swing = -1.2; arm = -1.2; }
        if (r.kind === 'rocket') { lean = 1.1; arm = -2.9; }
        if (r.kind === 'galaxy') { lean = 1.35; arm = -3; roll = time * 9; }
        spot.set(r.x, r.y + lift * r.scale, r.z);
        turn.setFromEuler(angles.set(lean, r.turn, roll));
        base.compose(spot, turn, size.setScalar(r.scale));

        const shirt = team ? TEAM[r.team] : look.shirt;
        const detail = team ? '#f8fafc' : look.detail;
        const hatColor = team && look.hat > 1 ? (r.seed % 3 ? '#f8fafc' : TEAM[r.team]) : look.hatColor;
        put(legs, look.legs, -.155, .5, 0, swing);
        put(legs, look.legs, .155, .5, 0, r.kind === 'dragon' ? swing : -swing);
        put(torso, shirt, 0, .78, 0);
        put(patterns[team ? 0 : look.pattern], detail, 0, .78, 0);
        for (const side of [-1, 1]) {
          const angle = r.kind === 'run' ? arm * side * -.85 : arm;
          put(arms, shirt, side * .41, 1, 0, angle, side * spread);
          put(hands, look.skin, side * .41, 1, 0, angle, side * spread);
        }
        put(head, look.skin, 0, 1.29, 0);
        put(faces[look.face], '#ffffff', 0, 1.29, .236);
        put(hats[look.hat][0], hatColor, 0, 1.53, 0);
        put(hats[look.hat][1], look.hatDetail, 0, 1.53, 0);
      }
      for (const mesh of all) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}
