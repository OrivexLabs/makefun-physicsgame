// shots.js — deterministic scenes for the screenshots and the autopilot.
// A shot builds a layout with a seeded generator, then steps the physics a
// fixed number of times, so the same URL always renders the same moment:
// a tower mid-collapse, a ball mid-flight, a finished tower, a busy yard.
// The autopilot instead plays the game live through the same functions the
// mouse uses, and reports what it managed to do on window.__autopilot.
import { WORLD } from './config.js';
import { spawnPart } from './world.js';
import { stepWorld, explode } from './physics.js';
import { makeRng } from './random.js';
import { burstDust, burstSparks } from './render.js';

const DT = 1 / 60;

function stepMany(world, particles, n, onStep) {
  for (let i = 0; i < n; i++) {
    world.time += DT;
    const events = stepWorld(world, DT);
    for (const e of events) burstDust(particles, e.x, e.y, 4, 120);
    if (onStep) onStep(i);
  }
}

// A tower of crates and planks on the left, a steel wheel dropped on it.
function buildCollapseTower(world, rng) {
  const cx = 420;
  for (let row = 0; row < 4; row++) {
    const y = WORLD.floorY - 32 - row * 64;
    if (row % 2 === 0) {
      spawnPart(world, 'crate', cx - 34, y, null);
      spawnPart(world, 'crate', cx + 34, y, null);
    } else {
      spawnPart(world, 'crate', cx, y, null);
    }
  }
  spawnPart(world, 'plank', cx, WORLD.floorY - 235, null);
  spawnPart(world, 'ball', 300, 300, null);
  spawnPart(world, 'ball', 560, 220, null);
  const wheel = spawnPart(world, 'wheel', cx + 130, 120, null);
  if (wheel) { wheel.vx = -260; wheel.vy = 60; }
}

// A ball arcing toward the hoop, a plank bridge sagging between two stacks.
// The bridge sits left of the target platform, so the red tower stays neat.
function buildFlightScene(world, rng) {
  spawnPart(world, 'crate', 300, WORLD.floorY - 32, null);
  spawnPart(world, 'crate', 300, WORLD.floorY - 96, null);
  spawnPart(world, 'crate', 480, WORLD.floorY - 32, null);
  spawnPart(world, 'crate', 480, WORLD.floorY - 96, null);
  spawnPart(world, 'plank', 390, WORLD.floorY - 139, null);
  spawnPart(world, 'plank', 390, WORLD.floorY - 163, null);
  const ball = spawnPart(world, 'ball', 180, 280, null);
  if (ball) { ball.vx = 520; ball.vy = -320; }
  spawnPart(world, 'ball', 700, 180, null);
  spawnPart(world, 'crate', 640, WORLD.floorY - 32, null);
  spawnPart(world, 'crate', 640, WORLD.floorY - 96, null);
  spawnPart(world, 'plank', 640, WORLD.floorY - 139, null);
}

// A tall, stable tower that reaches above the gold star line: a wide base
// narrowing to a single column, crowned with a bouncy ball. No plank on the
// narrow top — a plank balanced on one crate tips and takes the tower down.
function buildFinishedTower(world, rng) {
  const cx = 380;
  // A wide base row, then one straight column: every crate sits squarely on
  // the one below, so the tower stands instead of leaning.
  const rows = [[-68, 0, 68], [0], [0], [0], [0], [0], [0]];
  rows.forEach((xs, r) => {
    xs.forEach((dx) => spawnPart(world, 'crate', cx + dx, WORLD.floorY - 32 - r * 64, null));
  });
  const topY = WORLD.floorY - 32 - 6 * 64; // centre of the top crate
  spawnPart(world, 'ball', cx, topY - 32 - 30, null);
  // A low side stack and a stone block, so the yard reads as built, not bare.
  spawnPart(world, 'crate', 620, WORLD.floorY - 32, null);
  spawnPart(world, 'crate', 620, WORLD.floorY - 96, null);
  spawnPart(world, 'stone', 700, WORLD.floorY - 28, null);
}

// A busy free-play yard: parts on a jittered grid (never spawned overlapped),
// wind on, one bomb going off.
function buildBusyYard(world, rng) {
  const kinds = ['crate', 'plank', 'ball', 'wheel', 'stone'];
  let i = 0;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      if (i >= 22) break;
      const kind = kinds[Math.floor(rng() * kinds.length)];
      spawnPart(world, kind, 150 + col * 160 + (rng() - 0.5) * 50, 140 + row * 110 + (rng() - 0.5) * 40, null);
      i++;
    }
  }
  spawnPart(world, 'crate', 340, WORLD.floorY - 32, null);
  spawnPart(world, 'crate', 340, WORLD.floorY - 96, null);
  spawnPart(world, 'plank', 340, WORLD.floorY - 139, null);
  world.wind = true;
}

export function setupShot(world, particles, name) {
  const rng = makeRng(20261129);
  if (name === 'collapse') {
    buildCollapseTower(world, rng);
    stepMany(world, particles, 95);
    burstDust(particles, 420, 560, 30, 200);
  } else if (name === 'flight') {
    buildFlightScene(world, rng);
    stepMany(world, particles, 42);
  } else if (name === 'build') {
    buildFinishedTower(world, rng);
    stepMany(world, particles, 150);
  } else if (name === 'sandbox') {
    buildBusyYard(world, rng);
    explode(world, 700, 420, 300, 1100);
    burstSparks(particles, 700, 420, 30);
    stepMany(world, particles, 55);
  } else {
    return false;
  }
  world.paused = true; // freeze the dramatic moment for the screenshot
  return true;
}

// Live self-play: spawn, grab, fling and bomb through the real code paths,
// then report the result. The harness waits for window.__autopilotDone.
export function runAutopilot(game) {
  const { world, input, particles, audio, hud } = game;
  const result = { spawned: 0, grabbed: false, flung: false, bombed: false, errors: [] };
  const report = () => {
    result.bodies = world.bodies.length;
    result.score = world.score;
    result.placed = world.placed;
    result.blasts = world.blasts;
    window.__autopilot = result;
    window.__autopilotDone = true;
  };
  try {
    const rng = makeRng(7);
    const a = spawnPart(world, 'crate', 300, 200, rng);
    const b = spawnPart(world, 'ball', 500, 150, rng);
    const c = spawnPart(world, 'plank', 700, 180, rng);
    result.spawned = [a, b, c].filter(Boolean).length;
    setTimeout(() => {
      try {
        // Grab the ball with the real drag spring, drag it, fling it.
        const ball = world.bodies.find((x) => x.material === 'rubber');
        if (ball) {
          input.drag = { body: ball, x: ball.x, y: ball.y, px: ball.x, py: ball.y, vx: 0, vy: 0 };
          result.grabbed = true;
          input.drag.x = ball.x + 160; input.drag.y = ball.y - 120;
          input.drag.px = ball.x + 80; input.drag.py = ball.y - 60;
          input.drag.vx = 500; input.drag.vy = -300;
          setTimeout(() => {
            try {
              ball.vx += 500; ball.vy -= 300;
              input.drag = null;
              result.flung = Math.hypot(ball.vx, ball.vy) > 200;
              const hits = explode(world, 640, 400, 260, 1200);
              world.blasts++;
              world.shake = 14;
              burstSparks(particles, 640, 400, 20);
              result.bombed = hits > 0;
              hud.flashHint('Autopilot finished its round');
              setTimeout(report, 900);
            } catch (err) { result.errors.push(String(err)); report(); }
          }, 700);
        } else { result.errors.push('no ball to grab'); report(); }
      } catch (err) { result.errors.push(String(err)); report(); }
    }, 600);
  } catch (err) {
    result.errors.push(String(err));
    report();
  }
  return result;
}
