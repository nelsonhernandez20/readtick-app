import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { R } from './sim.js';

const { Vector3, Quaternion, Color } = THREE;
const NOISE = /* glsl */`
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0.,a=.5; for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.03+7.1; a*=.5; } return v; }`;

// ---------- Cielo ----------
export class Sky {
  constructor(scene) {
    this.u = { top: { value: new Color() }, mid: { value: new Color() }, bottom: { value: new Color() }, sun: { value: new Color() }, cloud: { value: new Color() }, stars: { value: 0 }, time: { value: 0 }, sunDir: { value: new Vector3(0.6, 0.35, 0.7).normalize() } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 24), new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.BackSide, depthWrite: false, fog: false,
      // Al fondo del todo y dibujado al final: solo se calcula donde no hay nada delante.
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=vec4(p.xy,p.w*.999999,p.w); }',
      fragmentShader: `${NOISE}
        uniform vec3 top,mid,bottom,sun,cloud,sunDir; uniform float stars,time; varying vec3 vD;
        void main(){
          vec3 d=normalize(vD);
          vec3 c=mix(mid,top,smoothstep(0.,.75,d.y)); c=mix(c,bottom,smoothstep(0.02,-.7,d.y));
          vec2 p=d.xz/(abs(d.y)+.32);
          float s=dot(d,sunDir);
          c+=sun*(.22*pow(max(s,0.),14.)); c=mix(c,sun*1.25,smoothstep(.9925,.9935,s));
          float n=fbm(p*2.1+vec2(time*.012,0.)+fbm(p*3.)*.6);
          float k=smoothstep(.5,.53,n)*.42+smoothstep(.62,.65,n)*.4;
          c=mix(c,cloud,k*(.75-.45*abs(d.y))*(1.-stars*.65));
          if(stars>0.){ vec2 g=vec2(atan(d.z,d.x)*60.,d.y*70.); vec2 id=floor(g); float h=hash(id);
            float st=smoothstep(.16,.0,length(fract(g)-.5))*step(.93,h)*(.6+.4*sin(time*2.+h*90.)); c+=st*stars*1.3; }
          gl_FragColor=vec4(c,1.);
        }`,
    }));
    this.mesh.renderOrder = 10; this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  set(s) { for (const k of ['top', 'mid', 'bottom', 'sun', 'cloud']) this.u[k].value.set(s[k]); this.u.stars.value = s.stars; }
}

// ---------- Agujero negro: disco de acreción + esfera de sombra ----------
export class BlackHole {
  constructor(scene, radius, core) {
    this.u = { c1: { value: new Color() }, c2: { value: new Color() }, time: { value: 0 }, core: { value: core / radius } };
    this.group = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec2 vP; void main(){ vP=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `${NOISE}
        uniform vec3 c1,c2; uniform float time,core; varying vec2 vP;
        void main(){
          float r=length(vP); if(r>1.) discard;
          float a=atan(vP.y,vP.x)+2.6*log(r+.02)+time*.55/(r+.25);
          vec2 sw=vec2(cos(a),sin(a));
          float n=fbm(sw*2.6+vec2(r*7.-time*.25,r*3.));
          float arms=.5+.5*sin(a*3.+n*5.);
          float f=smoothstep(1.,core,r);
          float rk=(r-core*1.07)/(core*.09); float ring=.8*exp(-rk*rk);
          vec3 col=mix(c1*.55,c1*1.3,smoothstep(.3,.65,n)); col=mix(col,c2*1.5,smoothstep(.55,.95,arms*n*1.7)*f);
          col+=c2*ring*2.6;
          float al=clamp(f*(.35+.85*smoothstep(.25,.7,n+arms*.25)),0.,1.);
          float hole=smoothstep(core*1.0,core*.93,r);
          col=mix(col,vec3(0.),hole); al=max(max(al,hole),ring);
          gl_FragColor=vec4(col,al*smoothstep(1.,.82,r));
        }`,
    }));
    disc.rotation.x = -Math.PI / 2; disc.renderOrder = 1;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(core * 0.9, 40, 24), new THREE.ShaderMaterial({
      uniforms: this.u, fog: false,
      vertexShader: 'varying float vF; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); vF=1.-abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz))); gl_Position=projectionMatrix*m; }',
      fragmentShader: 'uniform vec3 c1,c2; varying float vF; void main(){ gl_FragColor=vec4(mix(c1*.9,c2*2.,vF)*pow(clamp(vF,0.,1.),6.),1.); }',
    }));
    ball.scale.y = 0.55;
    this.group.add(disc, ball);
    scene.add(this.group);
  }
  set(cols) { this.u.c1.value.set(cols[0]); this.u.c2.value.set(cols[1]); }
}

// ---------- Escombros ----------
export class DebrisView {
  constructor(scene) {
    this.scene = scene; this.slots = [];
    const g = new THREE.DataTexture(new Uint8Array([95, 165, 225, 255]), 4, 1, THREE.RedFormat);
    g.minFilter = g.magFilter = THREE.NearestFilter; g.needsUpdate = true;
    this.grad = g;
    this.lit = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: g, side: THREE.DoubleSide });
    this.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.sparks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.55), new THREE.MeshBasicMaterial({ color: new Color('#ffe27a').multiplyScalar(1.7) }), 600);
    this.sparks.frustumCulled = false;
    scene.add(this.sparks);
    this.m = new THREE.Matrix4(); this.q = new Quaternion(); this.p = new Vector3(); this.s = new Vector3();
  }
  update(sim, t) {
    let k = 0;
    for (let i = 0; i < Math.max(sim.debris.length, this.slots.length); i++) {
      const D = sim.debris[i];
      let S = this.slots[i];
      if (!S) {
        S = this.slots[i] = { mesh: new THREE.Mesh(undefined, this.lit), glow: new THREE.Mesh(undefined, this.glow), pf: null };
        S.mesh.castShadow = S.mesh.receiveShadow = true;
        S.mesh.add(S.glow); this.scene.add(S.mesh);
      }
      S.mesh.visible = !!D && D.active;
      if (!S.mesh.visible) continue;
      if (S.pf !== D.prefab) {
        S.pf = D.prefab; S.mesh.geometry = D.prefab.lit; S.glow.visible = !!D.prefab.glow;
        if (D.prefab.glow) S.glow.geometry = D.prefab.glow;
      }
      S.mesh.position.copy(D.pos); S.mesh.quaternion.copy(D.quat); S.mesh.scale.setScalar(D.scale);
      for (const sp of D.sparks) {
        if (sp.got || k >= 600) continue;
        this.p.copy(sp.lp).multiplyScalar(D.scale).applyQuaternion(D.quat).add(D.pos);
        this.q.setFromAxisAngle(this.s.set(0, 1, 0), t * 3 + k);
        this.m.compose(this.p, this.q, this.s.setScalar(D.scale)); this.sparks.setMatrixAt(k++, this.m);
      }
    }
    this.sparks.count = k; this.sparks.instanceMatrix.needsUpdate = true;
  }
}

// ---------- Personaje (Mixamo FBX; huesos distintos a boti.glb) ----------
const HERO_FBX = {
  run: '/arena/broken-fly/models/Run.fbx',
  fastRun: '/arena/broken-fly/models/Fast%20Run.fbx',
  fall: '/arena/broken-fly/models/Falling.fbx',
  fallIdle: '/arena/broken-fly/models/Falling%20Idle.fbx',
  jump: '/arena/broken-fly/models/Injured%20Standing%20Jump.fbx',
  land: '/arena/broken-fly/models/Hard%20Landing.fbx',
};
const RUN_CUTOFF = 26; // m/s tangencial ~94 km/h → Fast Run
const IDLE_SPEED = 2.2;
const IDLE_POSE_TIME = 0.11; // fotograma de Run con los pies en el suelo (evita la T)
const TARGET_H = 2.15;
const fbxLoader = new FBXLoader();
const loadFbx = (url) => new Promise((ok, no) => fbxLoader.load(url, ok, undefined, no));
const pickClip = (anims) => (anims.find((a) => a.name === 'mixamo.com') || anims[0]).clone();

export class Hero {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.spin = new THREE.Group();
    this.rig = new THREE.Group();
    this.root.add(this.spin);
    this.spin.add(this.rig);
    scene.add(this.root);
    this.up = new Vector3(0, 1, 0); this.fwd = new Vector3(0, 0, 1); this.flip = 0;
    this.ray = new THREE.Raycaster();
    this.footLift = 0.12;
    this.v1 = new Vector3(); this.v2 = new Vector3(); this.m = new THREE.Matrix4(); this.q = new Quaternion();
    this.animState = 'idle'; this.loaded = false; this.lastStep = 0; this.stepped = false;
    this.landUntil = 0; this.hSpeed = 0; this.idlePose = false;
    this.ready = this.load();
  }

  async load() {
    const runRoot = await loadFbx(HERO_FBX.run);
    const model = runRoot;
    model.rotation.y = 0;
    this.rig.add(model);
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true;
        o.frustumCulled = false;
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    const h = box.getSize(new THREE.Vector3()).y || 180;
    const s = TARGET_H / h;
    this.rig.scale.setScalar(s);
    this.rig.updateMatrixWorld(true);
    box.setFromObject(this.rig);
    this.rig.position.y = -box.min.y;
    const clips = {
      run: pickClip(runRoot.animations),
      fastRun: pickClip((await loadFbx(HERO_FBX.fastRun)).animations),
      fall: pickClip((await loadFbx(HERO_FBX.fall)).animations),
      fallIdle: pickClip((await loadFbx(HERO_FBX.fallIdle)).animations),
      jump: pickClip((await loadFbx(HERO_FBX.jump)).animations),
      land: pickClip((await loadFbx(HERO_FBX.land)).animations),
    };
    for (const k of Object.keys(clips)) clips[k].name = k;

    this.mixer = new THREE.AnimationMixer(model);
    this.actions = {};
    const loop = new Set(['run', 'fastRun', 'fall', 'fallIdle']);
    for (const [k, clip] of Object.entries(clips)) {
      const act = this.mixer.clipAction(clip);
      if (loop.has(k)) act.setLoop(THREE.LoopRepeat);
      else { act.setLoop(THREE.LoopOnce); act.clampWhenFinished = true; }
      this.actions[k] = act;
      act.stop();
    }
    this.landDur = clips.land.duration;
    this.mixer.addEventListener('finished', (e) => {
      if (e.action === this.actions.jump) this.fadeTo('fall', 0.12);
      if (e.action === this.actions.land) { this.landUntil = 0; this.enterIdle(0.15); }
    });
    this.loaded = true;
    this.enterIdle(0);
    this.plantFeet();
  }

  plantFeet() {
    const pos = this.root.position.clone();
    const quat = this.root.quaternion.clone();
    this.root.position.set(0, 0, 0);
    this.root.quaternion.identity();
    this.root.updateMatrixWorld(true);
    let min = Infinity;
    const v = new Vector3();
    this.root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.skeleton.update();
      const attr = o.geometry.attributes.position;
      for (let i = 0; i < attr.count; i++) {
        o.getVertexPosition(i, v);
        o.localToWorld(v);
        if (v.y < min) min = v.y;
      }
    });
    if (min < Infinity) this.rig.position.y -= min;
    this.root.position.copy(pos);
    this.root.quaternion.copy(quat);
    this.footLift = 0.12;
  }

  lowestFoot(n) {
    this.root.updateMatrixWorld(true);
    let min = Infinity;
    const v = new Vector3();
    this.root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.skeleton.update();
      const attr = o.geometry.attributes.position;
      for (let i = 0; i < attr.count; i += 2) {
        o.getVertexPosition(i, v);
        o.localToWorld(v);
        const h = v.dot(n);
        if (h < min) min = h;
      }
    });
    return min;
  }

  snapToRoad(sim) {
    if (!this.loaded || !sim.on) return;
    const n = sim.n;
    this.ray.ray.origin.copy(sim.pos).addScaledVector(n, 4);
    this.ray.ray.direction.copy(n).negate();
    this.ray.far = 10;
    this.ray.near = 0;
    const hits = this.ray.intersectObject(this.scene, true);
    let surface = null;
    for (const hit of hits) {
      let node = hit.object, hero = false;
      while (node) { if (node === this.root) { hero = true; break; } node = node.parent; }
      if (hero || !hit.face || !hit.object.visible) continue;
      const facing = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).dot(n);
      if (facing < 0.35) continue;
      surface = hit.point.dot(n);
      break;
    }
    if (surface == null) return;
    const low = this.lowestFoot(n);
    if (!Number.isFinite(low)) return;
    const delta = surface + 0.04 - low;
    if (delta > 0.01 && delta < 2.4) this.root.position.addScaledVector(n, delta);
  }

  enterIdle(dur = 0.12) {
    if (!this.actions?.run) return;
    for (const [k, act] of Object.entries(this.actions)) {
      if (k === 'run') continue;
      if (act.isRunning()) act.fadeOut(dur);
    }
    const a = this.actions.run;
    a.paused = false;
    a.reset().setEffectiveWeight(1).fadeIn(dur).play();
    a.time = IDLE_POSE_TIME;
    a.paused = true;
    a.setEffectiveTimeScale(0);
    this.idlePose = true;
    this.animState = 'idle';
    this.mixer.update(0);
  }

  stopLoco(dur = 0.12) {
    for (const k of ['run', 'fastRun']) {
      const a = this.actions[k];
      if (a.isRunning()) { a.paused = false; a.fadeOut(dur); }
    }
  }

  startLoco(want, dur = 0.12) {
    const act = this.actions[want];
    if (this.idlePose) {
      this.idlePose = false;
      this.actions.run.paused = false;
      for (const k of ['run', 'fastRun']) {
        if (k !== want && this.actions[k].isRunning()) this.actions[k].fadeOut(dur);
      }
    }
    act.reset().setEffectiveWeight(1).fadeIn(dur).play();
    act.paused = false;
    this.animState = want;
  }

  fadeTo(name, dur = 0.2) {
    const next = this.actions[name]; if (!next || this.animState === name) return;
    if (this.idlePose) {
      this.idlePose = false;
      this.actions.run.paused = false;
    }
    const prev = this.actions[this.animState];
    next.reset().setEffectiveWeight(1).fadeIn(dur).play();
    next.paused = false;
    if (prev && prev !== next) prev.fadeOut(dur);
    this.animState = name;
  }

  onLand(impact, quality) {
    if (!this.loaded || performance.now() < this.landUntil) return;
    if (impact > 22 || quality >= 1) {
      this.fadeTo('land', 0.06);
      this.landUntil = performance.now() + this.landDur * 1000 + 80;
    }
  }

  update(sim, dt, _t, menuPose = false) {
    const { v1, v2 } = this, on = !!sim.on;
    const upGoal = on ? sim.n : sim.U;
    if (on) this.up.copy(upGoal);
    else this.up.lerp(upGoal, 1 - Math.exp(-6 * dt));
    if (this.up.lengthSq() < 0.02) this.up.copy(upGoal); this.up.normalize();
    const speed = sim.vel.length();
    v1.copy(speed > 2 ? sim.vel : sim.L); v1.addScaledVector(this.up, -v1.dot(this.up));
    if (v1.lengthSq() > 0.5 || speed <= 2) this.fwd.lerp(v1.normalize(), 1 - Math.exp(-14 * dt));
    this.fwd.addScaledVector(this.up, -this.fwd.dot(this.up));
    if (this.fwd.lengthSq() < 1e-4) this.fwd.copy(v1);
    this.fwd.normalize();
    v2.crossVectors(this.up, this.fwd); this.m.makeBasis(v2, this.up, this.fwd);
    this.q.setFromRotationMatrix(this.m); this.root.quaternion.slerp(this.q, 1 - Math.exp(-22 * dt));
    this.root.position.copy(sim.pos).addScaledVector(this.up, -R + (this.footLift || 0));

    v1.copy(sim.vel);
    if (on) v1.addScaledVector(sim.n, -v1.dot(sim.n));
    else v1.addScaledVector(sim.U, -v1.dot(sim.U));
    this.hSpeed = v1.length();

    if (this.loaded && this.mixer) {
      this.stepped = false;
      if (menuPose) {
        if (!this.idlePose) this.enterIdle(0.2);
      } else if (performance.now() < this.landUntil) {
        /* aterrizaje fuerte en curso */
      } else {
      const groundLoco = new Set(['run', 'fastRun', 'idle']);
      const airLoco = new Set(['run', 'fastRun', 'idle', 'land']);

      if (on) {
        if (['jump', 'fall', 'fallIdle'].includes(this.animState)) {
          if (this.hSpeed < IDLE_SPEED) this.enterIdle(0.12);
          else this.startLoco(this.hSpeed > RUN_CUTOFF ? 'fastRun' : 'run', 0.14);
        } else if (airLoco.has(this.animState)) {
          if (this.hSpeed < IDLE_SPEED) this.enterIdle(0.12);
          else {
            const want = this.hSpeed > RUN_CUTOFF ? 'fastRun' : 'run';
            if (this.animState !== want) { this.stopLoco(0.08); this.startLoco(want, 0.12); }
            const act = this.actions[want];
            const base = want === 'fastRun' ? 9.5 : 7.2;
            act.setEffectiveTimeScale(THREE.MathUtils.clamp(this.hSpeed / base, 0.45, 2.4));
            const rt = act.time;
            if (this.hSpeed > 8 && Math.floor(rt * 3.2) !== this.lastStep) {
              this.lastStep = Math.floor(rt * 3.2);
              this.stepped = true;
            }
          }
        }
      } else {
        this.stopLoco(0.08);
        if (this.idlePose) {
          this.actions.run.paused = false;
          this.idlePose = false;
        }
        const up = sim.vel.dot(sim.U);
        if (groundLoco.has(this.animState) || this.animState === 'land') {
          if (sim.airT < 0.11 && up > 2) this.fadeTo('jump', 0.06);
          else if (sim.airT > 0.45) this.fadeTo('fallIdle', 0.14);
          else this.fadeTo('fall', 0.1);
        } else if (this.animState === 'jump') {
          if (sim.airT > 0.28 && up < 1) this.fadeTo(up < -1 ? 'fall' : 'fallIdle', 0.12);
        } else if (this.animState === 'fall' && sim.airT > 0.55) {
          this.fadeTo('fallIdle', 0.18);
        } else if (this.animState === 'fallIdle' && sim.airT < 0.08 && up > 3) {
          this.fadeTo('jump', 0.08);
        }
      }
      }
      this.mixer.update(dt);
    }

    const A = on ? 0 : 1, zip = sim.zip || sim.novaT > 0 ? 1 : 0;
    this.flip = Math.max(0, this.flip - dt * 2.1);
    this.spin.rotation.x = (1 - Math.pow(1 - this.flip, 2)) * -Math.PI * 2 + A * (zip ? 0.75 : 0);
  }
}

// ---------- Partículas, polvo ambiental y estelas de velocidad ----------
export class Fx {
  constructor(scene) {
    this.m = new THREE.Matrix4(); this.q = new Quaternion(); this.v = new Vector3(); this.s = new Vector3(); this.z = new Vector3(0, 0, 1); this.c = new Color();
    const inst = (geo, n, mat) => { const x = new THREE.InstancedMesh(geo, mat, n); x.frustumCulled = false; scene.add(x); return x; };
    this.max = 360; this.parts = []; this.head = 0;
    this.burstMesh = inst(new THREE.BoxGeometry(1, 1, 1), this.max, new THREE.MeshBasicMaterial());
    for (let i = 0; i < this.max; i++) { this.parts.push({ p: new Vector3(), v: new Vector3(), life: 0, max: 1, size: 1 }); this.burstMesh.setColorAt(i, this.c.set('#fff')); }
    this.bitsMat = new THREE.MeshToonMaterial({ color: '#ffffff' });
    this.bits = inst(new THREE.BoxGeometry(0.7, 0.35, 1), 240, this.bitsMat);
    this.bitP = Array.from({ length: 240 }, () => ({ p: new Vector3(Math.random() * 180, Math.random() * 180, Math.random() * 180), f: 6 + Math.random() * 12, r: Math.random() * 6, s: 0.3 + Math.random() ** 3 * 2.4 }));
    this.lineMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
    this.lines = inst(new THREE.BoxGeometry(0.045, 0.045, 1), 70, this.lineMat);
    this.lineP = Array.from({ length: 70 }, () => new Vector3((Math.random() - 0.5) * 50, (Math.random() - 0.5) * 50, (Math.random() - 0.5) * 50));
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.5, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    scene.add(this.ring);
    this.rope = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6), new THREE.MeshBasicMaterial({ color: new Color('#6ff2ff').multiplyScalar(2) }));
    this.rope.frustumCulled = false; scene.add(this.rope);
  }
  burst(pos, n, color, speed, size = 0.35, dir = null) {
    for (let i = 0; i < n; i++) {
      const k = this.head++ % this.max, p = this.parts[k];
      p.p.copy(pos); p.v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random()));
      if (dir) p.v.addScaledVector(dir, speed * 0.7);
      p.max = p.life = 0.35 + Math.random() * 0.45; p.size = size * (0.5 + Math.random());
      this.burstMesh.setColorAt(k, this.c.set(color));
    }
    this.burstMesh.instanceColor.needsUpdate = true;
  }
  update(sim, cam, dt, t) {
    const { m, q, v, s } = this;
    this.parts.forEach((p, i) => {
      p.life -= dt; p.p.addScaledVector(p.v, dt); p.v.multiplyScalar(Math.exp(-2.5 * dt));
      s.setScalar(Math.max(0, p.life / p.max) * p.size * Math.min(0.6, p.p.distanceTo(cam.position) * 0.05)); q.setFromAxisAngle(this.z, p.life * 9);
      this.burstMesh.setMatrixAt(i, m.compose(p.p, q, s));
    });
    this.burstMesh.instanceMatrix.needsUpdate = true;
    const wrap = (x, c, w) => c + ((((x - c) % w) + w * 1.5) % w) - w / 2;
    this.bitP.forEach((b, i) => {
      b.p.y -= b.f * dt; b.p.set(wrap(b.p.x, cam.position.x, 180), wrap(b.p.y, cam.position.y, 180), wrap(b.p.z, cam.position.z, 180));
      q.setFromAxisAngle(v.set(0.6, Math.sin(b.r), 0.5).normalize(), t * 1.5 + b.r);
      this.bits.setMatrixAt(i, m.compose(b.p, q, s.setScalar(b.p.distanceToSquared(cam.position) < 80 ? 0 : b.s)));
    });
    this.bits.instanceMatrix.needsUpdate = true;
    const sp = sim.vel.length();
    this.lineMat.opacity += (Math.min(0.5, Math.max(0, (sp - 24) / 70)) - this.lineMat.opacity) * Math.min(1, dt * 6);
    if (sp > 1) q.setFromUnitVectors(this.z, v.copy(sim.vel).divideScalar(sp));
    this.lineP.forEach((p, i) => {
      p.set(wrap(p.x, cam.position.x, 50), wrap(p.y, cam.position.y, 50), wrap(p.z, cam.position.z, 50));
      this.lines.setMatrixAt(i, m.compose(p, q, s.set(1, 1, p.distanceToSquared(cam.position) < 36 ? 0 : sp * 0.13)));
    });
    this.lines.instanceMatrix.needsUpdate = true;

    this.ring.visible = sim.predict(this.ring.position, v);
    if (this.ring.visible) { this.ring.quaternion.setFromUnitVectors(this.z, v); this.ring.scale.setScalar(1 + Math.sin(t * 9) * 0.12); }
    const z = sim.zip; this.rope.visible = !!z;
    if (z) {
      v.copy(z.lp).multiplyScalar(z.D.scale).applyQuaternion(z.D.quat).add(z.D.pos);
      this.rope.position.copy(v).add(sim.pos).multiplyScalar(0.5); v.sub(sim.pos);
      const l = v.length() || 1; this.rope.quaternion.setFromUnitVectors(s.set(0, 1, 0), v.divideScalar(l)); this.rope.scale.set(1, l, 1);
    }
  }
}
