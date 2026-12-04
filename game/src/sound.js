// Astral Drift — synthesised sound. Every effect is a WebAudio oscillator
// shaped in code: no audio files, no network, nothing to ship. Silent until
// the first user gesture (browsers demand it); screenshot staging never
// enables it, so headless renders stay quiet.
export function makeSound() {
  return { ctx: null, muted: false, thrustNodes: null };
}

function ensureCtx(sound) {
  if (sound.ctx) return sound.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    sound.ctx = new Ctx();
    return sound.ctx;
  } catch {
    return null;
  }
}

// Call from a user gesture (Enter / click) to unlock audio.
export function unlockAudio(sound) {
  const ctx = ensureCtx(sound);
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function blip(sound, freq, dur, type, gain, slideTo) {
  if (sound.muted) return;
  const ctx = ensureCtx(sound);
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain || 0.08, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

export function playScanTick(sound, progress) {
  blip(sound, 520 + progress * 620, 0.07, 'sine', 0.05);
}
export function playDiscovery(sound) {
  blip(sound, 440, 0.16, 'sine', 0.09, 880);
  setTimeout(() => blip(sound, 660, 0.22, 'sine', 0.08, 1320), 110);
}
export function playAnomaly(sound) {
  blip(sound, 220, 0.4, 'triangle', 0.1, 110);
  setTimeout(() => blip(sound, 330, 0.5, 'sine', 0.09, 660), 160);
}
export function playHit(sound) {
  blip(sound, 120, 0.18, 'sawtooth', 0.12, 55);
}
export function playDock(sound) {
  blip(sound, 523, 0.14, 'sine', 0.08);
  setTimeout(() => blip(sound, 784, 0.2, 'sine', 0.08), 130);
}
export function playWin(sound) {
  [523, 659, 784, 1047].forEach((f, i) => {
    setTimeout(() => blip(sound, f, 0.3, 'sine', 0.09), i * 140);
  });
}

// Looping engine hum while thrusting; call every frame with thrusting bool.
export function setThrustHum(sound, on) {
  if (sound.muted) on = false;
  const ctx = ensureCtx(sound);
  if (!ctx) return;
  if (on && !sound.thrustNodes) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 52;
    g.gain.value = 0.028;
    osc.connect(g).connect(ctx.destination);
    osc.start();
    sound.thrustNodes = { osc, g };
  } else if (!on && sound.thrustNodes) {
    try {
      sound.thrustNodes.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      sound.thrustNodes.osc.stop(ctx.currentTime + 0.2);
    } catch { /* already stopped */ }
    sound.thrustNodes = null;
  }
}
