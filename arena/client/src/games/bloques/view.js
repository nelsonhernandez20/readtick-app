// Pinta la escena que describe race.js. Studio usa lo mismo con la escena que le manda el panel.
import * as THREE from 'three';
import { TEAM, lookOf } from './looks.js';
import { createRunners } from './runners.js';
import { buildWorld, textTexture } from './world.js';

const BITS = 420;
const CONFETTI = ['#e2243b', '#f5c518', '#3fbf3f', '#2f6fed', '#e026c4', '#22d3ee', '#ffffff'];

export function createView(stage) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#ffffff', 60, 190);
  const camera = new THREE.PerspectiveCamera(56, 9 / 16, .1, 400);
  const ambient = new THREE.HemisphereLight('#fff', '#888', 1.6);
  const sun = new THREE.DirectionalLight('#fff', 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
  sun.shadow.bias = -.0006;
  sun.shadow.normalBias = .03;
  scene.add(ambient, sun, sun.target);

  const labels = document.createElement('canvas');
  labels.className = 'names';
  const pen = labels.getContext('2d');
  stage.append(renderer.domElement, labels);

  const people = createRunners(scene);
  let world = null;
  let shown = -1;
  let width = 1;
  let height = 1;
  let clock = 0;
  let flash = 0;

  function background([top, bottom]) {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 256;
    const g = canvas.getContext('2d');
    const fade = g.createLinearGradient(0, 0, 0, 256);
    fade.addColorStop(0, top);
    fade.addColorStop(.62, bottom);
    g.fillStyle = fade;
    g.fillRect(0, 0, 2, 256);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  function setTrack(index) {
    if (index === shown) return;
    shown = index;
    if (world) {
      scene.remove(world.group);
      world.dispose();
    }
    world = buildWorld(index);
    scene.add(world.group);
    const { sky, light } = world.track;
    scene.background?.dispose();
    scene.background = background(sky);
    scene.fog.color.set(sky[1]);
    sun.color.set(light[0]);
    sun.intensity = light[1];
    ambient.color.set(light[2]);
    ambient.groundColor.set(light[3]);
    ambient.intensity = light[4];
  }

  // ---------- Piezas sueltas: confeti, polvo y chispas ----------
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const bits = new THREE.InstancedMesh(cube, new THREE.MeshBasicMaterial(), BITS);
  bits.frustumCulled = false;
  bits.setColorAt(0, new THREE.Color());
  scene.add(bits);
  const flying = [];
  const matrix = new THREE.Matrix4();
  const euler = new THREE.Euler();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const color = new THREE.Color();
  function throwBit(x, y, z, speed, tint, size, life, weight = 9) {
    if (flying.length >= BITS) flying.shift();
    flying.push({
      x, y, z, vx: (Math.random() - .5) * speed, vy: Math.random() * speed * .8, vz: (Math.random() - .5) * speed, tint, size, life, all: life, weight, spin: Math.random() * 9,
    });
  }
  const burst = (x, y, z, count, tints, speed = 7, size = .22) => {
    for (let i = 0; i < count; i++) throwBit(x, y, z, speed, tints[i % tints.length], size, .7 + Math.random() * .5);
  };
  function drawBits(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const b = flying[i];
      if ((b.life -= dt) <= 0) { flying.splice(i, 1); continue; }
      b.vy -= b.weight * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
    }
    flying.forEach((b, i) => {
      quaternion.setFromEuler(euler.set(b.spin + b.life * 5, b.life * 7, 0));
      bits.setMatrixAt(i, matrix.compose(position.set(b.x, b.y, b.z), quaternion, scale.setScalar(b.size * Math.min(1, b.life / b.all * 2))));
      bits.setColorAt(i, color.set(b.tint));
    });
    bits.count = flying.length;
    bits.instanceMatrix.needsUpdate = true;
    bits.instanceColor.needsUpdate = true;
  }

  // ---------- Objetos que aparecen y desaparecen ----------
  const plastic = (tint) => new THREE.MeshStandardMaterial({ color: tint, roughness: .45 });
  const shine = (tint, opacity = 1) => new THREE.MeshBasicMaterial({ color: tint, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: THREE.DoubleSide });
  const piece = (parent, material, w, h, d, x = 0, y = 0, z = 0) => {
    const node = new THREE.Mesh(cube, material);
    node.scale.set(w, h, d);
    node.position.set(x, y, z);
    node.castShadow = !material.transparent;
    parent.add(node);
    return node;
  };
  const question = textTexture('?', { width: 128, height: 128, size: 110, background: '#f5b90f', border: '#a86a00' });
  const markShape = new THREE.RingGeometry(.75, 1, 24).rotateX(-Math.PI / 2);
  const BUILD = {
    box() {
      const group = new THREE.Group();
      const node = new THREE.Mesh(cube, new THREE.MeshStandardMaterial({ map: question, roughness: .4 }));
      node.scale.setScalar(1.15);
      node.castShadow = true;
      group.add(node);
      return group;
    },
    block() {
      const group = new THREE.Group();
      const fall = new THREE.Group();
      const tint = plastic(CONFETTI[Math.floor(Math.random() * 6)]);
      piece(fall, tint, 1.7, 1.3, 1.7, 0, .65);
      for (const [x, z] of [[-.42, -.42], [.42, -.42], [-.42, .42], [.42, .42]]) piece(fall, tint, .5, .18, .5, x, 1.38, z);
      group.add(fall, new THREE.Mesh(markShape, shine('#ff2d2d')));
      group.children[1].position.y = .22;
      return group;
    },
    meteor() {
      const group = new THREE.Group();
      const fall = new THREE.Group();
      piece(fall, plastic('#4a2418'), 1.7, 1.7, 1.7, 0, .85);
      piece(fall, shine('#ff8a1f', .75), 2.1, 2.3, 2.1, 0, 1.2);
      piece(fall, shine('#ffd23f', .5), 1.4, 4, 1.4, 0, 3);
      group.add(fall, new THREE.Mesh(markShape, shine('#ff7a1a')));
      group.children[1].position.y = .22;
      group.children[1].scale.setScalar(1.6);
      return group;
    },
    ufo() {
      const group = new THREE.Group();
      const metal = plastic('#aeb7c6');
      for (const [w, y] of [[2.6, 0], [4.2, .4], [2.8, .8]]) piece(group, metal, w, .42, w, 0, y);
      piece(group, shine('#7ef5d1', .8), 1.7, 1, 1.7, 0, 1.4);
      for (let i = 0; i < 4; i++) piece(group, shine('#ffe14d'), .4, .3, .4, Math.cos(i * 1.571) * 1.9, .2, Math.sin(i * 1.571) * 1.9);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.7, 8, 16, 1, true), shine('#8cffd9', .3));
      beam.position.y = -4;
      group.add(beam);
      return group;
    },
    dragon() {
      const group = new THREE.Group();
      const skin = plastic('#e0459b');
      const belly = plastic('#ffd1e8');
      piece(group, skin, .9, .7, 1.9, 0, .1);
      piece(group, belly, .7, .2, 1.7, 0, -.3);
      piece(group, skin, .5, .6, .5, 0, .55, 1.05);
      piece(group, skin, .8, .65, .9, 0, 1, 1.4);
      piece(group, belly, .6, .3, .4, 0, .85, 1.95);
      for (const side of [-1, 1]) {
        piece(group, shine('#fff'), .06, .2, .2, side * .41, 1.12, 1.55);
        piece(group, shine('#17110f'), .08, .12, .12, side * .42, 1.1, 1.6);
        piece(group, belly, .14, .35, .14, side * .25, 1.45, 1.1);
        piece(group, skin, .28, .35, .4, side * .35, -.45, .5);
        const wing = new THREE.Group();
        wing.position.set(side * .4, .45, -.1);
        piece(wing, belly, 1.7, .1, 1, side * .85);
        piece(wing, skin, 1.8, .16, .2, side * .9, 0, .5);
        wing.name = side < 0 ? 'left' : 'right';
        group.add(wing);
      }
      piece(group, skin, .45, .4, 1.1, 0, .15, -1.4);
      piece(group, belly, .7, .1, .5, 0, .2, -2);
      return group;
    },
    rocket() {
      const group = new THREE.Group();
      piece(group, plastic('#f8fafc'), .5, .5, 1.3, 0, 1, -.35);
      piece(group, plastic('#e11d2e'), .38, .38, .4, 0, 1, .45);
      for (const side of [-1, 1]) piece(group, plastic('#e11d2e'), .3, .1, .5, side * .38, 1, -.8);
      const fire = piece(group, shine('#ffb21f', .85), .36, .36, 1.2, 0, 1, -1.5);
      fire.name = 'fire';
      return group;
    },
    galaxy() {
      const group = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const node = new THREE.Mesh(new THREE.TorusGeometry(1.3 + i * .35, .09, 6, 24), shine(['#c4b5fd', '#22d3ee', '#f0abfc'][i], .85));
        node.position.set(0, .8, -i * .7);
        group.add(node);
      }
      return group;
    },
  };
  const things = new Map(); // clave -> objeto en escena
  const seen = new Set();
  function thing(key, kind) {
    seen.add(key);
    let node = things.get(key);
    if (!node) {
      node = BUILD[kind]();
      things.set(key, node);
      scene.add(node);
    }
    return node;
  }
  const discard = (node) => node.traverse((child) => {
    if (child.geometry && child.geometry !== cube && child.geometry !== markShape) child.geometry.dispose();
    child.material?.dispose();
  });

  let bumps = new Map(); // golpes ya celebrados con piezas
  function drawThings(state, dt) {
    seen.clear();
    for (const item of state.items) {
      const node = thing(`i${item.id}`, item.kind);
      if (item.kind === 'box') {
        node.position.set(item.x, item.y + .95 + Math.sin(clock * 3 + item.id) * .15, item.z);
        node.rotation.y = clock * 1.6;
        continue;
      }
      node.position.set(item.x, item.y, item.z);
      const [fall, mark] = node.children;
      const landed = item.dead > 0 || item.left <= 0;
      fall.position.y = Math.max(0, item.left) * (item.kind === 'meteor' ? 24 : 15) + .1;
      fall.rotation.y = item.id;
      mark.visible = !landed && clock % .3 > .1;
      if (item.kind === 'meteor') fall.children[1].visible = fall.children[2].visible = !landed;
      if (landed && !node.userData.hit) {
        node.userData.hit = true;
        burst(item.x, item.y + .5, item.z, item.kind === 'meteor' ? 26 : 9, item.kind === 'meteor' ? ['#ff8a1f', '#ffd23f', '#4a2418'] : CONFETTI, 9, .3);
      }
      if (!landed && item.kind === 'meteor') throwBit(item.x, fall.position.y + 2, item.z, 3, '#ff8a1f', .4, .5, 0);
    }
    if (state.ufo) {
      const node = thing('ufo', 'ufo');
      node.position.set(state.ufo[0], state.ufo[1] + Math.sin(clock * 4) * .2, state.ufo[2]);
      node.rotation.y = clock * 2;
    }
    const now = new Map();
    for (const r of state.runners) {
      if (r.kind === 'dragon' || r.kind === 'rocket' || r.kind === 'galaxy') {
        const node = thing(`${r.kind}-${r.id}`, r.kind);
        node.position.set(r.x, r.y, r.z);
        node.rotation.y = r.turn;
        node.scale.setScalar(r.scale);
        if (r.kind === 'dragon') {
          node.getObjectByName('left').rotation.z = Math.sin(clock * 11) * .7;
          node.getObjectByName('right').rotation.z = -Math.sin(clock * 11) * .7;
        } else if (r.kind === 'rocket') {
          node.getObjectByName('fire').scale.z = 1 + Math.random() * .7;
          throwBit(r.x, r.y + .8, r.z, 1.5, ['#ffb21f', '#ff5b1f', '#9ca3af'][Math.floor(Math.random() * 3)], .28, .6, 1);
        } else {
          node.rotation.z = clock * 5;
          for (let i = 0; i < 2; i++) throwBit(r.x, r.y + 1, r.z, 3, ['#c4b5fd', '#22d3ee', '#ffffff'][i], .2, .8, 0);
        }
      } else if (r.fast && r.kind === 'run' && Math.random() < dt * 22) {
        throwBit(r.x, r.y + .2, r.z, 1.4, state.frenzy ? CONFETTI[Math.floor(Math.random() * 7)] : '#fff3b0', .16 * r.scale, .45, 2);
      }
      if (r.tag) {
        now.set(r.id, r.tag);
        if (bumps.get(r.id) !== r.tag) burst(r.x, r.y + 1, r.z, r.tag === '¡CAJA!' ? 14 : 7, r.tag === '¡CAJA!' ? ['#f5b90f', '#fff3b0'] : ['#ffffff', '#ffe14d'], 6, .17);
      }
    }
    bumps = now;
    for (const [key, node] of things) {
      if (seen.has(key)) continue;
      scene.remove(node);
      discard(node);
      things.delete(key);
    }
  }

  // ---------- Nombres, globos y gritos ----------
  const point = new THREE.Vector3();
  function pill(x, y, w, h, r, fill) {
    pen.fillStyle = fill;
    pen.beginPath();
    pen.roundRect(x, y, w, h, r);
    pen.fill();
  }
  function drawLabels(state) {
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, labels.width, labels.height);
    const unit = labels.width / 100;
    const list = [];
    for (const r of state.runners) {
      point.set(r.x, r.y + (r.kind === 'stun' ? 1 : 2.02) * r.scale, r.z);
      const far = point.distanceTo(camera.position);
      point.project(camera);
      if (point.z > 1 || Math.abs(point.x) > 1.05 || point.y > .95 || point.y < -1) continue;
      const weight = (r.tag ? 0 : 40) + (r.bubble ? 0 : 18) + (r.rank <= 3 ? 0 : 12) + far;
      list.push({ r, far, weight, x: (point.x + 1) / 2 * labels.width, y: (1 - point.y) / 2 * labels.height });
    }
    list.sort((a, b) => a.weight - b.weight);
    const used = [];
    const picked = [];
    for (const item of list) {
      if (picked.length >= 20) break;
      const k = Math.max(.62, Math.min(1.25, 11 / item.far)) * unit;
      const w = 17 * k;
      if (used.some((u) => Math.abs(u.x - item.x) < (u.w + w) * .42 && Math.abs(u.y - item.y) < 4.2 * k)) continue;
      used.push({ x: item.x, y: item.y, w });
      picked.push([item, k]);
    }
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    for (const [{ r, x, y }, k] of picked.reverse()) {
      const h = 4 * k;
      pen.font = `${2.9 * k}px "Lilita One", system-ui, sans-serif`;
      const name = r.name.length > 14 ? `${r.name.slice(0, 13)}…` : r.name;
      const rank = state.phase === 'race' ? String(r.rank) : '';
      const rankW = rank ? pen.measureText(rank).width + 1.8 * k : 0;
      const w = pen.measureText(name).width + 2.2 * k;
      const left = x - (w + rankW) / 2;
      pill(left, y - h, w + rankW, h, .7 * k, 'rgba(12,10,20,.86)');
      pen.textAlign = 'left';
      if (rank) {
        pill(left, y - h, rankW, h, .7 * k, state.team ? TEAM[r.team] : lookOf(r.seed).shirt);
        pen.fillStyle = '#fff';
        pen.fillText(rank, left + .9 * k, y - h / 2 + .15 * k);
      }
      pen.fillStyle = '#fff';
      pen.fillText(name, left + rankW + 1.1 * k, y - h / 2 + .15 * k);
      let top = y - h - 1.2 * k;
      pen.textAlign = 'center';
      if (r.bubble) {
        pen.font = `${3.4 * k}px "Lilita One", system-ui, sans-serif`;
        const bw = pen.measureText(r.bubble).width + 3.4 * k;
        const bh = 5.4 * k;
        pill(x - bw / 2 - .5 * k, top - bh - .5 * k, bw + k, bh + k, 1.9 * k, '#17131f');
        pen.fillStyle = '#17131f';
        pen.beginPath(); pen.moveTo(x - 1.4 * k, top); pen.lineTo(x + 1.4 * k, top); pen.lineTo(x, top + 1.5 * k); pen.fill();
        pill(x - bw / 2, top - bh, bw, bh, 1.5 * k, '#fff');
        pen.fillStyle = '#17131f';
        pen.fillText(r.bubble, x, top - bh / 2 + .2 * k);
        top -= bh + 1.4 * k;
      }
      if (r.tag) {
        pen.font = `${5 * k}px "Lilita One", system-ui, sans-serif`;
        pen.lineWidth = 1.5 * k;
        pen.strokeStyle = '#17131f';
        pen.strokeText(r.tag, x, top - 2.4 * k);
        pen.fillStyle = r.tag === '¡ENTRÓ!' || r.tag === '¡VAMOS!' ? '#5dff6b' : '#ffe14d';
        pen.fillText(r.tag, x, top - 2.4 * k);
      }
    }
  }

  return {
    camera,
    /** Dibuja un instante. `cam` es [x, y, z, x, y, z]: dónde está la cámara y a dónde mira. */
    draw(state, cam, dt) {
      clock += dt;
      setTrack(state.track);
      world.update(state.time);
      const shake = state.quake ? .13 : 0;
      camera.position.set(cam[0] + (Math.random() - .5) * shake, cam[1] + (Math.random() - .5) * shake * 2, cam[2]);
      camera.lookAt(cam[3], cam[4], cam[5]);
      camera.updateMatrixWorld();
      sun.target.position.set(cam[3], cam[4], cam[5]);
      // El sol queda siempre detrás de la cámara: las caras no salen en sombra
      sun.position.set(cam[3] + 16, cam[4] + 32, cam[5] + (cam[2] < cam[5] ? -17 : 17));
      if (state.phase === 'podium') for (let i = 0; i < 2; i++) throwBit(cam[3] + (Math.random() - .5) * 13, cam[4] + 7, cam[5] + (Math.random() - .5) * 8, 2, CONFETTI[Math.floor(Math.random() * 7)], .2, 2.4, 2.2);
      if (state.bolt) flash = 1;
      flash = Math.max(0, flash - dt * 2.6);
      ambient.intensity = world.track.light[4] + (flash > 0 && Math.random() < .7 ? flash * 6 : 0);
      drawThings(state, dt);
      drawBits(dt);
      people.draw(state.runners, clock, state.team);
      renderer.render(scene, camera);
      drawLabels(state);
    },
    resize(w, h) {
      width = w;
      height = h;
      const ratio = Math.min(window.devicePixelRatio, 1.5);
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height);
      labels.width = Math.round(width * Math.min(window.devicePixelRatio, 2));
      labels.height = Math.round(height * Math.min(window.devicePixelRatio, 2));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }),
    destroy() {
      world?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
