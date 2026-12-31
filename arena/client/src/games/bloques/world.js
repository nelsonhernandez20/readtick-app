// Construye una pista entera: suelo, bordes, arcos, gradas, podio y decorado de cada zona.
import * as THREE from 'three';
import { HALF, LENGTH, TRACKS, createPath, obstaclesFor, seeded, zoneAt } from './tracks.js';

const SEATS = ['#e2243b', '#2f6fed', '#f5c518', '#3fbf3f', '#f97316', '#7c3aed'];
const CANDY = ['#e2243b', '#f5c518', '#3fbf3f', '#7c3aed', '#f97316', '#14b8a6'];

/** Baldosa con botón redondo, como una placa de construcción. */
function studTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  g.fillStyle = '#dedede';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(0,0,0,.16)';
  g.beginPath(); g.arc(68, 70, 40, 0, 7); g.fill();
  const shine = g.createLinearGradient(30, 30, 98, 98);
  shine.addColorStop(0, '#ffffff');
  shine.addColorStop(1, '#cfcfcf');
  g.fillStyle = shine;
  g.beginPath(); g.arc(64, 64, 38, 0, 7); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.1)';
  g.strokeRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function textTexture(text, { width = 1024, height = 256, size = 200, color = '#fff', background = '#d8202f', border = '' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  g.fillStyle = background;
  g.fillRect(0, 0, width, height);
  if (border) { g.strokeStyle = border; g.lineWidth = 14; g.strokeRect(7, 7, width - 14, height - 14); }
  g.font = `${size}px "Lilita One", system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, width / 2, height / 2 + size * .04);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function buildWorld(index) {
  const track = TRACKS[index];
  const path = createPath(track);
  const random = seeded(index * 991 + 5);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const group = new THREE.Group();
  const studs = studTexture();
  const lit = [];
  const glow = [];
  const knobs = [];
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  /** Bloque apoyado en `y`. */
  const block = (x, y, z, w, h, d, color, angle = 0, list = lit) => list.push([matrix.clone().compose(
    new THREE.Vector3(x, y + h / 2, z), turn.setFromAxisAngle(up, angle).clone(), new THREE.Vector3(w, h, d)), color]);
  const knob = (x, y, z, r, color) => knobs.push([matrix.clone().compose(new THREE.Vector3(x, y, z), turn.identity().clone(), new THREE.Vector3(r, r, r)), color]);

  // ---------- Suelo y pista ----------
  const strip = (color, rows, columns, place, repeat) => {
    const position = [];
    const uv = [];
    const cells = [];
    rows.forEach((row, i) => columns.forEach((column, j) => {
      const p = place(row, column);
      position.push(p.x, p.y, p.z);
      uv.push(column * repeat, row * repeat);
      if (i && j) {
        const a = i * columns.length + j;
        cells.push(a - columns.length - 1, a - 1, a - columns.length, a - 1, a, a - columns.length);
      }
    }));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(cells);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, map: studs, roughness: .6, side: THREE.DoubleSide }));
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
  track.zones.forEach((zone, i) => {
    const from = i ? (LENGTH / 4) * i : -45;
    const to = i === 3 ? LENGTH + 60 : (LENGTH / 4) * (i + 1);
    strip(zone.road, range(from, to, 1), [HALF + .4, 0, -HALF - .4], (s, x) => { const p = path.at(s, x); p.y += .1; return p; }, .8);
    const z0 = path.at(from).z;
    const z1 = path.at(to).z;
    strip(zone.ground, range(z0, z1, (z1 - z0) / 60), [-130, -60, 0, 60, 130].reverse(), (z, x) => ({ x, y: path.ground(z), z }), .5);
  });

  // Placas sueltas de otro color, más juntas al entrar en cada zona
  for (let s = 6; s < LENGTH - 6; s += 1.6) {
    const near = (s % (LENGTH / 4)) / (LENGTH / 4);
    const zone = track.zones[zoneAt(s)];
    for (let x = -4.8; x <= 4.9; x += 1.6) {
      const chance = near < .1 ? .55 : Math.sin(s * .11) > .82 ? .6 : .02;
      if (random() > chance) continue;
      const p = path.at(s, x);
      block(p.x, p.y + .04, p.z, 1.6, .1, 1.6, zone.patch, Math.atan2(p.dx, p.dz));
      knob(p.x, p.y + .17, p.z, .3, zone.patch);
    }
  }
  // Bordes rojos y blancos
  for (let s = -30, i = 0; s < LENGTH + 34; s += 1.25, i++) {
    for (const side of [-1, 1]) {
      const p = path.at(s, side * (HALF + .45));
      block(p.x, p.y, p.z, .55, .34, 1.32, i % 2 ? '#f4f4f5' : '#d8202f', Math.atan2(p.dx, p.dz));
    }
  }
  const checker = (from, rows, colors) => {
    for (let i = 0; i < rows; i++) for (let j = 0; j < 8; j++) {
      const p = path.at(from + i * 1.4 + .7, -4.9 + j * 1.4);
      block(p.x, p.y + .05, p.z, 1.4, .1, 1.4, colors[(i + j) % 2], Math.atan2(p.dx, p.dz));
      knob(p.x, p.y + .18, p.z, .3, colors[(i + j) % 2]);
    }
  };
  checker(0, 3, ['#17171c', '#f4f4f5']);
  checker(LENGTH, 4, ['#17171c', '#f4f4f5']);
  checker(LENGTH + 13.5, 8, [track.zones[3].patch, '#f4f4f5']);

  // ---------- Arcos, meta, gradas y podio ----------
  const arch = (s, colors, top = 6.4) => {
    const p = path.at(s);
    const angle = Math.atan2(p.dx, p.dz);
    for (const side of [-1, 1]) {
      const q = path.at(s, side * (HALF + 1.4));
      for (let i = 0; i < 5; i++) block(q.x, q.y + i * top / 5, q.z, 1.1, top / 5, 1.1, colors[i % 2], angle);
    }
    for (let i = 0; i < 11; i++) {
      const q = path.at(s, (i - 5) * 1.3);
      block(q.x, p.y + top, q.z, 1.34, 1.2, 1.2, colors[i % 2], angle);
      if (i % 3 === 1) block(q.x, p.y + top - .35, q.z, .9, .3, .9, '#fff3a6', angle, glow);
    }
  };
  for (let i = 0; i < 8; i++) if (i) arch((LENGTH / 8) * i, track.zones[zoneAt((LENGTH / 8) * i)].arch, i % 2 ? 5.6 : 6.8);

  const sign = (s, text, options, y, w, h) => {
    const p = path.at(s);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, .5), new THREE.MeshStandardMaterial({ map: textTexture(text, options), roughness: .5 }));
    mesh.position.set(p.x, p.y + y, p.z);
    mesh.castShadow = true;
    group.add(mesh);
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const p = path.at(LENGTH + .7, side * (HALF + 1.6));
      block(p.x, i * 1.15, p.z, 1.5, 1.15, 1.5, i % 2 ? '#f4f4f5' : '#17171c');
    }
  }
  sign(LENGTH + .7, 'META', { border: '#fff' }, 7.6, HALF * 2 + 4.6, 2.9);
  for (let i = 0; i < 20; i++) {
    const p = path.at(LENGTH + .7, (i - 9.5) * .8);
    block(p.x, 9.05, p.z, .8, .5, .8, i % 2 ? '#f4f4f5' : '#17171c');
    block(p.x, 5.7, p.z, .8, .45, .8, i % 2 ? '#17171c' : '#f4f4f5');
  }

  /** Gradas con muralla de castillo; `face` es hacia dónde miran. */
  const stand = (s, face) => {
    for (let row = 0; row < 7; row++) {
      for (let i = -15; i <= 15; i++) {
        const p = path.at(s + face * row * -1.1, i * 1.5);
        block(p.x, 0, p.z, 1.5, .8 + row * .62, 1.1, '#b59a72');
        block(p.x, .8 + row * .62, p.z, 1.36, .3, .7, SEATS[(i + 20 + row * 2) % SEATS.length]);
      }
    }
    for (let i = -17; i <= 17; i++) {
      const p = path.at(s - face * 8.4, i * 1.5);
      block(p.x, 0, p.z, 1.5, 6.6, 1.3, i % 5 ? '#c3a878' : '#a98f62');
      if (i % 2) block(p.x, 6.6, p.z, 1.5, .9, 1.3, '#c3a878');
    }
  };
  stand(-18, 1);
  stand(LENGTH + 36, -1);
  [[0, 1.9, '#d9a017', '1'], [-2.3, 1.25, '#a9b2bf', '2'], [2.3, .85, '#c96f2c', '3']].forEach(([x, h, color, text]) => {
    const p = path.at(LENGTH + 17, x);
    const plain = new THREE.MeshStandardMaterial({ color, roughness: .5 });
    const front = new THREE.MeshStandardMaterial({
      map: textTexture(text, { width: 256, height: Math.round(256 * h / 2.24), size: 118 * Math.min(1, h / 1.3), color: '#f8fafc', background: color }), roughness: .5,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2.24, h, 2), [plain, plain, plain, plain, plain, front]);
    mesh.position.set(p.x, h / 2 + .1, p.z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  });

  // ---------- Decorado ----------
  const free = (x, z, gap) => path.points.every((p, i) => i % 12 || Math.hypot(p[0] - x, p[1] - z) > gap);
  const tree = (x, y, z, k, green, snow) => {
    block(x, y, z, .7 * k, 1.5 * k, .7 * k, '#6b4423');
    for (let i = 0; i < 4; i++) {
      block(x, y + (1.2 + i * .85) * k, z, (3.2 - i * .75) * k, .6 * k, (3.2 - i * .75) * k, green);
      if (snow) block(x, y + (1.8 + i * .85) * k, z, (2.9 - i * .75) * k, .22 * k, (2.9 - i * .75) * k, '#fbfdff');
    }
  };
  const lamp = (x, y, z) => {
    block(x, y, z, .5, .3, .5, '#1d1d24');
    block(x, y, z, .2, 4, .2, '#1d1d24');
    block(x, y + 4, z, .62, .7, .62, '#fff2b0', 0, glow);
    block(x, y + 4.7, z, .8, .18, .8, '#1d1d24');
  };
  /** Rosca o caramelo de pie, hecho de bloques en círculo. */
  const ring = (x, y, z, k, one, two, angle) => {
    block(x, y, z, .24, 2.4 * k, .24, '#f8fafc');
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      block(x + Math.cos(a) * 1.15 * k * Math.cos(angle), y + 3.2 * k + Math.sin(a) * 1.15 * k, z - Math.cos(a) * 1.15 * k * Math.sin(angle), .82 * k, .82 * k, .6 * k, i % 2 ? one : two, angle);
    }
  };
  const building = (x, y, z, w, h, d, wall, light) => {
    block(x, y, z, w, h, d, wall);
    block(x, y + h, z, w + .5, .4, d + .5, wall);
    for (let floor = 1.2; floor < h - 1; floor += 1.9) {
      for (let i = -w / 2 + 1; i < w / 2 - .4; i += 1.7) if (random() < .62) block(x + i, y + floor, z, .85, 1, d + .12, light, 0, glow);
      for (let i = -d / 2 + 1; i < d / 2 - .4; i += 1.7) if (random() < .62) block(x, y + floor, z + i, w + .12, 1, .85, light, 0, glow);
    }
  };
  const house = (x, y, z, wall, roof) => {
    block(x, y, z, 4, 2.6, 4, wall);
    for (let i = 0; i < 4; i++) block(x, y + 2.6 + i * .6, z, 4.8 - i * 1.2, .6, 4.6, roof);
    block(x, y, z, 1, 1.6, 4.1, '#6b4423');
    for (const side of [-1.3, 1.3]) block(x + side, y + 1.1, z, .7, .8, 4.12, '#ffe08a', 0, glow);
  };
  const bricks = (x, y, z, colors) => {
    for (let i = 0; i < 4; i++) {
      const k = .7 + random() * .7;
      const color = pick(colors);
      const bx = x + (random() - .5) * 3;
      const bz = z + (random() - .5) * 3;
      block(bx, y, bz, k, k, k, color, random());
      knob(bx, y + k + .05, bz, k * .3, color);
    }
  };
  const prop = {
    forest: (x, y, z) => (random() < .75 ? tree(x, y, z, .8 + random() * .9, pick(['#2f7d3a', '#3a9145', '#256b33'])) : bricks(x, y, z, ['#8b8f98', '#a3a7b0'])),
    snow: (x, y, z) => {
      if (random() < .75) return tree(x, y, z, .8 + random() * .8, '#2d6b4a', true);
      for (const [k, h] of [[1.7, 0], [1.25, 1.5], [.9, 2.6]]) block(x, y + h, z, k, k * .9, k, '#ffffff'); // muñeco de nieve
      block(x, y + 3, z, .2, .2, 1.3, '#f97316');
      block(x, y + 3.4, z, 1.2, .14, 1.2, '#1d1d24');
      return block(x, y + 3.5, z, .8, .7, .8, '#1d1d24');
    },
    ice: (x, y, z) => { for (let i = 0; i < 4; i++) block(x + (random() - .5) * 3, y, z + (random() - .5) * 3, .8 + random(), 1.5 + random() * 5, .8 + random(), pick(['#b9ecfa', '#8fd3ec', '#e6faff']), random()); },
    village: (x, y, z) => (random() < .5 ? house(x, y, z, pick(['#e8d5b5', '#d9b38c', '#f1ece2']), pick(['#b83a34', '#7a4a2d', '#2f6f8f'])) : tree(x, y, z, 1, '#2d6b4a', true)),
    cookie: (x, y, z) => (random() < .4 ? ring(x, y, z, 1 + random() * .5, '#d98b3f', '#8a5a33', random()) : bricks(x, y, z, CANDY)),
    gum: (x, y, z) => (random() < .6 ? ring(x, y, z, 1 + random() * .7, pick(['#d81b72', '#2fb89a', '#7c3aed']), '#fdeef6', random()) : bricks(x, y, z, CANDY)),
    choco: (x, y, z) => {
      if (random() < .45) return bricks(x, y, z, CANDY);
      const h = 2 + random() * 3;
      block(x, y, z, 3.4, h, 2.6, '#54301d');
      block(x, y + h, z, 3.6, .4, 2.8, '#fbe3ef');
      for (const side of [-.9, .9]) knob(x + side, y + h + .5, z, .5, '#fbe3ef');
    },
    icecream: (x, y, z) => {
      if (random() < .4) return bricks(x, y, z, CANDY);
      const k = .8 + random() * .5;
      for (let i = 0; i < 4; i++) block(x, y + i * .8 * k, z, (.6 + i * .42) * k, .8 * k, (.6 + i * .42) * k, i % 2 ? '#d99a52' : '#c4813c');
      const color = pick(['#fbb6d3', '#a7e8d3', '#fff1b8', '#8a5638']);
      block(x, y + 3.2 * k, z, 2.4 * k, 1.2 * k, 2.4 * k, color);
      block(x, y + 4.4 * k, z, 1.7 * k, .8 * k, 1.7 * k, color);
      return block(x, y + 5.2 * k, z, .6 * k, .6 * k, .6 * k, '#e2243b');
    },
    port: (x, y, z) => { for (let i = 0; i < 3; i++) block(x, y + i * 1.7, z + (random() - .5), 5, 1.65, 2.2, pick(['#e2243b', '#0ea5e9', '#f97316', '#14b8a6'])); },
    market: (x, y, z) => {
      const color = pick(CANDY);
      for (const [a, b] of [[-1.4, -1], [1.4, -1], [-1.4, 1], [1.4, 1]]) block(x + a, y, z + b, .2, 2.6, .2, '#e5e7eb');
      for (let i = 0; i < 5; i++) block(x - 1.6 + i * .8, y + 2.6, z, .8, .3, 2.8, i % 2 ? '#fff' : color);
      block(x, y, z, 2.8, 1, 1.4, '#7a4a2d');
      block(x, y + 2.2, z, .5, .3, .5, '#fff3a6', 0, glow);
    },
    roofs: (x, y, z) => { block(x, y, z, 3.4, 1.2 + random() * 2, 3.4, '#565678'); block(x, y + 3, z, .2, 3, .2, '#9ca3af'); block(x, y + 6, z, .4, .4, .4, '#ff4d6d', 0, glow); },
    neon: (x, y, z) => { const color = pick(['#22d3ee', '#e23fd0', '#a3e635', '#facc15']); block(x, y, z, .4, 4.4, .4, '#1d1d2c'); block(x, y + 2.6, z, 1.9, 2.4, .5, '#1d1d2c'); block(x, y + 2.8, z, 1.5, 2, .6, color, 0, glow); },
  };

  track.zones.forEach((zone, i) => {
    const from = (LENGTH / 4) * i;
    for (let s = from + 6; s < from + LENGTH / 4; s += track.night ? 4 : 2.6) {
      const side = random() < .5 ? -1 : 1;
      const p = path.at(s, side * (HALF + 4 + random() ** 1.6 * 34));
      if (free(p.x, p.z, HALF + 3.6) && s < LENGTH - 12 && s > 9) prop[zone.props](p.x, p.y, p.z);
    }
    for (let s = from + 10; s < from + LENGTH / 4 - 4; s += 17) {
      for (const side of [-1, 1]) {
        const p = path.at(s, side * (HALF + 1.9));
        lamp(p.x, p.y, p.z);
      }
    }
    // Fondo: montañas de bloques de día, rascacielos de noche
    for (let n = 0; n < (track.night ? 13 : 9); n++) {
      const s = from + random() * (LENGTH / 4);
      const side = n % 2 ? 1 : -1;
      const p = path.at(s, 0);
      const x = side * (track.night ? 27 + random() * 45 : 62 + random() * 45);
      if (!free(x, p.z, 17)) continue;
      const y = path.ground(p.z);
      if (track.night) building(x, y, p.z, 7 + random() * 6, 12 + random() * 26, 7 + random() * 6, pick(['#2c2a55', '#37306a', '#1f2b52']), pick(['#ffe27a', '#7ee8ff', '#ff9be8']));
      else for (let k = 0; k < 4; k++) block(x, y + k * 5, p.z, 30 - k * 7.5, 5, 26 - k * 6.5, k > 2 && i ? '#ffffff' : zone.ground);
    }
  });
  for (let n = 0; n < 26; n++) {
    const x = (random() - .5) * 220;
    const z = random() * (path.at(LENGTH).z + 90) - 40;
    const y = 26 + random() * 16;
    const color = track.night ? '#3a2c78' : '#ffffff';
    block(x, y, z, 9 + random() * 8, 1.8, 5 + random() * 4, color, 0, glow);
    block(x + 2, y + 1.6, z, 5 + random() * 4, 1.6, 3.4, color, 0, glow);
  }

  // ---------- Todo a la escena de una vez ----------
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const pour = (list, geometry, material, shadow) => {
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, list.length));
    const color = new THREE.Color();
    list.forEach(([m, tint], i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, color.set(tint)); });
    mesh.count = list.length;
    mesh.castShadow = mesh.receiveShadow = shadow;
    mesh.frustumCulled = false;
    group.add(mesh);
  };
  pour(lit, cube, new THREE.MeshStandardMaterial({ roughness: .55 }), true);
  pour(glow, cube, new THREE.MeshBasicMaterial(), false);
  pour(knobs, new THREE.CylinderGeometry(1, 1, .3, 12), new THREE.MeshStandardMaterial({ roughness: .5 }), false);

  // ---------- Obstáculos que se mueven ----------
  const plastic = (color) => new THREE.MeshStandardMaterial({ color, roughness: .45 });
  const red = plastic('#e11d2e');
  const white = plastic('#f8fafc');
  const dark = plastic('#26262e');
  const mesh = (parent, material, w, h, d, x, y, z) => {
    const node = new THREE.Mesh(cube, material);
    node.scale.set(w, h, d);
    node.position.set(x, y, z);
    node.castShadow = true;
    parent.add(node);
  };
  const moving = obstaclesFor(index).map((o) => {
    const p = path.at(o.s);
    const holder = new THREE.Group();
    holder.position.set(p.x, p.y, p.z);
    holder.rotation.y = Math.atan2(p.dx, p.dz);
    const spin = new THREE.Group();
    if (o.kind === 'bar') {
      mesh(holder, dark, 1.2, .5, 1.2, 0, .25, 0);
      mesh(holder, red, .7, .9, .7, 0, .6, 0);
      for (let i = -5; i <= 5; i++) if (i) mesh(spin, i % 2 ? red : white, .82, .4, .4, i * .82, .72, 0);
    } else {
      for (const side of [-1, 1]) mesh(holder, dark, .5, 6, .5, side * (HALF + .9), 3, 0);
      mesh(holder, dark, HALF * 2 + 2.4, .5, .5, 0, 6, 0);
      for (let i = 0; i < 5; i++) mesh(spin, i % 2 ? red : white, .32, .8, .32, 0, -.4 - i * .8, 0);
      mesh(spin, dark, 2.5, 1.2, 1.2, 0, -4.7, 0);
      for (const side of [-1, 1]) mesh(spin, red, .4, 1.4, 1.4, side * 1.4, -4.7, 0);
      spin.position.y = 6;
    }
    holder.add(spin);
    group.add(holder);
    return { ...o, spin };
  });

  return {
    group, track, path,
    update(time) {
      for (const o of moving) {
        if (o.kind === 'bar') o.spin.rotation.y = o.phase + time * o.speed;
        else o.spin.rotation.z = Math.sin(o.phase + time * o.speed * 1.4) * 1.05;
      }
    },
    dispose() {
      studs.dispose();
      group.traverse((node) => {
        node.geometry?.dispose();
        for (const material of [node.material].flat()) {
          material?.map?.dispose();
          material?.dispose();
        }
        node.dispose?.();
      });
    },
  };
}
