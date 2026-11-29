// config.js — every tunable number of Girderworks in one place: world size,
// gravity, materials, tool definitions and the challenge goals.
export const WORLD = {
  width: 1280,
  height: 800,
  gravity: 1500, // px / s^2, earth-like at this scale
  moonGravity: 420,
  maxBodies: 220,
  floorY: 720,
  wallThickness: 60,
};

export const MATERIALS = {
  wood:   { density: 1.0, restitution: 0.12, friction: 0.55, fill: '#c98f4e', edge: '#8a5a26', label: 'Timber' },
  crate:   { density: 0.9, restitution: 0.10, friction: 0.60, fill: '#d9a45b', edge: '#7c5220', label: 'Crate' },
  steel:   { density: 2.6, restitution: 0.05, friction: 0.35, fill: '#9aa7b5', edge: '#4d5a68', label: 'Steel' },
  rubber:  { density: 0.7, restitution: 0.82, friction: 0.85, fill: '#e4572e', edge: '#8f2f14', label: 'Bouncy ball' },
  stone:   { density: 2.2, restitution: 0.02, friction: 0.70, fill: '#8d8d94', edge: '#55555c', label: 'Stone' },
  glass:   { density: 0.8, restitution: 0.25, friction: 0.20, fill: '#a8d8e8', edge: '#5d93a8', label: 'Glass' },
  target:  { density: 1.0, restitution: 0.10, friction: 0.60, fill: '#d64545', edge: '#7e1f1f', label: 'Target crate' },
};

// The build / spawn toolbar, in the order it is drawn. `key` is the hotkey,
// `kind` is what input.js spawns or does when the tool is active.
export const TOOLS = [
  { id: 'crate',  key: '1', name: 'Crate',   hint: 'Click to drop a wooden crate', kind: 'spawn', shape: 'rect', w: 64, h: 64, material: 'crate' },
  { id: 'plank',  key: '2', name: 'Plank',   hint: 'Click to drop a long timber plank', kind: 'spawn', shape: 'rect', w: 150, h: 22, material: 'wood' },
  { id: 'ball',   key: '3', name: 'Ball',    hint: 'Click to drop a bouncy ball', kind: 'spawn', shape: 'circle', r: 30, material: 'rubber' },
  { id: 'wheel',  key: '4', name: 'Wheel',   hint: 'Click to drop a heavy steel wheel', kind: 'spawn', shape: 'circle', r: 40, material: 'steel' },
  { id: 'stone',  key: '5', name: 'Stone',   hint: 'Click to drop a stone block', kind: 'spawn', shape: 'rect', w: 56, h: 56, material: 'stone' },
  { id: 'grab',   key: '6', name: 'Grab',    hint: 'Drag parts around, fling to throw', kind: 'grab' },
  { id: 'bomb',   key: '7', name: 'Bomb',    hint: 'Click to blast everything nearby', kind: 'bomb' },
  { id: 'erase',  key: '8', name: 'Erase',   hint: 'Click a part to remove it', kind: 'erase' },
  { id: 'wind',   key: '9', name: 'Wind',    hint: 'Toggle a gusty crosswind', kind: 'toggle', toggle: 'wind' },
  { id: 'moon',   key: '0', name: 'Moon',    hint: 'Toggle low gravity', kind: 'toggle', toggle: 'moon' },
];

// The three challenges the sandbox scores. A challenge completes once and
// pays its points; the HUD lists them so a player always has a goal.
export const CHALLENGES = [
  { id: 'tower',  name: 'Sky Tower',   points: 150, text: 'Stack any part above the gold star line' },
  { id: 'target', name: 'Target Down', points: 120, text: 'Knock every red target crate off its platform' },
  { id: 'basket', name: 'Hoop Shot',   points: 100, text: 'Land a ball in the basket on the right' },
];

export const STAR_LINE_Y = 300; // gold line a tower must reach
export const BASKET = { x: 1120, y: 470, w: 110, h: 90 }; // hoop zone
export const TARGET_PLATFORM = { x: 880, y: 640, w: 260, h: 24 };
export const PALETTE = {
  skyTop: '#7ec8e3',
  skyBottom: '#eaf6ff',
  hillFar: '#a8d5a2',
  hillNear: '#7fb069',
  ground: '#8a5a26',
  grass: '#5da24a',
  gold: '#f5c542',
};
