import * as THREE from 'three';
import { HALF, collide } from './world.js';
import { createCoin, createGoblin, createKnight, displayName, setGoblinName } from './entities.js';

const RULES = {
  playerSpeed: 9,
  jumpSpeed: 9.5,
  gravity: 26,
  goblinSpeed: 3.4,
  goblinDamage: 8,
  invulnerability: 1,
  maxGoblins: 30,
  maxCoins: 120,
  baseCoins: 15,
  chaosSeconds: 10,
  attackRange: 2.8,
  attackArc: 1.3, // radianes a cada lado
  attackCooldown: .35,
  swingSeconds: .22,
  memberCooldown: 30, // segundos antes de que el mismo usuario invoque otro duende
};

const rand = (min, max) => min + Math.random() * (max - min);

export function createGame({ scene, world, effects, ui }) {
  const knight = createKnight();
  scene.add(knight.root);

  const goblins = [];
  const coins = [];
  const pending = []; // duendes en espera cuando el patio está lleno
  const recentMembers = new Map();
  const state = { hp: 100, coins: 0, over: false, time: 0, chaos: 1, chaosUntil: 0, hurtUntil: 0, vy: 0, coinTimer: 0, attackAt: -1, moving: false };
  const viewer = { baseTime: 0, wallAt: 0, moving: false };

  const syncViewerClock = () => {
    viewer.baseTime = state.time;
    viewer.wallAt = performance.now();
  };

  const refresh = () => ui.hud({ hp: state.hp, coins: state.coins, goblins: goblins.length, chaos: state.time < state.chaosUntil });

  function spawnCoin(height = .7) {
    if (coins.length >= RULES.maxCoins) return;
    const coin = createCoin();
    coin.position.set(rand(-HALF + 1, HALF - 1), height, rand(-HALF + 1, HALF - 1));
    collide(coin.position, .5, world.columns);
    coin.userData.fall = 0;
    scene.add(coin);
    coins.push(coin);
  }

  function edgePosition() {
    const along = rand(-HALF + 2, HALF - 2);
    const edge = HALF - .8;
    const options = [[along, -edge], [along, edge], [-edge, along], [edge, along]];
    // Nunca encima del jugador
    const far = options.filter(([x, z]) => Math.hypot(x - knight.root.position.x, z - knight.root.position.z) > 9);
    return (far.length ? far : options)[Math.floor(Math.random() * (far.length || options.length))];
  }

  function spawnGoblin(name, color) {
    if (goblins.length >= RULES.maxGoblins) {
      if (pending.length < 100) pending.push([name, color]);
      return;
    }
    const label = displayName(name);
    const tint = typeof color === 'string' ? color : '#63b146';
    const goblin = createGoblin(label, tint);
    goblin.label = label;
    goblin.tint = tint;
    const [x, z] = edgePosition();
    goblin.root.position.set(x, 0, z);
    goblin.speed = RULES.goblinSpeed * rand(.8, 1.15);
    goblin.born = state.time;
    scene.add(goblin.root);
    goblins.push(goblin);
    effects.burst(goblin.root.position, '#7ddc5a');
  }

  function removeGoblin(goblin) {
    scene.remove(goblin.root);
    goblin.dispose();
  }

  function clearGoblins() {
    for (const goblin of goblins) {
      effects.burst(goblin.root.position, '#a3e635', 8);
      removeGoblin(goblin);
    }
    goblins.length = 0;
    pending.length = 0;
  }

  const summon = ({ uniqueId, nickname }) => {
    const last = recentMembers.get(uniqueId);
    if (last !== undefined && state.time - last < RULES.memberCooldown) return;
    recentMembers.set(uniqueId, state.time);
    spawnGoblin(nickname);
    ui.feed(`${nickname} entró al castillo`, 'angry');
  };

  const sent = ({ nickname, giftName, repeatCount }) =>
    ui.feed(`${nickname} envió ${repeatCount > 1 ? `${giftName} ×${repeatCount}` : giftName}`, 'gift');

  const handlers = {
    join: summon,
    likes({ nickname }) {
      state.hp = Math.min(100, state.hp + 10);
      effects.burst(knight.root.position, '#6ee7a0');
      ui.feed(`Los likes de ${nickname} te curan`, 'heart-pulse');
    },
    follow({ nickname }) {
      state.hurtUntil = state.time + 6;
      ui.banner(`Escudo gracias a ${nickname}`, 'shield');
    },
    gift_small(event) {
      sent(event);
      for (let i = 0; i < 20; i++) spawnCoin(rand(8, 20));
      state.chaos = Math.min(state.time < state.chaosUntil ? state.chaos + .15 : 1.25, 1.7);
      state.chaosUntil = state.time + RULES.chaosSeconds;
      ui.banner(`¡Lluvia de monedas de ${event.nickname}!`, 'coins');
    },
    gift_medium(event) {
      sent(event);
      const count = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) spawnGoblin(event.nickname, '#ffb86b');
      ui.banner(`¡${event.nickname} invoca ${count} duendes!`, 'swords');
    },
    gift_large(event) {
      sent(event);
      clearGoblins();
      effects.explosion(knight.root.position);
      ui.flash();
      ui.banner(`¡Gracias, ${event.nickname}! Magia sobre el castillo`, 'sparkles', 4500);
    },
  };

  function handle(actionId, event) {
    if (state.over) return;
    handlers[actionId]?.(event);
    refresh();
  }

  function jump() {
    if (!state.over && knight.root.position.y === 0) state.vy = RULES.jumpSpeed;
  }

  function attack(target) {
    if (state.over || state.time - state.attackAt < RULES.attackCooldown) return;
    state.attackAt = state.time;
    const player = knight.root.position;
    if (target) knight.root.rotation.y = Math.atan2(target.x - player.x, target.z - player.z);
    const facing = knight.root.rotation.y;
    effects.slash(player, facing);

    for (let i = goblins.length - 1; i >= 0; i--) {
      const goblin = goblins[i];
      const dx = goblin.root.position.x - player.x;
      const dz = goblin.root.position.z - player.z;
      const dist = Math.hypot(dx, dz);
      const diff = Math.atan2(dx, dz) - facing;
      const angle = Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff)));
      // Pegado al caballero cuenta aunque esté a la espalda
      if (dist > RULES.attackRange || (dist > 1.2 && angle > RULES.attackArc)) continue;
      goblins.splice(i, 1);
      effects.burst(goblin.root.position, '#fff3c4', 8);
      effects.knock(goblin.root, dx / (dist || 1), dz / (dist || 1), () => goblin.dispose());
    }
    refresh();
  }

  function reset() {
    clearGoblins();
    for (const coin of coins) scene.remove(coin);
    coins.length = 0;
    recentMembers.clear();
    Object.assign(state, { hp: 100, coins: 0, over: false, chaosUntil: 0, hurtUntil: state.time + 2, vy: 0, attackAt: -1 });
    knight.root.position.set(0, 0, 0);
    knight.root.visible = true;
    for (let i = 0; i < RULES.baseCoins; i++) spawnCoin();
    ui.gameOver(null);
    refresh();
  }

  function update(dt, input) {
    state.time += dt;
    if (state.over) return;
    const chaos = state.time < state.chaosUntil ? state.chaos : 1;
    const player = knight.root.position;

    // Jugador
    const length = Math.hypot(input.x, input.z);
    state.moving = length > 0;
    if (length > 0) {
      const step = (RULES.playerSpeed * (chaos > 1 ? 1.12 : 1) * dt) / length;
      player.x += input.x * step;
      player.z += input.z * step;
      if (state.time - state.attackAt > RULES.swingSeconds) knight.root.rotation.y = Math.atan2(input.x, input.z);
    }
    state.vy -= RULES.gravity * dt;
    player.y = Math.max(0, player.y + state.vy * dt);
    if (player.y === 0) state.vy = 0;
    collide(player, .55, world.columns);
    knight.legs.forEach((leg, i) => (leg.rotation.x = length ? Math.sin(state.time * 14 + i * Math.PI) * .6 : 0));
    knight.root.visible = state.time >= state.hurtUntil || Math.floor(state.time * 12) % 2 === 0;

    // Balanceo de la espada
    const swing = (state.time - state.attackAt) / RULES.swingSeconds;
    if (state.attackAt >= 0 && swing < 1) knight.sword.rotation.set(1.55, 1.3 - swing * 2.6, 0);
    else knight.sword.rotation.set(0, 0, 0);

    // Duendes
    if (pending.length && goblins.length < RULES.maxGoblins) spawnGoblin(...pending.shift());
    for (let i = 0; i < goblins.length; i++) {
      const g = goblins[i];
      const pos = g.root.position;
      const dx = player.x - pos.x;
      const dz = player.z - pos.z;
      const dist = Math.hypot(dx, dz) || 1;
      const awake = state.time - g.born > .8;
      if (awake && dist > .8) {
        const step = (g.speed * chaos * dt) / dist;
        pos.x += dx * step;
        pos.z += dz * step;
      }
      // Separarlos para que no se amontonen en un solo punto
      for (let j = i + 1; j < goblins.length; j++) {
        const other = goblins[j].root.position;
        const ox = other.x - pos.x;
        const oz = other.z - pos.z;
        const gap = Math.hypot(ox, oz);
        if (gap > 0 && gap < .9) {
          const push = (.9 - gap) / gap / 2;
          pos.x -= ox * push; pos.z -= oz * push;
          other.x += ox * push; other.z += oz * push;
        }
      }
      collide(pos, .45, world.columns);
      g.root.rotation.y = Math.atan2(dx, dz);
      g.legs.forEach((leg, k) => (leg.rotation.x = awake ? Math.sin(state.time * 12 + i + k * Math.PI) * .7 : 0));

      if (awake && dist < 1.1 && player.y < 1.2 && state.time >= state.hurtUntil) {
        state.hp = Math.max(0, state.hp - RULES.goblinDamage);
        state.hurtUntil = state.time + RULES.invulnerability;
        player.x += (dx / dist) * 1.2;
        player.z += (dz / dist) * 1.2;
        collide(player, .55, world.columns);
        effects.burst(player, '#ff4d4d');
        refresh();
      }
    }

    // Monedas
    state.coinTimer -= dt;
    if (state.coinTimer <= 0) {
      state.coinTimer = 1.2 / chaos;
      if (coins.length < RULES.baseCoins) spawnCoin();
    }
    for (let i = coins.length - 1; i >= 0; i--) {
      const coin = coins[i];
      coin.rotation.y += dt * 3;
      if (coin.position.y > .7) {
        coin.userData.fall += RULES.gravity * .5 * dt;
        coin.position.y = Math.max(.7, coin.position.y - coin.userData.fall * dt);
      }
      if (Math.hypot(coin.position.x - player.x, coin.position.z - player.z) < 1 && Math.abs(coin.position.y - (player.y + .9)) < 1.4) {
        effects.burst(coin.position, '#ffd84d', 5, 3);
        scene.remove(coin);
        coins.splice(i, 1);
        state.coins++;
        refresh();
      }
    }

    if (state.hp <= 0) {
      state.over = true;
      knight.root.visible = true;
      ui.gameOver(state.coins);
    }
  }

  function exportSync() {
    return {
      hp: state.hp,
      score: state.coins, // contador; `coins` es la lista de monedas del suelo
      over: state.over,
      time: state.time,
      chaosUntil: state.chaosUntil,
      hurtUntil: state.hurtUntil,
      vy: state.vy,
      attackAt: state.attackAt,
      moving: state.moving,
      player: {
        x: knight.root.position.x,
        y: knight.root.position.y,
        z: knight.root.position.z,
        ry: knight.root.rotation.y,
        visible: knight.root.visible,
      },
      sword: { x: knight.sword.rotation.x, y: knight.sword.rotation.y },
      goblins: goblins.map((g) => ({
        x: g.root.position.x,
        y: g.root.position.y,
        z: g.root.position.z,
        ry: g.root.rotation.y,
        name: displayName(g.label),
        color: g.tint || '#63b146',
        born: g.born,
        speed: g.speed,
      })),
      coins: coins.map((c) => ({
        x: c.position.x,
        y: c.position.y,
        z: c.position.z,
        ry: c.rotation.y,
        fall: c.userData.fall || 0,
      })),
    };
  }

  function importSync(snap) {
    if (!snap) return;
    const wasOver = state.over;
    Object.assign(state, {
      hp: snap.hp ?? state.hp,
      coins: Number(snap.score) || 0,
      over: Boolean(snap.over),
      time: snap.time ?? state.time,
      chaosUntil: snap.chaosUntil ?? state.chaosUntil,
      hurtUntil: snap.hurtUntil ?? state.hurtUntil,
      vy: snap.vy ?? 0,
      attackAt: snap.attackAt ?? state.attackAt,
    });
    viewer.moving = Boolean(snap.moving);
    if (snap.player) {
      knight.root.position.set(snap.player.x, snap.player.y, snap.player.z);
      knight.root.rotation.y = snap.player.ry ?? 0;
    }
    syncViewerClock();

    while (goblins.length > (snap.goblins?.length || 0)) {
      removeGoblin(goblins.pop());
    }
    while (goblins.length < (snap.goblins?.length || 0)) {
      const s = snap.goblins[goblins.length];
      const label = displayName(s?.name);
      const tint = typeof s?.color === 'string' ? s.color : '#63b146';
      const goblin = createGoblin(label, tint);
      goblin.label = label;
      goblin.tint = tint;
      goblin.root.position.set(s?.x ?? 0, s?.y ?? 0, s?.z ?? 0);
      goblin.born = s?.born ?? state.time;
      goblin.speed = s?.speed ?? RULES.goblinSpeed;
      scene.add(goblin.root);
      goblins.push(goblin);
    }
    for (let i = 0; i < goblins.length; i++) {
      const g = goblins[i];
      const s = snap.goblins[i];
      if (!s) continue;
      const label = displayName(s.name);
      const tint = typeof s.color === 'string' ? s.color : g.tint || '#63b146';
      if (label !== g.label || tint !== g.tint) {
        g.label = label;
        g.tint = tint;
        setGoblinName(g, label, tint);
      }
      g.root.position.set(s.x, s.y ?? 0, s.z);
      g.root.rotation.y = s.ry ?? 0;
      g.born = s.born ?? state.time;
      g.speed = s.speed ?? g.speed;
    }

    while (coins.length > (snap.coins?.length || 0)) {
      scene.remove(coins.pop());
    }
    while (coins.length < (snap.coins?.length || 0)) {
      spawnCoin(.7);
    }
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i];
      const s = snap.coins[i];
      if (!s) continue;
      c.position.set(s.x, s.y, s.z);
      c.rotation.y = s.ry ?? 0;
      c.userData.fall = s.fall ?? 0;
    }

    // Solo al cambiar: si no, la cuenta atrás se reiniciaría en cada sync
    if (state.over !== wasOver) ui.gameOver(state.over ? state.coins : null);
    refresh();
    updateBroadcastVisuals(0);
  }

  /** Studio view=1: anima espada/piernas entre frames de sync sin mover la lógica del juego. */
  function updateBroadcastVisuals(dt) {
    const t = viewer.baseTime + (performance.now() - viewer.wallAt) / 1000;
    const player = knight.root.position;

    knight.legs.forEach((leg, i) => {
      leg.rotation.x = viewer.moving ? Math.sin(t * 14 + i * Math.PI) * .6 : 0;
    });
    if (!state.over) {
      knight.root.visible = t >= state.hurtUntil || Math.floor(t * 12) % 2 === 0;
    }

    const swing = (t - state.attackAt) / RULES.swingSeconds;
    if (state.attackAt >= 0 && swing < 1) {
      knight.sword.rotation.set(1.55, 1.3 - swing * 2.6, 0);
    } else {
      knight.sword.rotation.set(0, 0, 0);
    }

    for (let i = 0; i < goblins.length; i++) {
      const g = goblins[i];
      const pos = g.root.position;
      const dx = player.x - pos.x;
      const dz = player.z - pos.z;
      const dist = Math.hypot(dx, dz) || 1;
      const awake = t - g.born > .8;
      if (awake && dist > .8) g.root.rotation.y = Math.atan2(dx, dz);
      g.legs.forEach((leg, k) => {
        leg.rotation.x = awake ? Math.sin(t * 12 + i + k * Math.PI) * .7 : 0;
      });
    }

    if (dt > 0) {
      for (const coin of coins) coin.rotation.y += dt * 3;
    }
  }

  reset();
  return {
    update, handle, jump, attack, reset, state, player: knight.root, goblins, coins,
    exportSync, importSync, updateBroadcastVisuals,
  };
}
