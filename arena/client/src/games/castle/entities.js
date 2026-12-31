import * as THREE from 'three';
import { mesh } from './world.js';

const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: .7, flatShading: true, ...extra });
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function createKnight() {
  const root = new THREE.Group();
  const armor = mat('#b9c4d6', { metalness: .5, roughness: .4 });
  const cloth = mat('#2f6fe0');
  const gold = mat('#f2c14e', { metalness: .6, roughness: .35 });
  const dark = mat('#2b2630');

  const legs = [-.22, .22].map((x) => mesh(box(.26, .6, .3), dark, x, .3, 0, root));
  mesh(new THREE.CylinderGeometry(.38, .48, .85, 8), cloth, 0, 1.02, 0, root);
  mesh(new THREE.SphereGeometry(.34, 10, 8), mat('#f1c7a0'), 0, 1.7, 0, root);
  mesh(new THREE.SphereGeometry(.38, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), armor, 0, 1.76, 0, root);
  mesh(new THREE.ConeGeometry(.1, .4, 6), mat('#e0453c'), 0, 2.3, 0, root);
  mesh(box(.75, 1, .08), mat('#c0303a'), 0, 1.05, -.44, root).rotation.x = .18;
  // La espada cuelga de un pivote en el hombro para poder balancearla
  const sword = new THREE.Group();
  sword.position.set(.5, 1.15, 0);
  sword.rotation.order = 'YXZ';
  mesh(box(.1, 1.1, .04), armor, .12, .35, .2, sword);
  mesh(box(.34, .08, .1), gold, .12, -.2, .2, sword);
  root.add(sword);
  mesh(new THREE.CylinderGeometry(.36, .36, .1, 8), gold, -.55, 1.05, .15, root).rotation.z = Math.PI / 2;

  return { root, legs, sword };
}

const goblinGeo = {
  body: new THREE.CylinderGeometry(.28, .42, .7, 7),
  head: new THREE.IcosahedronGeometry(.4, 0),
  ear: new THREE.ConeGeometry(.12, .55, 5),
  eye: new THREE.SphereGeometry(.07, 6, 5),
  leg: box(.18, .35, .22),
  club: new THREE.CylinderGeometry(.16, .07, .8, 6),
};
const goblinMat = {
  skin: mat('#63b146'),
  cloth: mat('#6d4526'),
  eye: new THREE.MeshBasicMaterial({ color: '#ffe14a' }),
};

export function displayName(value) {
  if (value == null || value === '') return 'duende';
  if (typeof value === 'string') return value.slice(0, 24);
  if (typeof value === 'object') {
    const inner = value.nickname ?? value.uniqueId ?? value.name;
    return displayName(inner);
  }
  return String(value).slice(0, 24);
}

function nameTag(name, color) {
  const label = displayName(name);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const g = canvas.getContext('2d');
  g.font = 'bold 52px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 10;
  g.strokeStyle = '#140d1c';
  g.strokeText(label, 256, 48, 500);
  g.fillStyle = typeof color === 'string' ? color : '#ffffff';
  g.fillText(label, 256, 48, 500);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.scale.set(4, .75, 1);
  sprite.position.y = 2.15;
  sprite.renderOrder = 10;
  return sprite;
}

export function createGoblin(name, color = '#ffffff') {
  const root = new THREE.Group();
  const { skin, cloth, eye } = goblinMat;
  const legs = [-.17, .17].map((x) => mesh(goblinGeo.leg, skin, x, .18, 0, root));
  mesh(goblinGeo.body, cloth, 0, .65, 0, root);
  mesh(goblinGeo.head, skin, 0, 1.3, 0, root);
  for (const side of [-1, 1]) {
    mesh(goblinGeo.ear, skin, side * .52, 1.42, 0, root).rotation.z = -side * 1.25;
    mesh(goblinGeo.eye, eye, side * .15, 1.36, .34, root);
  }
  mesh(goblinGeo.club, cloth, .52, .85, .15, root).rotation.x = .6;

  const tag = nameTag(name, color);
  root.add(tag);
  const goblin = {
    root,
    legs,
    tag,
    dispose() {
      tag.material.map.dispose();
      tag.material.dispose();
    },
  };
  return goblin;
}

/** Corrige etiquetas ya creadas (p. ej. tras importar sync con nombre mal serializado). */
export function setGoblinName(goblin, name, color = '#ffffff') {
  if (!goblin?.root) return;
  const tint = typeof color === 'string' ? color : '#ffffff';
  if (goblin.tag?.parent) {
    goblin.tag.material.map.dispose();
    goblin.tag.material.dispose();
    goblin.root.remove(goblin.tag);
  }
  const tag = nameTag(displayName(name), tint);
  goblin.root.add(tag);
  goblin.tag = tag;
}

const coinGeo = new THREE.CylinderGeometry(.42, .42, .12, 14).rotateX(Math.PI / 2);
const coinMat = mat('#ffcb2f', { metalness: .7, roughness: .3, emissive: '#7a5200', flatShading: false });

export function createCoin() {
  return mesh(coinGeo, coinMat);
}
