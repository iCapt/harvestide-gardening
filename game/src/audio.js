// HARVESTIDE v2 — tiny WebAudio bleeps. Original synthesized sounds only,
// no sound files, no network. M toggles mute.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (typeof window === 'undefined') return;
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

export function blip(kind) {
  if (muted || !ctx) return;
  const table = {
    plant: [520, 0.07],
    water: [340, 0.09],
    harvest: [660, 0.1],
    sell: [880, 0.12],
    spray: [240, 0.08],
    till: [300, 0.08],
    ribbon: [990, 0.16],
    error: [160, 0.12],
  };
  const entry = table[kind] || table.plant;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = entry[0];
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + entry[1]);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + entry[1]);
  } catch {
    // Audio is decoration; a failure must never break the game.
  }
}
