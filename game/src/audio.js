// Synthesised sound: every effect is a few WebAudio oscillators, no files.
// A low war-drum marks enemy activations, a bright pluck marks hero turns,
// and hazard kills get the big boom they deserve.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  amp.gain.setValueAtTime(gain, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

export const sfx = {
  select() { tone(660, 0.08, 'triangle', 0.08); },
  move() { tone(330, 0.12, 'sine', 0.07, 440); },
  strike() { tone(180, 0.16, 'square', 0.1, 70); },
  shove() { tone(120, 0.22, 'sawtooth', 0.09, 55); },
  hazard() { tone(90, 0.4, 'sawtooth', 0.14, 40); tone(520, 0.3, 'triangle', 0.08, 180); },
  miss() { tone(900, 0.14, 'sine', 0.05, 500); },
  heal() { tone(523, 0.25, 'sine', 0.09); setTimeout(() => tone(784, 0.3, 'sine', 0.09), 90); },
  ignite() { tone(200, 0.35, 'sawtooth', 0.1, 900); },
  explosion() {
    tone(160, 0.55, 'sawtooth', 0.2, 32);
    tone(70, 0.7, 'sine', 0.24, 28);
    tone(900, 0.18, 'square', 0.07, 120);
  },
  enemyTurn() { tone(98, 0.3, 'sine', 0.16, 65); },
  heroTurn() { tone(587, 0.14, 'triangle', 0.09); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.11), i * 130)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.11), i * 160)); },
};
