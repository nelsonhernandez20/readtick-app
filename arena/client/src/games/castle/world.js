import * as THREE from 'three';

export const HALF = 20; // el patio va de -HALF a HALF

const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: .9, flatShading: true, ...extra });

export function mesh(geometry, material, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent?.add(m);
  return m;
}

function floorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d');
  g.fillStyle = '#3d3942';
  g.fillRect(0, 0, 512, 512);
  const size = 64;
  // Mismo tono a ambos lados para que no se vea la costura al repetir
  const shades = Array.from({ length: 64 }, () => 92 + Math.random() * 38);
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 8; col++) {
      const shade = shades[row * 8 + ((col + 8) % 8)];
      g.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade + 2})`;
      g.fillRect(col * size + (row % 2) * (size / 2) + 2, row * size + 2, size - 4, size - 4);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createWorld(scene) {
  scene.background = new THREE.Color('#141029');
  scene.fog = new THREE.Fog('#141029', 45, 95);

  scene.add(new THREE.HemisphereLight('#8f9bd8', '#4a3524', 1.3));
  const moon = new THREE.DirectionalLight('#cdd6ff', 1.4);
  moon.position.set(12, 30, 14);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, far: 80 });
  scene.add(moon);

  const stone = mat('#8b8290');
  const darkStone = mat('#675f70');
  const roof = mat('#8e2f3c');
  const wood = mat('#5b3a22');

  const floor = mesh(new THREE.PlaneGeometry(HALF * 2 + 3, HALF * 2 + 3), mat('#ffffff', { map: floorTexture() }), 0, 0, 0, scene);
  floor.rotation.x = -Math.PI / 2;

  // Muros con almenas. El del sur es bajo para no tapar la cámara.
  const merlon = new THREE.BoxGeometry(1.1, .9, 1.1);
  const walls = [
    { x: 0, z: -HALF - 1, rot: 0, h: 6 },
    { x: 0, z: HALF + 1, rot: 0, h: 1.2 },
    { x: -HALF - 1, z: 0, rot: Math.PI / 2, h: 4 },
    { x: HALF + 1, z: 0, rot: Math.PI / 2, h: 4 },
  ];
  for (const { x, z, rot, h } of walls) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rot;
    mesh(new THREE.BoxGeometry(HALF * 2 + 2, h, 1.4), stone, 0, h / 2, 0, group);
    for (let i = -HALF + 1; i <= HALF - 1; i += 2.4) mesh(merlon, darkStone, i, h + .45, 0, group);
    scene.add(group);
  }

  // Torres
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const h = sz < 0 ? 9 : 3.5;
      const x = sx * (HALF + 1);
      const z = sz * (HALF + 1);
      mesh(new THREE.CylinderGeometry(2.4, 2.7, h, 8), darkStone, x, h / 2, z, scene);
      mesh(new THREE.ConeGeometry(3, sz < 0 ? 3.5 : 1.8, 8), roof, x, h + (sz < 0 ? 1.75 : .9), z, scene);
    }
  }

  // Portón y estandartes en el muro norte
  mesh(new THREE.BoxGeometry(5, 4.4, .3), wood, 0, 2.2, -HALF - .2, scene);
  mesh(new THREE.CylinderGeometry(2.5, 2.5, .3, 16, 1, false, Math.PI / 2, Math.PI), wood, 0, 4.4, -HALF - .2, scene).rotation.x = Math.PI / 2;
  for (const x of [-12, -6, 6, 12]) mesh(new THREE.BoxGeometry(1.6, 3, .1), roof, x, 3.8, -HALF - .2, scene);

  // Columnas (también son obstáculos)
  const columns = [];
  for (const [x, z] of [[-10, -9], [10, -9], [-10, 8], [10, 8]]) {
    mesh(new THREE.BoxGeometry(2.2, .5, 2.2), darkStone, x, .25, z, scene);
    mesh(new THREE.CylinderGeometry(.75, .9, 5, 8), stone, x, 3, z, scene);
    mesh(new THREE.BoxGeometry(2, .5, 2), darkStone, x, 5.75, z, scene);
    columns.push({ x, z, r: 1.15 });
  }

  // Antorchas
  const flames = [];
  const flameGeo = new THREE.ConeGeometry(.28, .8, 6);
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffb13b' });
  const spots = [[-10, -HALF], [10, -HALF], [-HALF, -8], [-HALF, 9], [HALF, -8], [HALF, 9]];
  for (const [x, z] of spots) {
    mesh(new THREE.CylinderGeometry(.1, .14, 1.2, 6), wood, x, 2.4, z, scene);
    const flame = mesh(flameGeo, flameMat, x, 3.4, z, scene);
    flame.castShadow = false;
    const light = new THREE.PointLight('#ff9633', 60, 22, 1.8);
    light.position.set(x * .96, 3.8, z * .96);
    scene.add(light);
    flames.push({ flame, light, phase: Math.random() * 10 });
  }

  return {
    columns,
    update(time) {
      for (const { flame, light, phase } of flames) {
        const flicker = Math.sin(time * 11 + phase) * .5 + Math.sin(time * 23 + phase * 3) * .5;
        flame.scale.set(1, 1 + flicker * .2, 1);
        light.intensity = 60 + flicker * 14;
      }
    },
  };
}

/** Mantiene una posición dentro del patio y fuera de las columnas. */
export function collide(position, radius, columns) {
  const limit = HALF - radius;
  position.x = THREE.MathUtils.clamp(position.x, -limit, limit);
  position.z = THREE.MathUtils.clamp(position.z, -limit, limit);
  for (const c of columns) {
    const dx = position.x - c.x;
    const dz = position.z - c.z;
    const dist = Math.hypot(dx, dz);
    const min = c.r + radius;
    if (dist < min && dist > 0) {
      position.x = c.x + (dx / dist) * min;
      position.z = c.z + (dz / dist) * min;
    }
  }
}
