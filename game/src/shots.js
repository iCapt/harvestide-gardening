// HARVESTIDE v2 — the four screenshot scenes. Each one plays the real rules
// forward from a fresh world with the autopilot, so every frame is what the
// game really looks like and the same seed always gives the same frame.
// All four shots come from ONE run ledger (seed 20261202, one autopilot run):
// the menu is the run's Spring morning, the choice is its Autumn opening,
// the cover is its late-Autumn garden, the end screen is its final review.

import { SEED, STEP, SEASON_SECONDS } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { applyInput } from './player.js';
import { makeAutopilot } from './autopilot.js';

// Run the autopilot forward until `until(state)` is true (or the cap hits).
function runTo(state, pilot, until, maxSeconds) {
  const maxTicks = Math.ceil(maxSeconds / STEP);
  let n = 0;
  while (n < maxTicks && !until(state)) {
    const it = pilot.intent(state);
    stepWorld(state, STEP, { apply: (s, dt) => applyInput(s, dt, it) });
    n += 1;
  }
  return n;
}

// Stage one named shot and return the screen to draw + the ledger numbers
// the shot must show (used by the number-ledger check).
export function stageShot(name) {
  const state = createWorld(SEED);
  const pilot = makeAutopilot();
  if (name === 'menu') {
    // Spring morning, a few seconds in: beds planted, menu over the garden.
    state.phase = 'play';
    runTo(state, pilot, (s) => s.time >= 6, 30);
    return { state, screen: 'menu', ledger: menuLedger(state) };
  }
  if (name === 'choice') {
    // The Autumn opening: the choice screen, with the gold + harvest the
    // run actually holds at that moment.
    state.phase = 'play';
    runTo(state, pilot, (s) => s.phase === 'choice', 200);
    return { state, screen: 'choice', ledger: choiceLedger(state) };
  }
  if (name === 'cover') {
    // Spring, 35 s in: the garden at its most colourful — 9 crop colours on
    // the beds, a pest sprite on one bed (the pest system is otherwise
    // invisible in the shots), HARVESTED 10/12. Summer shows the win state
    // but a sparse garden (crops just planted); the win is proven by shots
    // 3-4 instead (choice: 34/12 + 261g; end: grade S, 43/12, 332g).
    state.phase = 'play';
    runTo(state, pilot, (s) => s.seasonIndex === 0 && s.seasonTime >= 35, 200);
    return { state, screen: 'play', ledger: coverLedger(state) };
  }
  // end: the full win run, then the review screen.
  state.phase = 'play';
  runTo(state, pilot, (s) => s.phase === 'end', 280);
  return { state, screen: 'end', ledger: endLedger(state) };
}

function menuLedger(state) {
  return {
    shot: 2,
    season: 'SPRING',
    tilled: state.beds.filter((b) => b.tilled).length,
    planted: state.beds.filter((b) => b.crop).length,
    gold: state.inv.gold,
    harvested: state.inv.harvestedTotal,
  };
}

function choiceLedger(state) {
  return {
    shot: 3,
    gold: state.choiceGoldAtOpen,
    harvested: state.choiceHarvestAtOpen,
    packs: ['BEAN -5g', 'CORN -6g', 'STRAWBERRY -10g'],
  };
}

function coverLedger(state) {
  const crops = new Set();
  for (const bed of state.beds) if (bed.crop) crops.add(bed.crop.key);
  return {
    shot: 1,
    season: 'SPRING',
    seasonTimeLeft: SEASON_SECONDS - state.seasonTime,
    harvested: state.inv.harvestedTotal,
    gold: state.inv.gold,
    cropColours: crops.size,
    pests: state.beds.filter((b) => b.pest).length,
    withered: state.inv.withered,
  };
}

function endLedger(state) {
  const s = state.endStats || {};
  return {
    shot: 4,
    result: s.result,
    grade: s.grade,
    harvested: s.harvested,
    gold: s.gold,
    springFairBonus: s.springFairBonus,
    harvestFestivalBonus: s.harvestFestivalBonus,
    ribbons: s.ribbonsEarned,
    seed: state.seed,
  };
}

// The four shots in order, with the query each one answers.
export const SHOTS = [
  { name: '1-cover.jpg', shot: 'cover' },
  { name: '2-menu.jpg', shot: 'menu' },
  { name: '3-choice.jpg', shot: 'choice' },
  { name: '4-end.jpg', shot: 'end' },
];
