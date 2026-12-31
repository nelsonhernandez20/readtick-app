import * as THREE from 'three';
import './tug.css';

const TEAMS = {
  red: { name: 'ROJO', color: '#ef4444', side: -1 },
  blue: { name: 'AZUL', color: '#3b82f6', side: 1 },
};
const PULL = { likes: 2, follow: 6, gift_small: 8, gift_medium: 20, gift_large: 45 };
const WIN = 100;

export function mount({ stage, ui }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#87b8e8');
  const camera = new THREE.PerspectiveCamera(50, 1, .1, 100);
  scene.add(new THREE.HemisphereLight('#ffffff', '#46603a', 2.2));
  const sun = new THREE.DirectionalLight('#fff3d0', 1.5);
  sun.position.set(5, 12, 8);
  scene.add(sun);

  const material = (color) => new THREE.MeshStandardMaterial({ color, flatShading: true });
  const add = (geometry, color, x, y, z, parent = scene) => {
    const m = new THREE.Mesh(geometry, typeof color === 'string' ? material(color) : color);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // El campo corre en profundidad para aprovechar el formato vertical: azul al fondo
  const zone = new THREE.PlaneGeometry(14, 16).rotateX(-Math.PI / 2);
  add(zone, '#c97b6d', 0, 0, 8);
  add(zone, '#6d8bc9', 0, 0, -8);
  add(new THREE.PlaneGeometry(14, .4).rotateX(-Math.PI / 2), '#ffffff', 0, .01, 0);

  const rope = new THREE.Group();
  scene.add(rope);
  add(new THREE.CylinderGeometry(.14, .14, 17, 6).rotateX(Math.PI / 2), '#c9a227', 0, 1, 0, rope);
  add(new THREE.SphereGeometry(.45, 10, 8), '#ffd84d', 0, 1, 0, rope);

  const body = new THREE.CapsuleGeometry(.4, .7, 3, 8);
  const head = new THREE.SphereGeometry(.34, 10, 8);
  const skin = material('#f1c7a0');
  const teamMaterial = { red: material(TEAMS.red.color), blue: material(TEAMS.blue.color) };
  const pullers = { red: [], blue: [] };

  function addPuller(team) {
    const list = pullers[team];
    if (list.length >= 12) return;
    const person = new THREE.Group();
    add(body, teamMaterial[team], 0, .85, 0, person);
    add(head, skin, 0, 1.9, 0, person);
    const i = list.length;
    // Azul tira hacia el fondo (-z) y rojo hacia la cámara (+z)
    person.position.set(i % 2 ? .7 : -.7, 0, -TEAMS[team].side * (2.4 + i * .65));
    rope.add(person);
    list.push(person);
  }

  const bar = document.createElement('div');
  bar.className = 'tug-hud';
  bar.innerHTML = '<div class="score"><span class="red"></span><span class="blue"></span></div><div class="meter"><i></i></div><div class="crew"><span class="red-count"></span><span class="blue-count"></span></div><p>Escribe <b class="red">rojo</b> o <b class="blue">azul</b></p>';
  stage.append(renderer.domElement, bar);

  const score = { red: 0, blue: 0 };
  const members = new Map();
  let position = 0; // -100 gana rojo, +100 gana azul
  let shown = 0;
  let pause = 0;
  let time = 0;
  let totals = new Map();

  function teamOf(uniqueId) {
    if (!members.has(uniqueId)) {
      const hash = [...uniqueId].reduce((a, c) => a + c.charCodeAt(0), 0);
      members.set(uniqueId, hash % 2 ? 'blue' : 'red');
    }
    return members.get(uniqueId);
  }

  function drawScore() {
    bar.querySelector('.score .red').textContent = `ROJO ${score.red}`;
    bar.querySelector('.score .blue').textContent = `${score.blue} AZUL`;
    const count = (team) => [...members.values()].filter((side) => side === team).length;
    bar.querySelector('.red-count').textContent = `${count('red')} en rojo`;
    bar.querySelector('.blue-count').textContent = `${count('blue')} en azul`;
  }

  function newRound() {
    position = 0;
    pause = 0;
    totals = new Map();
    for (const team of ['red', 'blue']) {
      for (const person of pullers[team]) rope.remove(person);
      pullers[team] = [];
      for (let i = 0; i < 3; i++) addPuller(team);
    }
  }

  function pull(event, amount) {
    if (pause > 0) return;
    const team = teamOf(event.uniqueId);
    position += TEAMS[team].side * amount;
    const key = `${team}|${event.nickname}`;
    totals.set(key, (totals.get(key) || 0) + amount);
    if (Math.abs(position) < WIN) return;
    position = Math.sign(position) * WIN;
    score[team]++;
    drawScore();
    const [best] = [...totals].filter(([k]) => k.startsWith(team)).sort((a, b) => b[1] - a[1]);
    ui.flash();
    ui.banner(`¡Gana ${TEAMS[team].name}! MVP: ${best[0].split('|')[1]}`, 'trophy', 4000);
    pause = 4;
  }

  newRound();
  drawScore();

  return {
    handle(actionId, event) {
      if (actionId === 'chat') {
        const word = event.text.toLowerCase();
        const team = /\brojo\b/.test(word) ? 'red' : /\bazul\b/.test(word) ? 'blue' : null;
        if (team && members.get(event.uniqueId) !== team) {
          members.set(event.uniqueId, team);
          addPuller(team);
          drawScore();
          ui.feed(`${event.nickname} se une a ${TEAMS[team].name}`);
        }
        return;
      }
      const team = teamOf(event.uniqueId);
      if (actionId === 'join') {
        addPuller(team);
        drawScore();
        ui.feed(`${event.nickname} tira con ${TEAMS[team].name}`, 'hand');
        return;
      }
      if (actionId.startsWith('gift_')) ui.feed(`${event.nickname} impulsa a ${TEAMS[team].name}`, 'gift');
      pull(event, PULL[actionId]);
    },
    restart() {
      score.red = score.blue = 0;
      drawScore();
      newRound();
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
      if (pause > 0 && (pause -= dt) <= 0) newRound();
      this.updateBroadcast(dt);
      bar.querySelector('.meter i').style.left = `${50 + (shown / WIN) * 50}%`;
    },
    exportSync: () => ({ position, red: pullers.red.length, blue: pullers.blue.length }),
    importSync(snap) {
      position = Number(snap.position) || 0;
      for (const team of ['red', 'blue']) {
        const count = Math.min(12, Number(snap[team]) || 0);
        while (pullers[team].length > count) rope.remove(pullers[team].pop());
        while (pullers[team].length < count) addPuller(team);
      }
    },
    /** Solo dibuja: en Studio las reglas las lleva el panel. */
    updateBroadcast(dt) {
      time += dt;
      shown += (position - shown) * Math.min(1, dt * 5);
      rope.position.z = -(shown / WIN) * 7;
      for (const team of ['red', 'blue']) {
        pullers[team].forEach((p, i) => (p.rotation.x = -TEAMS[team].side * (.25 + Math.sin(time * 6 + i) * .08)));
      }
      camera.position.set(9, 13, 17);
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    },
    destroy() {
      renderer.dispose();
      renderer.forceContextLoss();
    },
    debug: () => ({ get position() { return position; }, score }),
  };
}
