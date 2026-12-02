// HARVESTIDE v2 — seeded RNG (mulberry32). All randomness in the game flows
// through this so a run replays identically from its seed (SAME SEED rule).

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickIndex(rng, n) {
  return Math.floor(rng() * n);
}
