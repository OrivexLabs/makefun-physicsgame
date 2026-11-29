// main.js — boots Girderworks: the world, the canvas loop, the DOM toolbar
// and HUD, and the ?shot= / ?autoplay= modes the screenshots use. The loop
// runs at a fixed 60 Hz physics step so the game behaves the same everywhere.
import { WORLD, TOOLS } from './config.js';
import { createWorld, buildStarterYard, checkChallenges } from './world.js';
import { stepWorld } from './physics.js';
import { drawWorld, createParticles, updateParticles, burstDust } from './render.js';
import { createAudio, playThud, playChime } from './audio.js';
import { createInput, bindInput, applyGrabSpring, setTool } from './input.js';
import { setupShot, runAutopilot } from './shots.js';
import { makeRng } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const autoplay = params.get('autoplay') === '1';

// Every error the page hits is recorded for the play-test harness.
window.__pageErrors = [];
window.addEventListener('error', (e) => window.__pageErrors.push(String(e.message)));
window.addEventListener('unhandledrejection', (e) => window.__pageErrors.push(String(e.reason)));

const world = createWorld();
const particles = createParticles();
const audio = createAudio();
const input = createInput();

if (!shotName) buildStarterYard(world, makeRng(20261129)); // shots build their own scene

// --- HUD: the DOM toolbar, score panel and hint bar (index.html) ---
const hud = {
  scoreEl: document.getElementById('score'),
  partsEl: document.getElementById('parts'),
  heightEl: document.getElementById('height'),
  hintEl: document.getElementById('hint'),
  challengeEls: {},
  hintTimer: 0,
  flashHint(text) {
    this.hintEl.textContent = text;
    this.hintTimer = 4;
  },
  setActiveTool(id) {
    for (const btn of document.querySelectorAll('#toolbar button')) {
      btn.classList.toggle('active', btn.dataset.tool === id);
      btn.setAttribute('aria-pressed', btn.dataset.tool === id ? 'true' : 'false');
    }
    const tool = TOOLS.find((t) => t.id === id);
    if (tool) this.flashHint(`${tool.name}: ${tool.hint}`);
  },
  refreshToggles(w) {
    for (const btn of document.querySelectorAll('#toolbar button[data-toggle]')) {
      const on = btn.dataset.toggle === 'wind' ? w.wind : w.moon;
      btn.classList.toggle('on', on);
    }
  },
  requestReset() {
    if (window.__shotMode) return;
    location.reload();
  },
  update() {
    this.scoreEl.textContent = String(world.score);
    this.partsEl.textContent = String(world.placed);
    this.heightEl.textContent = `${world.bestHeight} cm`;
    for (const ch of world.challenges) {
      const el = this.challengeEls[ch.id];
      if (el) el.classList.toggle('done', ch.done);
    }
  },
};

function buildToolbar() {
  const bar = document.getElementById('toolbar');
  for (const tool of TOOLS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.tool = tool.id;
    if (tool.toggle) btn.dataset.toggle = tool.toggle;
    btn.title = `${tool.name} (${tool.key}) — ${tool.hint}`;
    btn.innerHTML = `<span class="tool-name">${tool.name}</span><span class="tool-key">${tool.key}</span>`;
    btn.addEventListener('click', () => setTool(input, tool.id, hud.setActiveTool.bind(hud)));
    bar.appendChild(btn);
  }
  const list = document.getElementById('challenges');
  for (const ch of world.challenges) {
    const li = document.createElement('li');
    li.id = `challenge-${ch.id}`;
    li.innerHTML = `<span class="check">○</span> <b>${ch.name}</b> — ${ch.text} <i>+${ch.points}</i>`;
    list.appendChild(li);
    hud.challengeEls[ch.id] = li;
  }
  document.getElementById('reset').addEventListener('click', () => hud.requestReset());
  document.getElementById('pause').addEventListener('click', () => {
    world.paused = !world.paused;
    hud.flashHint(world.paused ? 'Paused — Space to resume' : 'Resumed');
  });
}

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = WORLD.width * dpr;
  canvas.height = WORLD.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

buildToolbar();
bindInput(input, canvas, world, audio, particles, hud);
resizeCanvas();
window.addEventListener('resize', resizeCanvas);
hud.setActiveTool('crate');
hud.flashHint('Pick a tool, then click the yard to build — Grab (6) drags parts around');

// --- shot mode: build the scene, freeze it, render once ---
let shotOk = false;
if (shotName) {
  window.__shotMode = true;
  shotOk = setupShot(world, particles, shotName);
  checkChallenges(world);
  hud.update();
  hud.refreshToggles(world);
  if (shotOk) {
    drawWorld(ctx, world, particles, null);
    window.__shotReady = true;
  }
}

if (autoplay) {
  window.__autopilotDone = false;
  runAutopilot({ world, input, particles, audio, hud });
}

// --- the loop ---
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
let lastScore = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (world.paused) {
    drawWorld(ctx, world, particles, input.drag);
    return;
  }
  world.time += dt;
  acc += dt;
  while (acc >= STEP) {
    acc -= STEP;
    applyGrabSpring(input, STEP);
    const events = stepWorld(world, STEP);
    for (const e of events) {
      burstDust(particles, e.x, e.y, 5, 140);
      playThud(audio, e.speed);
    }
    checkChallenges(world);
    if (world.score > lastScore) {
      playChime(audio);
      lastScore = world.score;
    }
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 40);
  if (hud.hintTimer > 0) {
    hud.hintTimer -= dt;
    if (hud.hintTimer <= 0) hud.hintEl.textContent = 'Build, break, rebuild — Space pauses, R restarts';
  }
  updateParticles(particles, dt);
  drawWorld(ctx, world, particles, input.drag);
  hud.update();
}

if (!shotName) requestAnimationFrame(frame);
window.__game = { world, input, particles, hud };
