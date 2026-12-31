import * as THREE from 'three';
import './arena.css';

const MAX = 14;
const START_RADIUS = 6.2;
const END_RADIUS = 2.5;
const ROUND = 38;
const LOBBY = 7;
const COLORS = ['#f97316', '#38bdf8', '#a78bfa', '#34d399', '#f472b6', '#facc15', '#fb7185', '#818cf8'];

const material = (color) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: .55 });

function nameTag(name, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const g = canvas.getContext('2d');
  const label = String(name).slice(0, 14);
  g.font = 'bold 48px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 10;
  g.strokeStyle = '#140d1c';
  g.strokeText(label, 256, 48, 480);
  g.fillStyle = color;
  g.fillText(label, 256, 48, 480);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.scale.set(2.4, .48, 1);
  sprite.position.y = 1.55;
  sprite.renderOrder = 10;
  return sprite;
}

export function mount({ stage, ui }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#12081c');
  scene.fog = new THREE.Fog('#12081c', 16, 34);
  const camera = new THREE.PerspectiveCamera(48, 1, .1, 60);
  scene.add(new THREE.HemisphereLight('#ffe7c2', '#2a1848', 1.6));
  const sun = new THREE.DirectionalLight('#fff1d6', 1.7);
  sun.position.set(6, 14, 8);
  scene.add(sun);

  const add = (geometry, color, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, typeof color === 'string' ? material(color) : color);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  };

  add(new THREE.CircleGeometry(16, 40).rotateX(-Math.PI / 2), '#1b1030', 0, -.08, 0);
  const floor = add(new THREE.CylinderGeometry(START_RADIUS, START_RADIUS + .15, .42, 48), '#3b2a22', 0, 0, 0);
  const rim = add(new THREE.TorusGeometry(START_RADIUS, .12, 8, 48).rotateX(Math.PI / 2), '#f59e0b', 0, .24, 0);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    add(new THREE.CylinderGeometry(.28, .34, 2.4, 6), '#4c3a67', Math.cos(angle) * 8.4, 1.1, Math.sin(angle) * 8.4);
    add(new THREE.SphereGeometry(.22, 8, 6), '#fbbf24', Math.cos(angle) * 8.4, 2.45, Math.sin(angle) * 8.4);
  }

  const hud = document.createElement('div');
  hud.className = 'arena-hud';
  hud.innerHTML = '<h2>COLISEO</h2><p class="meta"></p><div class="ring"><i></i></div><ol></ol>';
  stage.append(renderer.domElement, hud);
  const meta = hud.querySelector('.meta');
  const ring = hud.querySelector('.ring i');
  const board = hud.querySelector('ol');

  const wins = new Map();
  const fighters = [];
  let phase = 'lobby';
  let lobby = LOBBY;
  let clock = ROUND;
  let pause = 0;
  let radius = START_RADIUS;
  let time = 0;

  const alive = () => fighters.filter((f) => f.alive && !f.falling);

  function paintBoard() {
    const top = [...wins.values()].sort((a, b) => b.wins - a.wins).slice(0, 3);
    board.replaceChildren(...top.map((row, i) => {
      const li = document.createElement('li');
      li.textContent = `${i + 1}. ${row.nickname} · ${row.wins}`;
      return li;
    }));
  }

  function clearFighters() {
    for (const fighter of fighters) {
      scene.remove(fighter.mesh);
      fighter.mesh.traverse((node) => {
        node.geometry?.dispose();
        if (node.material?.map) node.material.map.dispose();
        node.material?.dispose();
      });
    }
    fighters.length = 0;
  }

  function spawn(uniqueId, nickname, bot = false) {
    if (fighters.some((f) => f.uniqueId === uniqueId) || fighters.length >= MAX) {
      return fighters.find((f) => f.uniqueId === uniqueId) || null;
    }
    const color = COLORS[fighters.length % COLORS.length];
    const mesh = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(.46, 14, 10), material(color));
    body.position.y = .46;
    const head = new THREE.Mesh(new THREE.SphereGeometry(.28, 12, 8), material('#f6d7b0'));
    head.position.y = 1.02;
    const shield = new THREE.Mesh(new THREE.TorusGeometry(.62, .05, 8, 20).rotateX(Math.PI / 2), material('#fde68a'));
    shield.position.y = .2;
    shield.visible = false;
    mesh.add(body, head, shield, nameTag(nickname, color));
    const angle = fighters.length * 2.4;
    mesh.position.set(Math.cos(angle) * 2.6, 0, Math.sin(angle) * 2.6);
    scene.add(mesh);
    const fighter = {
      uniqueId, nickname, bot, mesh, body, shield,
      vx: 0, vz: 0, radius: .46, alive: true, falling: 0, guard: 0, color,
    };
    fighters.push(fighter);
    return fighter;
  }

  function fillBots() {
    let n = 1;
    while (fighters.length < 5) spawn(`bot-${n}`, `Casa ${n++}`, true);
  }

  function startRound() {
    fillBots();
    phase = 'play';
    clock = ROUND;
    radius = START_RADIUS;
    fighters.forEach((fighter, i) => {
      const angle = (i / fighters.length) * Math.PI * 2;
      fighter.alive = true;
      fighter.falling = 0;
      fighter.guard = 0;
      fighter.radius = .46;
      fighter.vx = fighter.vz = 0;
      fighter.mesh.position.set(Math.cos(angle) * 2.2, 0, Math.sin(angle) * 2.2);
      fighter.mesh.scale.setScalar(1);
      fighter.mesh.visible = true;
      fighter.shield.visible = false;
    });
    ui.banner('¡Empieza el coliseo!', 'orbit', 2200);
  }

  function finish() {
    const left = alive();
    phase = 'end';
    pause = 4.5;
    if (left[0]) {
      const row = wins.get(left[0].uniqueId) || { nickname: left[0].nickname, wins: 0 };
      if (!left[0].bot) row.wins += 1;
      row.nickname = left[0].nickname;
      wins.set(left[0].uniqueId, row);
      paintBoard();
      ui.flash();
      ui.banner(`${left[0].nickname} gana el coliseo`, 'trophy', 4000);
    } else {
      ui.banner('Nadie se quedó en la plataforma', 'orbit', 3200);
    }
  }

  function grow(fighter, amount) {
    fighter.radius = Math.min(1.05, fighter.radius + amount);
    fighter.mesh.scale.setScalar(fighter.radius / .46);
  }

  function nearest(fighter) {
    let best = null;
    let dist = Infinity;
    for (const other of alive()) {
      if (other === fighter) continue;
      const d = Math.hypot(other.mesh.position.x - fighter.mesh.position.x, other.mesh.position.z - fighter.mesh.position.z);
      if (d < dist) { dist = d; best = other; }
    }
    return best;
  }

  function actor(event) {
    return spawn(event.uniqueId, event.nickname) || fighters.find((f) => f.uniqueId === event.uniqueId);
  }

  function hudText() {
    if (phase === 'lobby') meta.textContent = `Entran ${fighters.filter((f) => !f.bot).length} · empieza en ${Math.ceil(lobby)} s`;
    else if (phase === 'play') meta.textContent = `Quedan ${alive().length} · la plataforma se cierra`;
    else meta.textContent = 'Siguiente ronda en un momento';
    const span = phase === 'play' ? Math.max(0, clock / ROUND) : 1;
    ring.style.width = `${span * 100}%`;
  }

  function render() {
    camera.position.set(Math.sin(time * .1) * .4, 12.2, 12.6);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }

  paintBoard();
  hudText();

  return {
    handle(actionId, event) {
      if (phase === 'end') return;
      const fighter = actor(event);
      if (!fighter || !fighter.alive || fighter.falling) return;
      if (actionId === 'join') {
        ui.feed(`${event.nickname} entra al coliseo`, 'hand');
        return;
      }
      if (actionId === 'chat') {
        const len = Math.hypot(fighter.mesh.position.x, fighter.mesh.position.z) || 1;
        fighter.vx -= (fighter.mesh.position.x / len) * 1.6;
        fighter.vz -= (fighter.mesh.position.z / len) * 1.6;
        return;
      }
      if (phase !== 'play') return;
      if (actionId === 'likes') grow(fighter, .05);
      else if (actionId === 'follow') {
        fighter.guard = 6;
        fighter.shield.visible = true;
        ui.feed(`${event.nickname} activa el escudo`, 'shield');
      } else if (actionId === 'gift_small') {
        grow(fighter, .16);
        for (const other of alive()) {
          if (other === fighter) continue;
          const dx = other.mesh.position.x - fighter.mesh.position.x;
          const dz = other.mesh.position.z - fighter.mesh.position.z;
          const d = Math.hypot(dx, dz) || 1;
          if (d < 2.2) { other.vx += (dx / d) * 3.2; other.vz += (dz / d) * 3.2; }
        }
        ui.feed(`${event.nickname} crece y empuja`, 'gift');
      } else if (actionId === 'gift_medium') {
        const target = nearest(fighter);
        if (target) {
          const dx = target.mesh.position.x - fighter.mesh.position.x;
          const dz = target.mesh.position.z - fighter.mesh.position.z;
          const d = Math.hypot(dx, dz) || 1;
          fighter.vx += (dx / d) * 8;
          fighter.vz += (dz / d) * 8;
          target.vx += (dx / d) * 5;
          target.vz += (dz / d) * 5;
        }
        ui.feed(`${event.nickname} embiste`, 'zap');
      } else if (actionId === 'gift_large') {
        for (const other of alive()) {
          if (other === fighter || other.guard > 0) continue;
          const dx = other.mesh.position.x - fighter.mesh.position.x;
          const dz = other.mesh.position.z - fighter.mesh.position.z;
          const d = Math.hypot(dx, dz) || 1;
          other.vx += (dx / d) * 7.5;
          other.vz += (dz / d) * 7.5;
        }
        ui.banner(`${event.nickname} lanza una onda`, 'sparkles', 1800);
      }
    },
    restart() {
      wins.clear();
      paintBoard();
      clearFighters();
      phase = 'lobby';
      lobby = LOBBY;
      pause = 0;
      radius = START_RADIUS;
      hudText();
    },
    key(code) {
      if (code === 'KeyR') this.restart();
    },
    resize(width, height) {
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    update(dt) {
      time += dt;
      if (phase === 'lobby') {
        lobby -= dt;
        if (lobby <= 0 || fighters.filter((f) => !f.bot).length >= 2) startRound();
      } else if (phase === 'end') {
        if ((pause -= dt) <= 0) {
          clearFighters();
          phase = 'lobby';
          lobby = LOBBY;
          radius = START_RADIUS;
        }
      } else if (phase === 'play') {
        clock -= dt;
        radius = END_RADIUS + (START_RADIUS - END_RADIUS) * Math.max(0, clock / ROUND);
        floor.scale.set(radius / START_RADIUS, 1, radius / START_RADIUS);
        rim.scale.set(radius / START_RADIUS, radius / START_RADIUS, 1);

        for (const fighter of fighters) {
          if (!fighter.alive) continue;
          if (fighter.falling > 0) {
            fighter.falling -= dt;
            fighter.mesh.position.y -= dt * 4.5;
            if (fighter.falling <= 0) fighter.alive = false;
            continue;
          }
          if (fighter.guard > 0 && (fighter.guard -= dt) <= 0) fighter.shield.visible = false;
          const wobble = fighter.bot ? 1.3 : .7;
          fighter.vx += Math.sin(time * 1.7 + fighter.mesh.position.x) * wobble * dt;
          fighter.vz += Math.cos(time * 1.4 + fighter.mesh.position.z) * wobble * dt;
          const damp = Math.pow(.08, dt);
          fighter.vx *= damp;
          fighter.vz *= damp;
          fighter.mesh.position.x += fighter.vx * dt;
          fighter.mesh.position.z += fighter.vz * dt;
          fighter.mesh.rotation.y = Math.atan2(fighter.vx, fighter.vz);
          fighter.body.position.y = .46 + Math.abs(Math.sin(time * 8 + fighter.mesh.position.x)) * .08;
        }

        const live = alive();
        for (let i = 0; i < live.length; i++) {
          for (let j = i + 1; j < live.length; j++) {
            const a = live[i];
            const b = live[j];
            const dx = b.mesh.position.x - a.mesh.position.x;
            const dz = b.mesh.position.z - a.mesh.position.z;
            const dist = Math.hypot(dx, dz) || .001;
            const min = a.radius + b.radius;
            if (dist >= min) continue;
            const nx = dx / dist;
            const nz = dz / dist;
            const push = (min - dist) / 2;
            a.mesh.position.x -= nx * push;
            a.mesh.position.z -= nz * push;
            b.mesh.position.x += nx * push;
            b.mesh.position.z += nz * push;
            const massA = a.radius * a.radius;
            const massB = b.radius * b.radius;
            const impact = ((b.vx - a.vx) * nx + (b.vz - a.vz) * nz) * .65;
            a.vx += nx * impact * (massB / (massA + massB));
            a.vz += nz * impact * (massB / (massA + massB));
            b.vx -= nx * impact * (massA / (massA + massB));
            b.vz -= nz * impact * (massA / (massA + massB));
          }
        }

        for (const fighter of live) {
          const dist = Math.hypot(fighter.mesh.position.x, fighter.mesh.position.z);
          if (dist <= radius - fighter.radius * .35) continue;
          if (fighter.guard > 0) {
            const pull = (radius - fighter.radius) / (dist || 1);
            fighter.mesh.position.x *= pull;
            fighter.mesh.position.z *= pull;
            fighter.vx *= -.2;
            fighter.vz *= -.2;
            continue;
          }
          fighter.falling = .7;
          fighter.mesh.visible = false;
          ui.feed(`${fighter.nickname} cae del coliseo`, 'flame');
        }

        if (alive().length <= 1 || clock <= -2) finish();
      }

      hudText();
      render();
    },
    exportSync: () => ({
      floor: floor.scale.x,
      fighters: fighters.map((f) => ({
        id: f.uniqueId, name: f.nickname, x: f.mesh.position.x, y: f.mesh.position.y, z: f.mesh.position.z,
        ry: f.mesh.rotation.y, scale: f.mesh.scale.x, visible: f.mesh.visible, shield: f.shield.visible,
      })),
    }),
    importSync(snap) {
      const list = (snap.fighters || []).slice(0, MAX);
      if (fighters.some((f, i) => f.uniqueId !== list[i]?.id)) clearFighters(); // ronda nueva
      list.forEach((s, i) => {
        const f = fighters[i] || spawn(s.id, s.name);
        const far = !f.target || Math.hypot(s.x - f.mesh.position.x, s.z - f.mesh.position.z) > 2;
        f.target = s;
        if (far) f.mesh.position.set(s.x, s.y, s.z);
        f.mesh.rotation.y = s.ry;
        f.mesh.scale.setScalar(s.scale);
        f.mesh.visible = s.visible;
        f.shield.visible = s.shield;
      });
      floor.scale.set(snap.floor, 1, snap.floor);
      rim.scale.set(snap.floor, snap.floor, 1);
    },
    /** Solo dibuja: en Studio las reglas las lleva el panel. */
    updateBroadcast(dt) {
      time += dt;
      const ease = 1 - Math.exp(-14 * dt);
      for (const f of fighters) {
        if (f.target) f.mesh.position.lerp(f.target, ease);
        f.body.position.y = .46 + Math.abs(Math.sin(time * 8 + f.mesh.position.x)) * .08;
      }
      render();
    },
    destroy() {
      clearFighters();
      renderer.dispose();
      renderer.forceContextLoss();
    },
    debug: () => ({ phase, radius, alive: alive().length, fighters: fighters.map((f) => f.nickname) }),
  };
}
