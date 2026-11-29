// input.js — mouse and keyboard play: click to spawn, drag to grab and fling,
// click to bomb or erase, hotkeys for every tool. A grab is a spring from the
// pointer to the body, so a fling carries the pointer's own velocity.
import { TOOLS } from './config.js';
import { spawnPart, removeBody, bodyAt } from './world.js';
import { explode } from './physics.js';
import { playPop, playBoom, playClick } from './audio.js';
import { burstSparks } from './render.js';

export function createInput() {
  return {
    tool: 'crate',
    pointer: { x: 0, y: 0, down: false },
    drag: null, // { body, x, y, px, py, vx, vy }
    lastSpawnAt: 0,
  };
}

export function setTool(input, id, onChange) {
  if (!TOOLS.some((t) => t.id === id)) return;
  input.tool = id;
  input.drag = null;
  if (onChange) onChange(id);
}

// The spring that ties a grabbed body to the pointer. Called from the game
// loop before each physics step, so the grab feels like a hand, not a teleport.
export function applyGrabSpring(input, dt) {
  const d = input.drag;
  if (!d || !d.body) return;
  const b = d.body;
  b.asleep = false;
  const k = 0.02, damp = 0.12;
  const fx = (d.x - b.x) * k - b.vx * damp * 0.01;
  const fy = (d.y - b.y) * k - b.vy * damp * 0.01;
  b.vx += fx * dt * 60;
  b.vy += fy * dt * 60;
  b.angVel *= 0.94;
}

export function bindInput(input, canvas, world, audio, particles, hud) {
  const toWorld = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * world.width,
      y: ((e.clientY - rect.top) / rect.height) * world.height,
    };
  };

  const useToolAt = (x, y) => {
    const tool = TOOLS.find((t) => t.id === input.tool);
    if (!tool) return;
    if (tool.kind === 'spawn') {
      const now = performance.now();
      if (now - input.lastSpawnAt < 90) return; // one part per click, not a stream
      input.lastSpawnAt = now;
      const body = spawnPart(world, tool.id, x, y, null);
      if (body) {
        playPop(audio);
        hud.flashHint(`Placed a ${tool.name} — ${world.placed} parts built`);
      }
    } else if (tool.kind === 'bomb') {
      const hits = explode(world, x, y, 260, 1400);
      world.blasts++;
      world.shake = 18;
      burstSparks(particles, x, y, 26);
      playBoom(audio);
      hud.flashHint(hits > 0 ? `Boom! ${hits} parts sent flying` : 'Boom! Nothing in range');
    } else if (tool.kind === 'erase') {
      const b = bodyAt(world, x, y);
      if (b) {
        removeBody(world, b);
        playClick(audio);
        hud.flashHint('Part removed');
      }
    } else if (tool.kind === 'toggle') {
      if (tool.toggle === 'wind') {
        world.wind = !world.wind;
        hud.flashHint(world.wind ? 'Wind on — watch the light parts drift' : 'Wind off');
      } else if (tool.toggle === 'moon') {
        world.moon = !world.moon;
        hud.flashHint(world.moon ? 'Moon gravity — everything floats' : 'Earth gravity restored');
      }
      playClick(audio);
      hud.refreshToggles(world);
    }
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const p = toWorld(e);
    input.pointer = { x: p.x, y: p.y, down: true };
    if (input.tool === 'grab') {
      const b = bodyAt(world, p.x, p.y);
      if (b) {
        b.asleep = false;
        input.drag = { body: b, x: p.x, y: p.y, px: p.x, py: p.y, vx: 0, vy: 0 };
        playClick(audio);
        return;
      }
    }
    useToolAt(p.x, p.y);
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = toWorld(e);
    const d = input.drag;
    if (d) {
      d.vx = (p.x - d.px) / 0.016;
      d.vy = (p.y - d.py) / 0.016;
      d.px = p.x; d.py = p.y;
      d.x = p.x; d.y = p.y;
    }
    input.pointer = { x: p.x, y: p.y, down: input.pointer.down };
  });

  const endPointer = () => {
    const d = input.drag;
    if (d && d.body) {
      // Fling: the body keeps a slice of the pointer's release velocity.
      d.body.vx += Math.max(-900, Math.min(900, d.vx * 0.35));
      d.body.vy += Math.max(-900, Math.min(900, d.vy * 0.35));
      d.body.angVel += (Math.random() - 0.5) * 4;
    }
    input.drag = null;
    input.pointer.down = false;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', endPointer);

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const tool = TOOLS.find((t) => t.key === e.key);
    if (tool) {
      setTool(input, tool.id, hud.setActiveTool);
      playClick(audio);
      return;
    }
    if (e.key === ' ' || e.key.toLowerCase() === 'p') {
      world.paused = !world.paused;
      hud.flashHint(world.paused ? 'Paused — Space to resume' : 'Resumed');
      e.preventDefault();
    }
    if (e.key.toLowerCase() === 'r') {
      hud.requestReset();
    }
  });
}
