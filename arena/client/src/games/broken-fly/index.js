import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Sim, TUNE } from './sim.js';
import { worldAt } from './worlds.js';
import { Sky, BlackHole, DebrisView, Hero, Fx } from './view.js';
import { Sound } from './audio.js';
import './style.css';

export function mount({ stage, ui }) {
  const root = document.createElement('div');
  root.className = 'bf';
  root.innerHTML = `
    <canvas></canvas>
    <div class="hud">
      <div class="worldname"><small></small><b></b></div>
      <div class="lives"></div>
      <div class="score"><b>0</b><span></span></div>
      <div class="climb"><i class="cap"></i><div class="track"><i class="mk-hole"></i><i class="mk-you"><em></em></i></div></div>
      <div class="danger">El agujero te alcanza</div>
      <div class="msg"></div>
      <div class="cross"></div>
      <div class="target"><span></span></div>
      <div class="arrow"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3 36 34 20 26 4 34Z" /></svg><span></span></div>
      <div class="gauges">
        <div class="speed"><b>0</b><small>km/h</small></div>
        <div class="col"><div class="zips"><i><u></u></i><i><u></u></i><i><u></u></i></div><div class="energy"><u></u></div></div>
      </div>
    </div>
    <div class="over" hidden>Te tragó</div>`;
  stage.append(root);
  const $ = (sel) => root.querySelector(sel);
  const canvas = $('canvas');

  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#fff', 0.0052);
  const camera = new THREE.PerspectiveCamera(75, 1, 0.3, 4000);
  const hemi = new THREE.HemisphereLight('#fff', '#888', 2.3);
  const sun = new THREE.DirectionalLight('#fff', 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -65, right: 65, top: 65, bottom: -65, near: 1, far: 260 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.12;
  scene.add(hemi, sun, sun.target);

  const sim = new Sim();
  const sky = new Sky(scene);
  const hole = new BlackHole(scene, 210, 62);
  const portal = new BlackHole(scene, 85, TUNE.portalR + 3);
  const debris = new DebrisView(scene);
  const hero = new Hero(scene);
  hero.ready.catch((error) => console.error(error));
  const fx = new Fx(scene);
  const sound = new Sound();

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }));
  composer.renderTarget1.samples = 0;
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.28, 0.5, 1.0);
  const lens = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, k: { value: 0 }, dark: { value: 0 }, iris: { value: 1 }, aspect: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float k,dark,iris,aspect; varying vec2 vUv;
      void main(){ vec2 d=vUv-.5; float r=dot(d,d); vec2 o=d*r*k;
        vec3 c=vec3(texture2D(tDiffuse,vUv-o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv+o).b);
        c*=1.-r*(.35+dark*1.6);
        if(iris<1.){ float q=length(d*vec2(aspect,1.)), e=iris*.55*length(vec2(aspect,1.));
          c=c*(1.-smoothstep(e-.02,e,q))+vec3(1.,.55,.25)*smoothstep(.05,0.,abs(q-e))*step(.001,iris)*1.4; }
        gl_FragColor=vec4(c,1.); }`,
  });
  composer.addPass(lens);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let width = 1, height = 1, quality = 1;
  function fit(w, h) {
    width = Math.max(1, w); height = Math.max(1, h);
    const ratio = Math.min(devicePixelRatio, 1.5) * quality;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(ratio);
    composer.setSize(width, height);
    bloom.setSize(width * ratio / 2, height * ratio / 2);
    lens.uniforms.aspect.value = width / height;
    camera.aspect = width / height;
    fov = camera.aspect < 0.8 ? 94 : 75;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  const el = {
    msg: $('.msg'), danger: $('.danger'), target: $('.target'), dist: $('.target span'),
    speed: $('.speed b'), score: $('.score b'), sparks: $('.score span'), energy: $('.energy'), energyBar: $('.energy u'),
    zips: [...root.querySelectorAll('.zips u')], hole: $('.mk-hole'), you: $('.mk-you'), alt: $('.mk-you em'), lives: $('.lives'),
    arrow: $('.arrow'), arrowSvg: $('.arrow svg'), arrowText: $('.arrow span'), over: $('.over'),
  };

  function dressWorld() {
    const w = sim.world;
    sky.set(w.sky);
    scene.fog.color.set(w.fog);
    hemi.color.set(w.ambientSky);
    hemi.groundColor.set(w.ambientGround);
    sun.color.set(w.light);
    hole.set(w.hole);
    portal.set(worldAt(sim.index + 1).hole);
    portal.group.position.set(0, sim.portalY, 0);
    fx.bitsMat.color.set(w.pal.base);
    sound.root = w.root;
    $('.worldname small').textContent = `Mundo ${sim.index + 1}`;
    $('.worldname b').textContent = w.title;
  }

  function message(text, big = false) {
    el.msg.textContent = text;
    el.msg.className = big ? 'msg big' : 'msg';
    void el.msg.offsetWidth;
    el.msg.classList.add('show');
  }

  let state = 'play', warp = 0, shake = 0, chain = 0, chainT = 0, clock = 0, overWait = 0;
  const keys = new Set();
  const held = (...codes) => (codes.some((code) => keys.has(code)) ? 1 : 0);
  const feet = new THREE.Vector3();
  const CLOSE = 0.2, OPEN = 0.32;
  let trans = null;
  function transition(delay, fn) { state = 'warp'; trans = { t: -delay, fn }; }
  function stepTransition(dt) {
    if (!trans) return;
    trans.t += dt;
    let iris = 1 - THREE.MathUtils.clamp(trans.t / CLOSE, 0, 1);
    if (trans.t >= CLOSE) {
      if (trans.fn) { const fn = trans.fn; trans.fn = null; trans.t = CLOSE; fn(); }
      iris = (trans.t - CLOSE) / OPEN;
      if (iris >= 1) { iris = 1; trans = null; }
    }
    lens.uniforms.iris.value = iris;
  }

  function startGame() {
    sim.halt = false;
    sim.newGame();
    dressWorld();
    off.identity();
    state = 'play';
    overWait = 0;
    el.over.hidden = true;
    sound.start();
    sound.pause(false);
    message(sim.world.title, true);
  }

  function handle(ev) {
    feet.copy(sim.pos).addScaledVector(sim.n, -0.8);
    switch (ev.t) {
      case 'jump': sound.play('jump'); fx.burst(feet, 8, '#ffffff', 7, 0.3); break;
      case 'airjump': sound.play('airjump'); hero.flip = 1; fx.burst(feet, 14, '#6ff2ff', 10, 0.3); break;
      case 'zip': sound.play('zip'); shake = 0.25; fx.burst(sim.pos, 12, '#6ff2ff', 14, 0.3); break;
      case 'nova': sound.play('nova'); shake = 1; message('Nova'); fx.burst(sim.pos, 70, '#ffcf3f', 32, 0.7); break;
      case 'deny': sound.play('deny'); break;
      case 'land':
        sound.play('land');
        shake = Math.max(shake, Math.min(0.6, ev.impact / 80));
        hero.onLand(ev.impact, ev.quality);
        fx.burst(feet, 10 + ev.impact * 0.3, sim.world.pal.base, 10, 0.4, sim.n);
        if (ev.quality === 2) {
          sound.play('perfect', sim.combo);
          message(sim.combo > 1 ? `Perfecto ×${sim.combo}` : 'Perfecto');
          fx.burst(feet, 22, '#ffcf3f', 18, 0.4, sim.n);
        }
        break;
      case 'spark':
        chain = chainT > 0 ? chain + 1 : 0;
        chainT = 1;
        sound.play('spark', chain);
        fx.burst(ev.pos, 6, '#ffe27a', 9, 0.25);
        break;
      case 'portal':
        sound.play('portal');
        warp = 1;
        hero.flip = 1;
        transition(0.3, () => { sim.nextWorld(); dressWorld(); warp = 0; off.identity(); state = 'play'; message(sim.world.title, true); });
        break;
      case 'death':
        sound.play('death');
        shake = 1;
        transition(0.05, () => {
          if (ev.over) {
            state = 'over';
            overWait = 4;
            el.over.hidden = false;
            ui.banner('Te tragó el agujero', 'flame', 3200);
            return;
          }
          sim.respawn();
          off.identity();
          state = 'play';
          message(sim.lives === 1 ? 'Última vida' : `Quedan ${sim.lives} vidas`);
        });
        break;
    }
  }

  const off = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ident = new THREE.Quaternion();
  const m4 = new THREE.Matrix4(), rt = new THREE.Vector3(), cu = new THREE.Vector3(), bk = new THREE.Vector3(), focus = new THREE.Vector3(), probe = new THREE.Vector3();
  const lift = new THREE.Vector3();
  let camDist = 9, camLift = 2.3, fov = 75;
  function viewQuat(out) {
    rt.crossVectors(sim.L, sim.U).normalize();
    cu.crossVectors(rt, sim.L);
    bk.copy(sim.L).negate();
    return out.setFromRotationMatrix(m4.makeBasis(rt, cu, bk));
  }
  function march(from, dir, d, max) {
    while (d < max) {
      const free = sim.nearestDistance(probe.copy(from).addScaledVector(dir, d)) - 0.45;
      if (free < 0.04) break;
      d += free;
    }
    return Math.min(d, max);
  }
  function moveCamera(dt, t) {
    camera.quaternion.copy(off).multiply(viewQuat(qb));
    cu.set(0, 1, 0).applyQuaternion(camera.quaternion);
    bk.set(0, 0, 1).applyQuaternion(camera.quaternion);
    lift.copy(cu).multiplyScalar(2.3).addScaledVector(sim.U, Math.max(0, sim.L.dot(sim.U)) * 1.8);
    const full = lift.length(), high = march(sim.pos, lift.divideScalar(full), 0, full);
    camLift = high < camLift ? high : camLift + (high - camLift) * (1 - Math.exp(-6 * dt));
    focus.copy(sim.pos).addScaledVector(lift, camLift);
    const speed = sim.vel.length();
    const want = march(focus, bk, 0, 7.6 + Math.min(4, speed * 0.06));
    camDist = want < camDist ? want : camDist + (want - camDist) * (1 - Math.exp(-5 * dt));
    camera.position.copy(focus).addScaledVector(bk, camDist);
    hero.root.visible = camera.position.distanceTo(sim.pos) > 2.2;
    shake = Math.max(0, shake - dt * 2.4);
    if (shake > 0) {
      const s = shake * shake * 0.7;
      camera.position.addScaledVector(cu, Math.sin(t * 71) * s).addScaledVector(rt, Math.sin(t * 57 + 2) * s);
    }
    const base = camera.aspect < 0.8 ? 94 : 72;
    const goal = base + Math.min(28, Math.max(0, speed - 18) * 0.62) + warp * 60;
    fov += (goal - fov) * (1 - Math.exp(-(warp ? 4 : 6) * dt));
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  const scr = new THREE.Vector3();
  const sparkText = () => `${sim.sparks} ${sim.sparks === 1 ? 'chispa' : 'chispas'}`;
  function guide() {
    scr.set(0, sim.portalY, 0).applyMatrix4(camera.matrixWorldInverse);
    const ahead = scr.z < 0, dx = scr.x, dy = scr.y, len = Math.hypot(dx, dy) || 1;
    scr.applyMatrix4(camera.projectionMatrix);
    let x, y, turn;
    if (ahead && Math.abs(scr.x) < 0.72 && Math.abs(scr.y) < 0.72) {
      x = scr.x * 0.5; y = -scr.y * 0.5; turn = 180;
      y -= 44 / height;
    } else {
      x = (dx / len) * 0.36; y = (-dy / len) * 0.36; turn = Math.atan2(dx, dy) * 180 / Math.PI;
    }
    el.arrow.style.visibility = state === 'play' ? 'visible' : 'hidden';
    el.arrow.style.transform = `translate(${(x + 0.5) * width}px, ${(y + 0.5) * height}px)`;
    el.arrowSvg.style.transform = `rotate(${turn}deg)`;
    el.arrowText.textContent = `${Math.round(sim.pos.distanceTo(portal.group.position))} m`;
  }
  let lastLives = -1;
  function hud(danger) {
    el.speed.textContent = Math.round(sim.vel.length() * 3.6);
    el.score.textContent = sim.score.toLocaleString('es');
    el.sparks.textContent = sparkText();
    el.zips.forEach((u, i) => {
      const v = Math.min(1, Math.max(0, sim.zips - i));
      u.style.transform = `scaleX(${v})`;
      u.style.opacity = v < 1 ? 0.45 : 1;
    });
    el.energyBar.style.transform = `scaleX(${sim.energy / 100})`;
    el.energy.classList.toggle('full', sim.energy >= 100);
    const lo = -80, pct = (y) => THREE.MathUtils.clamp((y - lo) / (sim.portalY - lo) * 100, 0, 100);
    el.hole.style.height = `${pct(sim.holeY)}%`;
    el.you.style.bottom = `${pct(sim.pos.y)}%`;
    el.alt.textContent = `${Math.max(0, Math.round(sim.portalY - sim.pos.y))} m`;
    if (lastLives !== sim.lives) {
      lastLives = sim.lives;
      el.lives.innerHTML = Array.from({ length: TUNE.lives }, (_, i) => `<i class="${i < sim.lives ? '' : 'off'}"></i>`).join('');
    }
    el.danger.classList.toggle('on', danger > 0.35);
    guide();
    const tg = sim.target;
    let vis = false;
    if (tg && !sim.zip) {
      scr.copy(tg.lp).multiplyScalar(tg.D.scale).applyQuaternion(tg.D.quat).add(tg.D.pos).project(camera);
      vis = scr.z < 1 && Math.abs(scr.x) < 1 && Math.abs(scr.y) < 1;
      el.target.style.transform = `translate(${(scr.x * 0.5 + 0.5) * width}px, ${(0.5 - scr.y * 0.5) * height}px)`;
      el.target.classList.toggle('empty', sim.zips < 1);
    }
    el.target.style.visibility = vis ? 'visible' : 'hidden';
  }

  const pointer = { x: 0, y: 0, seen: false };
  const lookBy = (dx, dy) => sim.look(THREE.MathUtils.clamp(dx, -250, 250) * 0.0022, THREE.MathUtils.clamp(dy, -250, 250) * 0.0022);
  const onMove = (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.seen = true;
    if (state !== 'play') return;
    lookBy(e.movementX, e.movementY);
  };
  const onDown = (e) => {
    if (state !== 'play') return;
    sound.start();
    if (!document.pointerLockElement) canvas.requestPointerLock?.()?.catch?.(() => {});
    if (e.button === 0) sim.input.zip = true;
    if (e.button === 2) sim.input.nova = true;
  };
  const onMenu = (e) => e.preventDefault();
  function edgeLook(dt) {
    if (state !== 'play' || document.pointerLockElement || !pointer.seen) return;
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const nx = (pointer.x - box.left) / box.width;
    const ny = (pointer.y - box.top) / box.height;
    const edge = 0.14;
    const push = (n) => (n < edge ? (n - edge) / edge : n > 1 - edge ? (n - (1 - edge)) / edge : 0);
    const lx = THREE.MathUtils.clamp(push(nx), -2.2, 2.2);
    const ly = THREE.MathUtils.clamp(push(ny), -2.2, 2.2);
    if (lx || ly) sim.look(lx * 2.6 * dt, ly * 2.1 * dt);
  }
  window.addEventListener('mousemove', onMove);
  canvas.addEventListener('mousedown', onDown);
  canvas.addEventListener('contextmenu', onMenu);

  dressWorld();
  startGame();
  fit(stage.clientWidth || 360, stage.clientHeight || 640);

  return {
    handle(actionId, event) {
      if (state === 'over') return;
      const name = event.nickname || 'Alguien';
      if (actionId === 'join' || actionId === 'chat') {
        sim.energy = Math.min(100, sim.energy + (actionId === 'join' ? 8 : 16));
        ui.feed(actionId === 'join' ? `${name} suma energía` : `${name} recarga energía`, 'zap');
      } else if (actionId === 'likes') {
        sim.zips = Math.min(TUNE.zipMax, sim.zips + 1);
        ui.feed(`${name} devuelve un gancho`, 'heart');
      } else if (actionId === 'follow') {
        if (sim.lives < TUNE.lives) sim.lives += 1;
        lastLives = -1;
        ui.feed(`${name} recupera una vida`, 'heart');
      } else if (actionId === 'gift_small') {
        sim.zips = TUNE.zipMax;
        ui.feed(`${name} recarga los ganchos`, 'gift');
      } else if (actionId === 'gift_medium') {
        sim.holeWait += 8;
        ui.banner(`${name} frena el agujero`, 'shield', 1800);
      } else if (actionId === 'gift_large') {
        sim.energy = 100;
        ui.banner(`${name} deja la Nova lista`, 'sparkles', 1800);
      }
    },
    restart() { startGame(); },
    key(code) {
      sound.start();
      if (code === 'KeyR') startGame();
      if (state !== 'play') return;
      if (code === 'Space') sim.input.jump = true;
      if (code.startsWith('Shift')) sim.input.zip = true;
      if (code === 'KeyE') sim.input.nova = true;
    },
    resize(w, h) { fit(w, h); },
    update(dt, heldKeys) {
      keys.clear();
      if (heldKeys) for (const code of heldKeys) keys.add(code);
      clock += dt;
      stepTransition(dt);
      if (state === 'over' && (overWait -= dt) <= 0) startGame();
      const I = sim.input;
      if (state === 'play') {
        I.y = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
        I.x = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
        I.jumpHeld = !!held('Space');
        I.grip = !!held('KeyC');
        edgeLook(dt);
        qa.copy(off).multiply(viewQuat(qb));
        sim.update(dt);
        off.copy(qa).multiply(viewQuat(qb).invert());
        off.slerp(ident, 1 - Math.exp(-(sim.on ? 9 : 5) * dt)).normalize();
        chainT -= dt;
      }
      for (const ev of sim.events.splice(0)) handle(ev);
      const gap = sim.pos.y - sim.holeY;
      const danger = THREE.MathUtils.clamp(1 - (gap - 12) / 50, 0, 1);
      hero.update(sim, dt, clock, false);
      if (hero.stepped && state === 'play') fx.burst(feet.copy(sim.pos).addScaledVector(sim.n, -0.9), 3, sim.world.pal.base, 4, 0.22, sim.n);
      debris.update(sim, clock);
      hero.snapToRoad(sim);
      moveCamera(dt, clock);
      fx.update(sim, camera, dt, clock);
      sky.mesh.position.copy(camera.position);
      sky.u.time.value = clock;
      hole.group.position.set(0, sim.holeY, 0);
      hole.u.time.value = clock * 1.4;
      portal.u.time.value = clock;
      sun.target.position.copy(sim.pos);
      sun.position.copy(sim.pos).add(probe.set(55, 95, 62));
      lens.uniforms.k.value = 0.004 + Math.min(0.018, sim.vel.length() * 0.0003) + warp * 0.35;
      lens.uniforms.dark.value += (danger - lens.uniforms.dark.value) * Math.min(1, dt * 5);
      hud(state === 'play' ? danger : 0);
      if (state === 'play') sound.update(sim.vel.length(), danger);
      composer.render(dt);
    },
    destroy() {
      window.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('mousedown', onDown);
      canvas.removeEventListener('contextmenu', onMenu);
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      sound.pause(true);
      renderer.dispose();
      renderer.forceContextLoss();
      root.remove();
    },
    debug: () => ({ state, lives: sim.lives, energy: sim.energy, zips: sim.zips, holeWait: sim.holeWait, y: sim.pos.y, world: sim.world.title }),
  };
}
