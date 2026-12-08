// Synthesised sound: whistle, kick thump and crowd swell, all WebAudio,
// no audio files. One clear job: make noise, safely, after a user gesture.

let ctx = null;
let muted = false;

export function initAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, duration, type, gainValue, when = 0) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration);
  } catch { /* sound is decoration; never break the game */ }
}

function noiseBurst(duration, gainValue) {
  if (!ctx || muted) return;
  try {
    const len = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
  } catch { /* sound is decoration */ }
}

export function playKick() {
  tone(150, 0.09, 'sine', 0.25);
  noiseBurst(0.06, 0.12);
}

export function playWhistle(long = false) {
  tone(2350, long ? 0.5 : 0.18, 'square', 0.06);
  tone(2350, long ? 0.5 : 0.18, 'square', 0.06, long ? 0.55 : 0.22);
  if (long) tone(2350, 0.7, 'square', 0.06, 1.1);
}

export function playCheer() {
  noiseBurst(1.4, 0.3);
  tone(660, 0.5, 'triangle', 0.05);
  tone(880, 0.6, 'triangle', 0.05, 0.15);
}
