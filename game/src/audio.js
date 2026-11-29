// audio.js — all sound is synthesised with WebAudio at run time: thuds for
// impacts, a pop for spawning, a boom for bombs and a chime for goals. No
// audio files, so the game loads nothing over the network.
export function createAudio() {
  return { ctx: null, lastThud: 0 };
}

function ensureCtx(audio) {
  if (!audio.ctx) {
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      audio.ctx = new AC();
    } catch {
      audio.ctx = null;
    }
  }
  if (audio.ctx && audio.ctx.state === 'suspended') void audio.ctx.resume();
  return audio.ctx;
}

function blip(audio, freq, dur, type, gain, slideTo) {
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(audio, dur, gain, lowFreq) {
  const ctx = ensureCtx(audio);
  if (!ctx) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
}

export function playThud(audio, speed) {
  const now = performance.now();
  if (now - audio.lastThud < 70) return; // impacts come in bursts; throttle
  audio.lastThud = now;
  const v = Math.min(1, speed / 900);
  noiseBurst(audio, 0.12, 0.25 * v, 300 + 500 * v);
  blip(audio, 90 + 60 * v, 0.1, 'sine', 0.2 * v, 50);
}

export function playPop(audio) {
  blip(audio, 520, 0.09, 'triangle', 0.18, 880);
}

export function playBoom(audio) {
  noiseBurst(audio, 0.5, 0.5, 240);
  blip(audio, 70, 0.45, 'sine', 0.5, 32);
}

export function playChime(audio) {
  blip(audio, 660, 0.18, 'sine', 0.22);
  setTimeout(() => blip(audio, 880, 0.22, 'sine', 0.22), 110);
  setTimeout(() => blip(audio, 1320, 0.3, 'sine', 0.2), 220);
}

export function playClick(audio) {
  blip(audio, 700, 0.05, 'square', 0.08, 500);
}
