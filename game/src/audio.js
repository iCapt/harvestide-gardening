// HARVESTIDE — original WebAudio bleeps. One job: tiny sounds, no sound files.
// Created lazily on the first user gesture; silent when the context is unavailable.
export function createAudio() {
  let ctx = null;
  let muted = false;
  const NOTES = {
    plant: 520, water: 660, harvest: 780, sell: 880, hoe: 300, ribbon: 990, error: 180, choice: 740,
  };

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function beep(freq, dur = 0.09) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.05, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      o.connect(g).connect(c.destination);
      o.start();
      o.stop(c.currentTime + dur);
    } catch (e) { /* sound is decoration; never break the game */ }
  }

  return {
    play(name) { if (NOTES[name]) beep(NOTES[name]); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
  };
}
