// physics.js — a small 2D rigid-body engine written for this game: circles
// and rectangles, gravity, SAT collision, impulse solving with friction and
// restitution, torque from off-centre hits, and a light sleep system so tall
// towers settle instead of jittering. No library: every line is ours.

export function makeBody(opts) {
  const b = {
    id: opts.id,
    shape: opts.shape, // 'circle' | 'rect'
    x: opts.x, y: opts.y,
    vx: 0, vy: 0,
    angle: opts.angle ?? 0,
    angVel: 0,
    r: opts.r ?? 0,
    w: opts.w ?? 0, h: opts.h ?? 0,
    material: opts.material ?? 'wood',
    density: opts.density ?? 1,
    restitution: opts.restitution ?? 0.1,
    friction: opts.friction ?? 0.5,
    isStatic: !!opts.isStatic,
    isTarget: !!opts.isTarget,
    decor: !!opts.decor, // static yard piece the renderer paints itself
    bornAt: opts.bornAt ?? 0, // world.time when the body was spawned
    isBasketBall: false,
    sleepTimer: 0,
    asleep: false,
    // scratch, filled by the solver
    invMass: 0,
    invInertia: 0,
  };
  const area = b.shape === 'circle'
    ? Math.PI * b.r * b.r
    : b.w * b.h;
  const mass = b.isStatic ? 0 : area * b.density * 0.001;
  b.invMass = mass > 0 ? 1 / mass : 0;
  const inertia = b.shape === 'circle'
    ? 0.5 * mass * b.r * b.r
    : (mass * (b.w * b.w + b.h * b.h)) / 12;
  b.invInertia = inertia > 0 ? 1 / inertia : 0;
  // Bounding radius for the broadphase: half the diagonal for a rect.
  b.boundR = b.shape === 'circle' ? b.r : Math.hypot(b.w, b.h) / 2;
  return b;
}

export function bodyCorners(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  const pts = [
    [-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh],
  ];
  return pts.map(([lx, ly]) => ({
    x: b.x + lx * c - ly * s,
    y: b.y + lx * s + ly * c,
  }));
}

function project(corners, ax, ay) {
  let min = Infinity, max = -Infinity;
  for (const p of corners) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return [min, max];
}

function pointInRect(px, py, b) {
  const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
  const dx = px - b.x, dy = py - b.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
}

// --- collision tests: each returns null, or { nx, ny, depth, px, py } ---

function collideCircleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const radii = a.r + b.r;
  if (distSq >= radii * radii || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  return {
    nx: dx / dist, ny: dy / dist,
    depth: radii - dist,
    px: a.x + (dx / dist) * a.r, py: a.y + (dy / dist) * a.r,
  };
}

function collideCircleRect(circle, rect) {
  // Work in the rect's local frame: closest point on the rect to the centre.
  const c = Math.cos(-rect.angle), s = Math.sin(-rect.angle);
  const dx = circle.x - rect.x, dy = circle.y - rect.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const qx = Math.max(-rect.w / 2, Math.min(rect.w / 2, lx));
  const qy = Math.max(-rect.h / 2, Math.min(rect.h / 2, ly));
  const ox = lx - qx, oy = ly - qy;
  const distSq = ox * ox + oy * oy;
  if (distSq >= circle.r * circle.r) return null;
  let nx, ny, depth, px, py;
  if (distSq > 1e-9) {
    // Centre outside the rect: normal points from the closest point out.
    const dist = Math.sqrt(distSq);
    const wx = ox / dist, wy = oy / dist;
    const cw = Math.cos(rect.angle), sw = Math.sin(rect.angle);
    nx = wx * cw - wy * sw; ny = wx * sw + wy * cw;
    depth = circle.r - dist;
    px = circle.x - nx * circle.r; py = circle.y - ny * circle.r;
  } else {
    // Centre inside the rect: push out along the shallowest axis.
    const pushX = rect.w / 2 - Math.abs(lx);
    const pushY = rect.h / 2 - Math.abs(ly);
    const cw = Math.cos(rect.angle), sw = Math.sin(rect.angle);
    if (pushX < pushY) {
      const sx = lx >= 0 ? 1 : -1;
      nx = sx * cw; ny = sx * sw; depth = pushX + circle.r;
    } else {
      const sy = ly >= 0 ? 1 : -1;
      nx = -sy * sw; ny = sy * cw; depth = pushY + circle.r;
    }
    px = circle.x; py = circle.y;
  }
  return { nx, ny, depth, px, py };
}

function collideRectRect(a, b) {
  const ca = bodyCorners(a), cb = bodyCorners(b);
  const axes = [];
  for (const ang of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
    axes.push([Math.cos(ang), Math.sin(ang)]);
  }
  let bestDepth = Infinity, bestAxis = null;
  for (const [ax, ay] of axes) {
    const [minA, maxA] = project(ca, ax, ay);
    const [minB, maxB] = project(cb, ax, ay);
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return null;
    if (overlap < bestDepth) { bestDepth = overlap; bestAxis = [ax, ay]; }
  }
  let [nx, ny] = bestAxis;
  // Normal must point from A to B.
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
  // Contact point: average of the vertices of each rect inside the other.
  const inside = [];
  for (const p of ca) if (pointInRect(p.x, p.y, b)) inside.push(p);
  for (const p of cb) if (pointInRect(p.x, p.y, a)) inside.push(p);
  let px, py;
  if (inside.length > 0) {
    px = inside.reduce((s, p) => s + p.x, 0) / inside.length;
    py = inside.reduce((s, p) => s + p.y, 0) / inside.length;
  } else {
    px = (a.x + b.x) / 2; py = (a.y + b.y) / 2;
  }
  return { nx, ny, depth: bestDepth, px, py };
}

export function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'rect') {
    const hit = collideCircleRect(a, b);
    return hit ? { ...hit, nx: -hit.nx, ny: -hit.ny } : null; // normal A -> B
  }
  if (a.shape === 'rect' && b.shape === 'circle') return collideCircleRect(b, a);
  return collideRectRect(a, b);
}

// --- solver ---

function applyImpulse(b, jx, jy, px, py) {
  if (b.invMass === 0) return;
  b.vx += jx * b.invMass;
  b.vy += jy * b.invMass;
  const rx = px - b.x, ry = py - b.y;
  b.angVel += (rx * jy - ry * jx) * b.invInertia;
}

function resolvePair(a, b, hit, events) {
  const { nx, ny, depth, px, py } = hit;
  // Normal points from A to B. Relative velocity is B's minus A's; the pair
  // is closing when that is negative along the normal.
  const rax = px - a.x, ray = py - a.y;
  const rbx = px - b.x, rby = py - b.y;
  // Velocity at the contact point, B relative to A.
  const vax = a.vx - a.angVel * ray, vay = a.vy + a.angVel * rax;
  const vbx = b.vx - b.angVel * rby, vby = b.vy + b.angVel * rbx;
  const rvx = vbx - vax, rvy = vby - vay;
  const vn = rvx * nx + rvy * ny;
  const rnA = rax * ny - ray * nx, rnB = rbx * ny - rby * nx;
  const kn = a.invMass + b.invMass + rnA * rnA * a.invInertia + rnB * rnB * b.invInertia;
  if (kn === 0) return;
  const impactSpeed = -vn;
  const restitution = impactSpeed > 120
    ? Math.min(a.restitution, b.restitution)
    : 0; // a resting contact must not bounce: below this impact speed a bounce
  // feeds energy back every step and no stack ever settles or sleeps.
  let jn = 0;
  if (vn < 0) {
    jn = (-(1 + restitution) * vn) / kn;
    applyImpulse(a, -jn * nx, -jn * ny, px, py);
    applyImpulse(b, jn * nx, jn * ny, px, py);
    if (events && impactSpeed > 260) {
      events.push({ type: 'impact', x: px, y: py, speed: impactSpeed, a, b });
    }
  }
  // Friction, clamped by the normal impulse just applied.
  const tx = -ny, ty = nx;
  const vt = rvx * tx + rvy * ty;
  const rtA = rax * ty - ray * tx, rtB = rbx * ty - rby * tx;
  const kt = a.invMass + b.invMass + rtA * rtA * a.invInertia + rtB * rtB * b.invInertia;
  if (kt > 0 && jn > 0) {
    const mu = Math.sqrt(a.friction * b.friction);
    const jt = Math.max(-mu * jn, Math.min(mu * jn, -vt / kt));
    applyImpulse(a, -jt * tx, -jt * ty, px, py);
    applyImpulse(b, jt * tx, jt * ty, px, py);
  }
  // Positional correction: push the pair apart along the normal.
  const totalInv = a.invMass + b.invMass;
  if (totalInv > 0) {
    const percent = 0.8, slop = 0.5;
    const corr = (Math.max(depth - slop, 0) / totalInv) * percent;
    a.x -= nx * corr * a.invMass; a.y -= ny * corr * a.invMass;
    b.x += nx * corr * b.invMass; b.y += ny * corr * b.invMass;
  }
}

function wakeNeighbours(bodies, hit, a, b) {
  void bodies; void hit;
  if (a.asleep && !b.asleep) a.asleep = false;
  if (b.asleep && !a.asleep) b.asleep = false;
}

// One fixed step of the world. Returns impact events for sound and particles.
export function stepWorld(world, dt) {
  const bodies = world.bodies;
  const g = world.moon ? world.gravity * 0.28 : world.gravity;
  const events = [];
  for (const b of bodies) {
    if (b.isStatic || b.asleep) continue;
    b.vy += g * dt;
    if (world.wind) {
      const gust = Math.sin(world.time * 1.7 + b.y * 0.01) * 0.5 + 0.5;
      b.vx += (180 + 260 * gust) * dt;
    }
    b.vx *= Math.pow(0.995, dt * 60);
    b.vy *= Math.pow(0.999, dt * 60);
    b.angVel *= Math.pow(0.985, dt * 60);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.angVel * dt;
  }
  // Solve collisions several times for stable stacks: a chain of N contacts
  // needs about that many passes before the bottom impulse reaches the top,
  // and too few lets a tall tower lean and topple on its own.
  for (let iter = 0; iter < 20; iter++) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], b = bodies[j];
        if (a.invMass === 0 && b.invMass === 0) continue;
        // Broadphase: bounding circles that cannot touch cannot collide.
        const dx = b.x - a.x, dy = b.y - a.y;
        const reach = a.boundR + b.boundR;
        if (dx > reach || dx < -reach || dy > reach || dy < -reach) continue;
        const hit = collide(a, b);
        if (!hit) continue;
        wakeNeighbours(bodies, hit, a, b);
        resolvePair(a, b, hit, iter === 0 ? events : null);
      }
    }
  }
  // Sleep: bodies that barely move for a while freeze until disturbed.
  for (const b of bodies) {
    if (b.isStatic) continue;
    const speedSq = b.vx * b.vx + b.vy * b.vy + b.angVel * b.angVel * 400;
    if (speedSq < 90) {
      b.sleepTimer += dt;
      if (b.sleepTimer > 0.9) {
        b.asleep = true;
        b.vx = 0; b.vy = 0; b.angVel = 0;
      }
    } else {
      b.sleepTimer = 0;
      b.asleep = false;
    }
  }
  // Bodies that fall out of the world are removed (and counted).
  for (let i = bodies.length - 1; i >= 0; i--) {
    const b = bodies[i];
    if (!b.isStatic && b.y > world.height + 400) {
      bodies.splice(i, 1);
      world.fallen++;
      if (b.isTarget) world.targetsDown++;
    }
  }
  return events;
}

// A radial explosion: throws every nearby body away from (x, y).
export function explode(world, x, y, radius, power) {
  let hitCount = 0;
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    const dx = b.x - x, dy = b.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > radius + 60) continue;
    const falloff = 1 - Math.min(dist / radius, 1);
    const dir = dist > 1 ? { x: dx / dist, y: dy / dist } : { x: 0, y: -1 };
    b.asleep = false;
    b.vx += dir.x * power * falloff;
    b.vy += dir.y * power * falloff - 180 * falloff;
    b.angVel += (Math.random() - 0.5) * 14 * falloff;
    hitCount++;
  }
  return hitCount;
}
