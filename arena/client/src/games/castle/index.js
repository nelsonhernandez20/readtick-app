import * as THREE from 'three';
import { createWorld } from './world.js';
import { createEffects } from './effects.js';
import { createGame } from './game.js';
import { hydrateIcons } from '../../icons.js';
import './castle.css';

function hudElement() {
  const root = document.createElement('div');
  root.innerHTML = `
    <div class="castle-hud">
      <div class="bar"><div class="fill"></div><span class="hp"></span></div>
      <div class="stats"><span><i data-icon="coins"></i> <b class="coins">0</b></span><span><i data-icon="angry"></i> <b class="goblins">0</b></span><span class="chaos" hidden><i data-icon="flame"></i> Caos</span></div>
    </div>
    <div class="castle-over" hidden><h1>¡Has caído!</h1><p class="final"></p><p class="countdown"></p></div>`;
  hydrateIcons(root);
  return root;
}

export function mount({ stage, ui }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const canvas = renderer.domElement;
  const hud = hudElement();
  stage.append(canvas, hud);
  const $ = (name) => hud.querySelector(`.${name}`);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, .1, 200);
  const world = createWorld(scene);
  const effects = createEffects(scene);

  let game;
  let countdown;
  let time = 0;
  game = createGame({
    scene, world, effects,
    ui: {
      ...ui,
      hud({ hp, coins, goblins, chaos }) {
        $('fill').style.width = `${hp}%`;
        $('hp').textContent = `${hp} / 100`;
        $('coins').textContent = coins;
        $('goblins').textContent = goblins;
        $('chaos').hidden = !chaos;
      },
      /** `coins` = null oculta la pantalla. Reinicia sola para no parar el directo. */
      gameOver(coins) {
        clearInterval(countdown);
        $('castle-over').hidden = coins === null;
        if (coins === null) return;
        $('final').textContent = `Recogiste ${coins} monedas`;
        let left = 10;
        const tick = () => {
          $('countdown').textContent = `Nueva partida en ${left} s`;
          if (left-- <= 0) game.reset();
        };
        tick();
        countdown = setInterval(tick, 1000);
      },
    },
  });

  // Clic (o toque): espadazo hacia ese punto
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1);
  const aim = new THREE.Vector3();
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2);
    raycaster.setFromCamera(pointer, camera);
    game.attack(raycaster.ray.intersectPlane(ground, aim));
  });

  // Cámara inclinada en tercera persona; se aleja en formato vertical
  const offset = new THREE.Vector3(0, 17, 15);
  const focus = new THREE.Vector3();

  return {
    handle: (actionId, event) => game.handle(actionId, event),
    restart: () => game.reset(),
    key(code) {
      if (code === 'Space') game.jump();
      if (code === 'KeyR') game.reset();
    },
    resize(width, height) {
      renderer.setSize(width, height, false);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      offset.set(0, 17, 15).multiplyScalar(Math.max(1, Math.min(1.7, 1.2 / camera.aspect)));
    },
    renderFrame(dt) {
      time += dt;
      world.update(time);
      effects.update(dt);
      focus.lerp(game.player.position, 1 - Math.exp(-6 * dt)).setY(0);
      camera.position.copy(focus).add(offset);
      camera.lookAt(focus.x, 0, focus.z - 2);
      renderer.render(scene, camera);
    },
    update(dt, keys) {
      const axis = (positive, negative) => Number(positive.some((k) => keys.has(k))) - Number(negative.some((k) => keys.has(k)));
      game.update(dt, {
        x: axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']),
        z: axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']),
      });
      this.renderFrame(dt);
    },
    /** TikTok Studio (view=1): solo dibuja; la lógica viene del panel por sync. */
    updateBroadcast(dt) {
      game.updateBroadcastVisuals(dt);
      this.renderFrame(dt);
    },
    destroy() {
      clearInterval(countdown);
      renderer.dispose();
      renderer.forceContextLoss();
    },
    exportSync: () => game.exportSync(),
    importSync: (snap) => game.importSync(snap),
    debug: () => game,
  };
}
