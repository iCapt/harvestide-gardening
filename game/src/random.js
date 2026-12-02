// HARVESTIDE — seeded RNG. One job: deterministic randomness (SAME SEED replays
// the same garden). mulberry32; the state is one number, so it serializes to JSON.

// The rng lives inside the game state as { s: <uint32> }; every roll mutates it.
export function makeRng(seed) {
  return { s: (seed >>> 0) || 1 };
}

export function rngNext(r) {
  r.s = (r.s + 0x6d2b79f5) >>> 0;
  let t = r.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function rngInt(r, n) {
  return Math.floor(rngNext(r) * n);
}

export function rngPick(r, arr) {
  return arr[rngInt(r, arr.length)];
}
