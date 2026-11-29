// render.js — everything the eye sees: the yard, the sky, each material with
// its own texture, impact dust, explosion sparks and the drag ghost. The DOM
// toolbar and HUD are drawn by index.html; this file only owns the canvas.
import { WORLD, MATERIALS, STAR_LINE_Y, BASKET, TARGET_PLATFORM, PALETTE } from './config.js';
import { bodyCorners } from './physics.js';

export function createParticles() {
  return { dust: [], sparks: [], rings: [] };
}

export function burstDust(particles, x, y, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    particles.dust.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3,
      life: 0.5 + Math.random() * 0.5, max: 1, size: 2 + Math.random() * 5,
    });
  }
}

export function burstSparks(particles, x, y, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 200 + Math.random() * 500;
    particles.sparks.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.3 + Math.random() * 0.4, max: 0.7, size: 2 + Math.random() * 3,
    });
  }
  particles.rings.push({ x, y, r: 8, life: 0.45, max: 0.45 });
}

export function updateParticles(particles, dt) {
  for (const list of [particles.dust, particles.sparks]) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) { list.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += 300 * dt;
      p.vx *= 0.98;
    }
  }
  for (let i = particles.rings.length - 1; i >= 0; i--) {
    const r = particles.rings[i];
    r.life -= dt; r.r += 900 * dt;
    if (r.life <= 0) particles.rings.splice(i, 1);
  }
}

function drawSky(ctx, world) {
  const grad = ctx.createLinearGradient(0, 0, 0, world.height);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, world.width, world.height);
  // Sun and drifting clouds.
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(1080, 110, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[220, 120, 1], [640, 80, 0.7], [950, 200, 0.55]]) {
    const ox = ((world.time * 6 + cx) % (world.width + 240)) - 120;
    ctx.beginPath();
    ctx.ellipse(ox, cy, 70 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(ox + 40 * s, cy + 6, 46 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hills.
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, WORLD.floorY);
  ctx.quadraticCurveTo(300, 560, 640, WORLD.floorY);
  ctx.quadraticCurveTo(980, 600, 1280, WORLD.floorY);
  ctx.lineTo(1280, WORLD.floorY + 80); ctx.lineTo(0, WORLD.floorY + 80);
  ctx.fill();
}

function drawYard(ctx, world) {
  // Ground and grass strip.
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, WORLD.floorY, world.width, world.height - WORLD.floorY);
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, WORLD.floorY, world.width, 14);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let x = 0; x < world.width; x += 46) {
    ctx.fillRect(x, WORLD.floorY + 22, 22, 6);
  }
  // Left shelf and target platform.
  ctx.fillStyle = '#7c5220';
  ctx.fillRect(30, 560, 240, 24);
  ctx.fillStyle = '#5d93a8';
  ctx.fillRect(TARGET_PLATFORM.x, TARGET_PLATFORM.y, TARGET_PLATFORM.w, TARGET_PLATFORM.h);
  ctx.fillStyle = '#3f6d80';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TARGET PLATFORM', TARGET_PLATFORM.x + TARGET_PLATFORM.w / 2, TARGET_PLATFORM.y + 42);
  // Gold star line: the tower goal.
  ctx.save();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath(); ctx.moveTo(40, STAR_LINE_Y); ctx.lineTo(760, STAR_LINE_Y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('★ SKY TOWER LINE — stack any part above here', 48, STAR_LINE_Y - 10);
  ctx.restore();
  // Basket: two posts and a glowing hoop zone.
  ctx.fillStyle = 'rgba(245,197,66,0.18)';
  ctx.fillRect(BASKET.x, BASKET.y, BASKET.w, BASKET.h);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(BASKET.x, BASKET.y); ctx.lineTo(BASKET.x + BASKET.w, BASKET.y);
  ctx.stroke();
  ctx.fillStyle = '#3f6d80';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOOP', BASKET.x + BASKET.w / 2, BASKET.y - 8);
}

function drawBody(ctx, b) {
  const mat = MATERIALS[b.material] ?? MATERIALS.wood;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  ctx.fillStyle = mat.fill;
  ctx.strokeStyle = mat.edge;
  ctx.lineWidth = 3;
  if (b.shape === 'circle') {
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Highlight and hub, so a wheel reads as a wheel and a ball as a ball.
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(-b.r * 0.35, -b.r * 0.4, b.r * 0.32, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = mat.edge;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, b.r * 0.45, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-b.r * 0.45, 0); ctx.lineTo(b.r * 0.45, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -b.r * 0.45); ctx.lineTo(0, b.r * 0.45); ctx.stroke();
  } else {
    const hw = b.w / 2, hh = b.h / 2;
    ctx.fillRect(-hw, -hh, b.w, b.h);
    ctx.strokeRect(-hw, -hh, b.w, b.h);
    if (b.material === 'wood' || b.material === 'crate') {
      // Timber grain and crate cross-brace.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-hw + 6, -hh / 3); ctx.lineTo(hw - 6, -hh / 3);
      ctx.moveTo(-hw + 6, hh / 3); ctx.lineTo(hw - 6, hh / 3);
      ctx.stroke();
      if (b.material === 'crate') {
        ctx.beginPath();
        ctx.moveTo(-hw, -hh); ctx.lineTo(hw, hh);
        ctx.moveTo(hw, -hh); ctx.lineTo(-hw, hh);
        ctx.stroke();
      }
    }
    if (b.material === 'steel') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(-hw, -hh, b.w, 8);
      ctx.fillStyle = mat.edge;
      for (const [rx, ry] of [[-hw + 8, -hh + 8], [hw - 8, -hh + 8], [-hw + 8, hh - 8], [hw - 8, hh - 8]]) {
        ctx.beginPath(); ctx.arc(rx, ry, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (b.material === 'target') {
      // A bullseye so the target crates read as targets at a glance.
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d64545';
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    }
    if (b.material === 'glass') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.moveTo(-hw + 8, -hh + 6); ctx.lineTo(-hw + 22, -hh + 6); ctx.lineTo(-hw + 8, hh - 6);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles.dust) {
    ctx.globalAlpha = Math.max(0, p.life / p.max) * 0.7;
    ctx.fillStyle = '#b09a7a';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of particles.sparks) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  for (const r of particles.rings) {
    ctx.globalAlpha = Math.max(0, r.life / r.max) * 0.8;
    ctx.strokeStyle = '#ff8c00';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawDragGhost(ctx, drag) {
  if (!drag || !drag.body) return;
  const b = drag.body;
  ctx.save();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(drag.x, drag.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(drag.x, drag.y, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBanner(ctx, world) {
  if (!world.banner || world.time > world.banner.until) return;
  const alpha = Math.min(1, (world.banner.until - world.time) / 0.6);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(20,30,40,0.82)';
  const w = 460, h = 84;
  ctx.fillRect(world.width / 2 - w / 2, 96, w, h);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(world.width / 2 - w / 2, 96, w, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(world.banner.text, world.width / 2, 132);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(world.banner.sub, world.width / 2, 160);
  ctx.restore();
}

export function drawWorld(ctx, world, particles, drag) {
  ctx.save();
  if (world.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawSky(ctx, world);
  drawYard(ctx, world);
  for (const b of world.bodies) {
    if (b.isStatic && !b.decor) drawBody(ctx, b); // yard statics are painted by drawYard
  }
  for (const b of world.bodies) {
    if (!b.isStatic) drawBody(ctx, b);
  }
  drawParticles(ctx, particles);
  drawDragGhost(ctx, drag);
  ctx.restore();
  drawBanner(ctx, world);
  void bodyCorners;
}
