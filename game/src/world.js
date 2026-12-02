// HARVESTIDE — the world: state, seasons, growth, weeds, wither, festival.
// One job: the simulation. DOM-free on purpose: drive.mjs runs it in Node, and
// the browser renders it. Rendering never mutates state; input only issues commands.
import {
  BED_COUNT, CAN_CAPACITY, FESTIVAL_BONUS_PER_PUMPKIN, LOSE_WITHERED,
  SEASON_SECONDS, SEED_DEFAULT, START_TILLED, WEATHER, WEED_SPAWN_SECONDS,
  WEED_WITHER_SECONDS, RIPE_WITHER_SECONDS, WET_DRY_SECONDS, WIN_GOLD,
  WIN_HARVEST, CROPS, gradeFor,
} from './config.js';
import { makeRng, rngInt } from './random.js';
import { stageOf } from './crops.js';
import { freshInventory } from './inventory.js';

// Garden geometry (canvas 1280x800). Beds: 4 cols x 2 rows; first row tilled.
export const BED_W = 200;
export const BED_H = 120;
export const BED_RECTS = [];
for (let i = 0; i < BED_COUNT; i++) {
  const col = i % 4;
  const row = Math.floor(i / 4);
  BED_RECTS.push({ x: 200 + col * 220, y: 150 + row * 160, w: BED_W, h: BED_H,
    cx: 300 + col * 220, cy: 210 + row * 160 });
}
export const WELL_RECT = { x: 60, y: 170, w: 110, h: 110, cx: 115, cy: 225 };
export const STALL_RECT = { x: 1110, y: 160, w: 150, h: 130, cx: 1185, cy: 225 };
export const PLAYER_START = { x: 640, y: 480 };

function freshBed(i) {
  return { tilled: i < START_TILLED, crop: null, growth: 0, wet: 0,
    weed: false, weedT: 0, ripeT: 0, withered: false };
}

export function newRun(seed) {
  const s = seed === undefined ? SEED_DEFAULT : seed;
  return {
    seed: s,
    rng: makeRng(s),
    time: 0,
    season: 0,
    seasonT: 0,
    beds: Array.from({ length: BED_COUNT }, (_, i) => freshBed(i)),
    player: { x: PLAYER_START.x, y: PLAYER_START.y, tool: 'can', water: CAN_CAPACITY, moveTarget: null },
    inv: freshInventory(),
    harvestedTotal: 0,
    withered: 0,
    pumpkinsTotal: 0,
    autumnPumpkins: 0,
    seasonPumpkinsPlanted: 0,
    festivalBonus: 0,
    perSeason: [0, 1, 2, 3].map(() => ({ harvested: 0, withered: 0 })),
    ribbons: { firstSprout: false, greenThumb: false, bountiful: false,
      festivalPrize: false, weedFree: false, goldenPumpkin: false },
    phase: 'menu',
    choiceFor: -1,
    paused: false,
    frozen: false,
    muted: false,
    won: false,
    grade: '-',
    loseReason: '',
    weedIn: WEED_SPAWN_SECONDS,
    sproutSeen: false,
  };
}

export function startRun(state) {
  state.phase = 'play';
}

function witherBed(state, i) {
  const bed = state.beds[i];
  bed.crop = null;
  bed.growth = 0;
  bed.ripeT = 0;
  bed.weed = false;
  bed.weedT = 0;
  bed.withered = true;
  state.withered += 1;
  state.perSeason[state.season].withered += 1;
  if (state.withered >= LOSE_WITHERED) {
    state.phase = 'end';
    state.won = false;
    state.grade = '-';
    state.loseReason = 'withered';
  }
}

function spawnWeed(state) {
  // A weed lands on a random dry bed, preferring one with a crop.
  const dry = [];
  const dryCrop = [];
  state.beds.forEach((bed, i) => {
    if (!bed.tilled || bed.weed || bed.withered || bed.wet > 0.01) return;
    if (bed.crop) dryCrop.push(i);
    else dry.push(i);
  });
  const pool = dryCrop.length > 0 ? dryCrop : dry;
  if (pool.length === 0) return;
  const i = pool[rngInt(state.rng, pool.length)];
  state.beds[i].weed = true;
  state.beds[i].weedT = 0;
}

function endSeason(state) {
  const s = state.season;
  // A full season with nothing withered earns the weed-free ribbon.
  if (state.perSeason[s].withered === 0) state.ribbons.weedFree = true;
  if (s === 2) {
    // Harvest Festival at the end of Autumn: +3 gold per pumpkin harvested in Autumn.
    state.festivalBonus = FESTIVAL_BONUS_PER_PUMPKIN * state.autumnPumpkins;
    state.inv.gold += state.festivalBonus;
    if (state.autumnPumpkins >= 3) state.ribbons.festivalPrize = true;
  }
  if (s === 3) {
    // The year ends: win is harvest >= 12 AND gold >= 40.
    state.won = state.harvestedTotal >= WIN_HARVEST && state.inv.gold >= WIN_GOLD;
    state.grade = gradeFor(state.harvestedTotal, state.inv.gold);
    state.phase = 'end';
    return;
  }
  state.season = s + 1;
  state.seasonT = 0;
  state.seasonPumpkinsPlanted = 0;
  state.phase = 'choice';
  state.choiceFor = state.season;
}

// One fixed step (dt = 1/60). Only advances while the game is in play.
export function tick(state, dt) {
  if (state.phase !== 'play' || state.frozen || state.paused) return;
  state.time += dt;
  state.seasonT += dt;
  const weather = WEATHER[state.season];
  for (const bed of state.beds) {
    if (!bed.tilled) continue;
    // Spring rain keeps every bed wet; otherwise beds dry out (Summer 2x faster).
    if (weather.id === 'rain') bed.wet = 1;
    else if (bed.wet > 0) bed.wet = Math.max(0, bed.wet - (dt / WET_DRY_SECONDS) * weather.dryMul);
    if (bed.crop && bed.wet > 0 && !bed.withered) {
      bed.growth = Math.min(1, bed.growth + (dt * weather.growth) / CROPS[bed.crop].grow);
      if (!state.sproutSeen && stageOf(bed.growth) >= 1) {
        state.sproutSeen = true;
        state.ribbons.firstSprout = true;
      }
    }
    if (bed.crop && bed.growth >= 1) {
      bed.ripeT += dt;
      if (bed.ripeT >= RIPE_WITHER_SECONDS) witherBed(state, state.beds.indexOf(bed));
    }
    if (bed.weed) {
      bed.weedT += dt;
      if (bed.weedT >= WEED_WITHER_SECONDS && bed.crop) witherBed(state, state.beds.indexOf(bed));
    }
    if (state.phase !== 'play') return;
  }
  state.weedIn -= dt;
  if (state.weedIn <= 0) {
    spawnWeed(state);
    state.weedIn = WEED_SPAWN_SECONDS;
  }
  if (state.seasonT >= SEASON_SECONDS) endSeason(state);
}

// The part of the state that decides a run (for determinism checks + save).
export function serializable(state) {
  return {
    seed: state.seed, time: state.time, season: state.season, seasonT: state.seasonT,
    beds: state.beds, inv: state.inv, harvestedTotal: state.harvestedTotal,
    withered: state.withered, pumpkinsTotal: state.pumpkinsTotal,
    autumnPumpkins: state.autumnPumpkins, festivalBonus: state.festivalBonus,
    perSeason: state.perSeason, ribbons: state.ribbons, phase: state.phase,
    won: state.won, grade: state.grade, rng: state.rng,
  };
}

export function stateHash(state) {
  const json = JSON.stringify(serializable(state));
  let h = 5381;
  for (let i = 0; i < json.length; i++) h = ((h << 5) + h + json.charCodeAt(i)) >>> 0;
  return h.toString(16);
}

export function stageCounts(state) {
  const counts = [0, 0, 0, 0];
  let empty = 0;
  let ripePumpkin = 0;
  let ripeTomato = 0;
  for (const bed of state.beds) {
    if (!bed.crop) { empty += 1; continue; }
    counts[stageOf(bed.growth)] += 1;
    if (stageOf(bed.growth) === 3 && bed.crop === 'pumpkin') ripePumpkin += 1;
    if (stageOf(bed.growth) === 3 && bed.crop === 'tomato') ripeTomato += 1;
  }
  return { stages: counts, empty, ripePumpkin, ripeTomato };
}
