// Pebblelight sound: every noise is synthesised with WebAudio — the low
// rumble of granite on pebble, the clack of a takeout, brush swishes and
// a small chime when an end is scored. No audio files, no network.

let ctx = null;
let master = null;
let rumbleGain = null;
let muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  master.connect(ctx.destination);
  // Looping filtered noise = stone rumble; gain follows stone speed.
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  rumbleGain = ctx.createGain();
  rumbleGain.gain.value = 0;
  src.connect(filter).connect(rumbleGain).connect(master);
  src.start();
}

export function setRumble(level) {
  if (!ctx || !rumbleGain) return;
  rumbleGain.gain.setTargetAtTime(Math.min(0.5, level), ctx.currentTime, 0.08);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.9;
  return muted;
}
export function isMuted() { return muted; }

function blip(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(gain).connect(master);
  osc.start();
  osc.stop(ctx.currentTime + dur + 0.02);
}

// Granite clack, louder and sharper with impact speed.
export function clack(impact) {
  if (!ctx || muted) return;
  const vol = Math.min(0.7, 0.12 + impact / 420);
  blip(1900 + impact * 2, 0.07, 'triangle', vol, 900);
  blip(320, 0.09, 'sine', vol * 0.8, 140);
}

export function releaseSound() { blip(520, 0.16, 'sine', 0.16, 260); }
export function sweepSound() { blip(900 + Math.random() * 500, 0.09, 'sawtooth', 0.035, 500); }
export function hogSound() { blip(220, 0.35, 'square', 0.12, 110); }

export function scoreChime(points) {
  if (!ctx || muted) return;
  const notes = [523, 659, 784, 1047];
  for (let i = 0; i <= Math.min(3, points); i++) {
    setTimeout(() => blip(notes[i], 0.4, 'sine', 0.2), i * 130);
  }
}

export function winFanfare() {
  if (!ctx || muted) return;
  [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
    setTimeout(() => blip(f, 0.45, 'triangle', 0.22), i * 170));
}
