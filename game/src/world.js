// world.js — the game state: the body list, the static yard, spawning parts,
// the three challenges and the score. It owns no drawing and no input.
import { WORLD, MATERIALS, CHALLENGES, STAR_LINE_Y, BASKET, TARGET_PLATFORM } from './config.js';
import { makeBody } from './physics.js';

let nextId = 1;

export function createWorld() {
  const world = {
    width: WORLD.width,
    height: WORLD.height,
    gravity: WORLD.gravity,
    time: 0,
    bodies: [],
    wind: false,
    moon: false,
    paused: false,
    score: 0,
    placed: 0,
    blasts: 0,
    fallen: 0,
    targetsDown: 0,
    targetsTotal: 0,
    bestHeight: 0, // highest (smallest y) any dynamic body has reached
    challenges: CHALLENGES.map((c) => ({ ...c, done: false })),
    banner: null, // { text, sub, until }
    shake: 0,
  };
  addStaticYard(world);
  buildTargetTower(world);
  return world;
}

// The floor, walls and platforms every scene stands on.
export function addStaticYard(world) {
  const stat = (x, y, w, h) => world.bodies.push(makeBody({
    id: nextId++, shape: 'rect', x, y, w, h, isStatic: true, decor: true,
    material: 'stone', density: 0, restitution: 0.1, friction: 0.8,
  }));
  stat(WORLD.width / 2, WORLD.floorY + 40, WORLD.width + 200, 80); // floor
  stat(-20, WORLD.height / 2, 40, WORLD.height); // left wall
  stat(WORLD.width + 20, WORLD.height / 2, 40, WORLD.height); // right wall
  stat(150, 560, 240, 24); // left shelf
  stat(TARGET_PLATFORM.x + TARGET_PLATFORM.w / 2, TARGET_PLATFORM.y + 12, TARGET_PLATFORM.w, 24); // target platform
  stat(BASKET.x, BASKET.y + BASKET.h, 12, 130); // basket left post
  stat(BASKET.x + BASKET.w, BASKET.y + BASKET.h, 12, 130); // basket right post
}

// The red target tower the player is asked to knock down: two single columns
// of three, each crate square on the one below, so it stands until hit.
export function buildTargetTower(world) {
  const cx = TARGET_PLATFORM.x + TARGET_PLATFORM.w / 2;
  const baseY = TARGET_PLATFORM.y - 32;
  let count = 0;
  for (const dx of [-34, 34]) {
    for (let r = 0; r < 3; r++) {
      world.bodies.push(makeBody({
        id: nextId++, shape: 'rect',
        x: cx + dx, y: baseY - r * 64,
        w: 64, h: 64, angle: 0,
        material: 'target', density: 1.0, restitution: 0.10, friction: 0.6,
        isTarget: true,
      }));
      count++;
    }
  }
  world.targetsTotal = count;
}

// A ready-made starter yard for a fresh game: two crates with a plank
// bridged across them, a few balls, a wheel and a stone, so the first screen
// already shows a sandbox. Every piece sits square, nothing tips on its own.
export function buildStarterYard(world, rng) {
  spawnPart(world, 'crate', 306, WORLD.floorY - 32, null);
  spawnPart(world, 'crate', 374, WORLD.floorY - 32, null);
  spawnPart(world, 'plank', 340, WORLD.floorY - 75, null);
  spawnPart(world, 'ball', 520, WORLD.floorY - 30, null);
  spawnPart(world, 'ball', 580, WORLD.floorY - 110, null);
  spawnPart(world, 'wheel', 180, WORLD.floorY - 40, null);
  spawnPart(world, 'stone', 660, WORLD.floorY - 28, null);
  void rng;
}

// Spawn one part from a toolbar tool at (x, y). Returns the body or null
// when the yard is full.
export function spawnPart(world, toolId, x, y, rng) {
  if (world.bodies.length >= WORLD.maxBodies) return null;
  const defs = {
    crate: { shape: 'rect', w: 64, h: 64, material: 'crate' },
    plank: { shape: 'rect', w: 150, h: 22, material: 'wood' },
    ball: { shape: 'circle', r: 30, material: 'rubber' },
    wheel: { shape: 'circle', r: 40, material: 'steel' },
    stone: { shape: 'rect', w: 56, h: 56, material: 'stone' },
  };
  const def = defs[toolId];
  if (!def) return null;
  const mat = MATERIALS[def.material];
  const angle = rng ? (rng() - 0.5) * 0.12 : 0; // small tilt: a bigger one makes neighbours spawn overlapped
  const body = makeBody({
    id: nextId++,
    shape: def.shape,
    x: Math.max(30, Math.min(world.width - 30, x)),
    y: Math.max(30, y),
    r: def.r, w: def.w, h: def.h, angle,
    material: def.material,
    density: mat.density, restitution: mat.restitution, friction: mat.friction,
    bornAt: world.time,
  });
  world.bodies.push(body);
  world.placed++;
  return body;
}

export function removeBody(world, body) {
  const i = world.bodies.indexOf(body);
  if (i < 0) return;
  world.bodies.splice(i, 1);
  // Pulling a part out from under a sleeping stack must wake what it held up,
  // or the stack would hang in the air.
  for (const b of world.bodies) {
    if (!b.isStatic && Math.hypot(b.x - body.x, b.y - body.y) < 220) {
      b.asleep = false;
      b.sleepTimer = 0;
    }
  }
}

// The body under (x, y), nearest first — used by Grab and Erase.
export function bodyAt(world, x, y) {
  let best = null, bestDist = Infinity;
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    let d;
    if (b.shape === 'circle') {
      d = Math.hypot(b.x - x, b.y - y) - b.r;
    } else {
      const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
      const dx = x - b.x, dy = y - b.y;
      const lx = dx * c - dy * s, ly = dx * s + dy * c;
      d = Math.max(Math.abs(lx) - b.w / 2, Math.abs(ly) - b.h / 2);
    }
    if (d < 12 && d < bestDist) { best = b; bestDist = d; }
  }
  return best;
}

function showBanner(world, text, sub) {
  world.banner = { text, sub: sub ?? '', until: world.time + 3.2 };
}

function completeChallenge(world, id) {
  const ch = world.challenges.find((c) => c.id === id);
  if (!ch || ch.done) return;
  ch.done = true;
  world.score += ch.points;
  showBanner(world, `${ch.name} complete!`, `+${ch.points} points — ${world.score} total`);
}

// Checked every frame: tower height, target tower, basket.
export function checkChallenges(world) {
  // Sky Tower: any dynamic body at rest whose top crosses the gold star line.
  // It must have been in the world over a second and be moving slowly: a
  // ball just spawned or flung past the line is not a tower.
  let top = Infinity;
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    if (Math.hypot(b.vx, b.vy) > 80) continue;
    if (world.time - (b.bornAt ?? 0) < 1.0) continue;
    const topY = b.shape === 'circle' ? b.y - b.r : b.y - Math.max(b.w, b.h) / 2;
    if (topY < top) top = topY;
  }
  if (top < Infinity) {
    const height = Math.max(0, Math.round((WORLD.floorY - top) / 10));
    if (height > world.bestHeight) world.bestHeight = height;
  }
  if (top <= STAR_LINE_Y) completeChallenge(world, 'tower');

  // Target Down: every red crate gone from its platform.
  const targetsLeft = world.bodies.filter((b) => b.isTarget).length;
  if (world.targetsTotal > 0 && targetsLeft === 0) completeChallenge(world, 'target');

  // Hoop Shot: a ball resting inside the basket zone.
  for (const b of world.bodies) {
    if (b.shape !== 'circle' || b.material !== 'rubber') continue;
    if (b.x > BASKET.x && b.x < BASKET.x + BASKET.w &&
        b.y > BASKET.y && b.y < BASKET.y + BASKET.h &&
        Math.hypot(b.vx, b.vy) < 120) {
      completeChallenge(world, 'basket');
      b.isBasketBall = true;
    }
  }
}
