import * as THREE from 'three';

export function createEffects(scene) {
  const active = [];
  const bit = new THREE.TetrahedronGeometry(.18);

  const add = (object, life, step, done) => {
    scene.add(object);
    active.push({ object, life, age: 0, step, done });
  };

  function burst(position, color, count = 10, power = 6) {
    const material = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const p = new THREE.Mesh(bit, material);
      p.position.copy(position);
      p.position.y += .6;
      const v = new THREE.Vector3(Math.random() - .5, Math.random() * .8, Math.random() - .5).multiplyScalar(power * 1.6);
      add(p, .7, (dt, t) => {
        v.y -= 14 * dt;
        p.position.addScaledVector(v, dt);
        p.rotation.x += dt * 9;
        p.scale.setScalar(1 - t);
      });
    }
  }

  function explosion(position) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, .18, 8, 48),
      new THREE.MeshBasicMaterial({ color: '#c084fc', transparent: true }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(position.x, .6, position.z);
    add(ring, 1, (_dt, t) => {
      ring.scale.setScalar(1 + t * 40);
      ring.material.opacity = 1 - t;
    });
    const dome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1, 2),
      new THREE.MeshBasicMaterial({ color: '#e9d5ff', transparent: true, wireframe: true }),
    );
    dome.position.copy(ring.position);
    add(dome, .8, (_dt, t) => {
      dome.scale.setScalar(1 + t * 24);
      dome.material.opacity = 1 - t;
    });
    burst(position, '#f0abfc', 40, 10);
  }

  // Estela del espadazo, orientada hacia donde mira el caballero
  function slash(position, facing) {
    const arc = new THREE.Mesh(
      new THREE.RingGeometry(1, 2.5, 24, 1, -Math.PI / 2 - 1.2, 2.4).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    arc.position.set(position.x, position.y + 1, position.z);
    arc.rotation.y = facing;
    add(arc, .22, (_dt, t) => {
      arc.scale.setScalar(.7 + t * .4);
      arc.material.opacity = .85 * (1 - t);
    }, () => {
      arc.geometry.dispose();
      arc.material.dispose();
    });
  }

  // Un duende golpeado sale volando, gira y desaparece
  function knock(object, dirX, dirZ, done) {
    let up = 7;
    add(object, .45, (dt, t) => {
      up -= 22 * dt;
      object.position.x += dirX * 11 * dt;
      object.position.z += dirZ * 11 * dt;
      object.position.y = Math.max(0, object.position.y + up * dt);
      object.rotation.x -= 14 * dt;
      object.scale.setScalar(1 - t * t);
    }, done);
  }

  return {
    slash,
    knock,
    burst,
    explosion,
    update(dt) {
      for (let i = active.length - 1; i >= 0; i--) {
        const fx = active[i];
        fx.age += dt;
        fx.step(dt, Math.min(fx.age / fx.life, 1));
        if (fx.age >= fx.life) {
          scene.remove(fx.object);
          active.splice(i, 1);
          fx.done?.();
        }
      }
    },
  };
}
