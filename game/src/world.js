// HARVESTIDE v2 — the world: state, seasons, growth, weeds, pests,
// festivals, ribbons and the win/lose line. Pure logic, no DOM: the same
// step function runs in the browser loop and in the Node self-test.
// Fixed timestep (STEP), seeded RNG only — a run replays identically.

import {
  SEED, STEP, SEASON_SECONDS, SEASONS, PLOT_COUNT, PLOTS_TILLED_START,
  CAN_MAX, SPRAY_MAX, SPRAY_REFILL_GOLD, WIN_HARVEST, WIN_GOLD,
  LOSE_WITHERED, WEED_EVERY_S, WEED_WITHER_S, PEST_EVERY_S,
  PEST_WITHER_S, RIPE_WITHER_S, WEATHER, WINTER_PREMIUM, FESTIVALS,
  GARDEN_X, GARDEN_Y, PLOT_W, PLOT_H, PLOT_GAP_X, PLOT_GAP_Y,
  PLOTS_COLS,
} from './config.js';
import { makeRng, pickIndex } from './random.js';
import { CROPS, CROP_KEYS, SEED_PACKS, RIBBONS, stageOf } from './crops.js';
import {
  makeInventory, spendSeed, addSeeds, recordHarvest, recordWithered,
  distinctCropsHarvested,
} from './inventory.js';
import { makePest, PEST_KEYS, pestWithersCrop } from './pests.js';

export function bedCenter(index) {
  const col = index % PLOTS_COLS;
  const row = Math.floor(index / PLOTS_COLS);
  return {
    x: GARDEN_X + col * (PLOT_W + PLOT_GAP_X) + PLOT_W / 2,
    y: GARDEN_Y + row * (PLOT_H + PLOT_GAP_Y) + PLOT_H / 2,
  };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const beds = [];
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    beds.push({
      tilled: i < PLOTS_TILLED_START,
      crop: null, // { key, growth, wet, ripeAge }
      weed: null, // { age }
      pest: null, // { kind, age, wobble }
      soilShade: (seed + i * 7 + Math.floor(i / 4) * 3) % 4,
    });
  }
  const ribbons = {};
  for (const r of RIBBONS) ribbons[r.key] = false;
  return {
    seed,
    rng,
    tick: 0,
    time: 0,
    seasonIndex: 0,
    seasonTime: 0,
    beds,
    inv: makeInventory(),
    stock: {}, // unsold harvested crops by type (sell at the stall)
    player: { x: GARDEN_X + PLOT_W / 2, y: GARDEN_Y + PLOT_H * 2 + 60, tool: 'can', cropSel: 'tomato', moveTarget: null },
    weedTimer: WEED_EVERY_S,
    pestTimer: PEST_EVERY_S,
    phase: 'menu', // menu | play | choice | end
    choiceSeason: null,
    result: null, // 'win' | 'lose'
    grade: null,
    ribbons,
    ribbonsEarned: 0,
    pestsCleared: 0,
    weedsCleared: 0,
    pumpkinsTotal: 0,
    autumnPumpkins: 0,
    springFairBonus: 0,
    harvestFestivalBonus: 0,
    seasonWitheredStart: 0,
    toast: '',
    toastT: 0,
    endStats: null,
    choiceGoldAtOpen: 0,
    choiceHarvestAtOpen: 0,
  };
}

export function resetWorld(state) {
  const fresh = createWorld(state.seed);
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
}

export function seasonName(state) {
  return SEASONS[state.seasonIndex];
}

export function weatherNow(state) {
  return WEATHER[state.seasonIndex];
}

export function seasonTimeLeft(state) {
  return Math.max(0, SEASON_SECONDS - state.seasonTime);
}

export function stockCount(state) {
  let n = 0;
  for (const key of CROP_KEYS) n += state.stock[key] || 0;
  return n;
}

function awardRibbon(state, key) {
  if (!state.ribbons[key]) {
    state.ribbons[key] = true;
    state.ribbonsEarned += 1;
    return true;
  }
  return false;
}

function checkRibbons(state) {
  const inv = state.inv;
  if (state.ribbonsEarned < RIBBONS.length) {
    for (const bed of state.beds) {
      if (bed.crop && stageOf(bed.crop.growth) >= 1) awardRibbon(state, 'firstSprout');
    }
    if (inv.harvestedTotal >= 1) awardRibbon(state, 'greenThumb');
    if (inv.harvestedTotal >= WIN_HARVEST) awardRibbon(state, 'bountiful');
    if (state.autumnPumpkins >= 3) awardRibbon(state, 'festivalPrize');
    if (state.pumpkinsTotal >= 3) awardRibbon(state, 'goldenPumpkin');
    if (state.pestsCleared >= 3) awardRibbon(state, 'pestPatrol');
    if (distinctCropsHarvested(inv) >= CROP_KEYS.length) awardRibbon(state, 'twelveCrop');
    if (inv.harvestedBySeason[0] >= 3) awardRibbon(state, 'springFair');
    if (state.beds.every((b) => b.tilled)) awardRibbon(state, 'fullField');
  }
}

function witherCrop(state, bed, seasonIndex) {
  bed.crop = null;
  bed.pest = null;
  bed.weed = null;
  recordWithered(state.inv, seasonIndex);
}

function endSeason(state) {
  const s = state.seasonIndex;
  const inv = state.inv;
  // A full season with zero withered earns WEED-FREE SEASON.
  if (inv.witheredBySeason[s] === 0) awardRibbon(state, 'weedFree');
  // Festivals pay at the end of their season.
  for (const fest of FESTIVALS) {
    if (fest.season !== s) continue;
    if (fest.key === 'springFair') {
      const bonus = fest.bonusPer * inv.harvestedBySeason[0];
      state.springFairBonus = bonus;
      inv.gold += bonus;
    }
    if (fest.key === 'harvestFestival') {
      const bonus = fest.bonusPer * state.autumnPumpkins;
      state.harvestFestivalBonus = bonus;
      inv.gold += bonus;
    }
  }
  if (s >= SEASONS.length - 1) {
    finishRun(state);
    return;
  }
  state.seasonIndex = s + 1;
  state.seasonTime = 0;
  // The Autumn choice opens at the start of Autumn, before play resumes.
  if (state.seasonIndex === 2) {
    state.phase = 'choice';
    state.choiceSeason = 2;
    state.choiceGoldAtOpen = inv.gold;
    state.choiceHarvestAtOpen = inv.harvestedTotal;
  }
}

export function resolveChoice(state, packIndex) {
  if (state.phase !== 'choice') return false;
  if (packIndex >= 0 && packIndex < SEED_PACKS.length) {
    const pack = SEED_PACKS[packIndex];
    if (state.inv.gold >= pack.price) {
      state.inv.gold -= pack.price;
      addSeeds(state.inv, pack.crop, pack.seeds);
      state.toast = `${pack.name}: -${pack.price} gold, +${pack.seeds} ${pack.crop} seeds`;
      state.toastT = 3;
    } else {
      state.toast = 'Not enough gold for that pack.';
      state.toastT = 2;
      return false;
    }
  }
  state.phase = 'play';
  state.choiceSeason = null;
  return true;
}

function gradeOf(harvested, gold) {
  if (harvested >= 18 && gold >= 80) return 'S';
  if (harvested >= 14 && gold >= 55) return 'A';
  return 'B';
}

function finishRun(state) {
  const inv = state.inv;
  const win = inv.harvestedTotal >= WIN_HARVEST && inv.gold >= WIN_GOLD;
  state.result = win ? 'win' : 'lose';
  state.grade = gradeOf(inv.harvestedTotal, inv.gold);
  state.phase = 'end';
  state.endStats = {
    harvested: inv.harvestedTotal,
    gold: inv.gold,
    withered: inv.withered,
    bySeason: inv.harvestedBySeason.slice(),
    witheredBySeason: inv.witheredBySeason.slice(),
    springFairBonus: state.springFairBonus,
    harvestFestivalBonus: state.harvestFestivalBonus,
    pumpkins: state.pumpkinsTotal,
    pestsCleared: state.pestsCleared,
    weedsCleared: state.weedsCleared,
    ribbonsEarned: state.ribbonsEarned,
    grade: state.grade,
    result: state.result,
    seed: state.seed,
  };
}

function spawnWeed(state) {
  const dry = [];
  for (let i = 0; i < state.beds.length; i += 1) {
    const bed = state.beds[i];
    if (bed.tilled && !bed.weed && (!bed.crop || bed.crop.wet < 0.5)) dry.push(i);
  }
  if (dry.length === 0) return;
  const bed = state.beds[dry[pickIndex(state.rng, dry.length)]];
  bed.weed = { age: 0 };
}

function spawnPest(state) {
  const withCrop = [];
  for (let i = 0; i < state.beds.length; i += 1) {
    const bed = state.beds[i];
    if (bed.crop && !bed.pest) withCrop.push(i);
  }
  if (withCrop.length === 0) return;
  const bed = state.beds[withCrop[pickIndex(state.rng, withCrop.length)]];
  bed.pest = makePest(PEST_KEYS[pickIndex(state.rng, PEST_KEYS.length)], state.rng);
}

// One fixed-timestep tick. `input` is { mx, my, tend } from the player
// (keyboard, mouse or autopilot); growth, spawns and the season clock run here.
export function stepWorld(state, dt, input) {
  if (state.phase === 'menu' || state.phase === 'end') return;
  if (state.phase === 'choice') return; // the clock pauses while choosing

  state.tick += 1;
  state.time += dt;
  state.seasonTime += dt;
  if (state.toastT > 0) state.toastT -= dt;

  // --- player movement + tend (player.js owns the verbs) ---
  // Imported lazily through the injected hooks to keep this module DOM-free
  // and free of a circular import: the caller passes the resolved actions.
  if (input && typeof input.apply === 'function') input.apply(state, dt);

  const weather = weatherNow(state);
  const inv = state.inv;

  // --- growth, drying, weeds, pests, ripening ---
  for (const bed of state.beds) {
    if (!bed.crop) continue;
    const crop = bed.crop;
    // Rain re-wets; otherwise beds dry out (faster in Summer heat).
    if (state.seasonIndex === 0) crop.wet = Math.min(1, crop.wet + dt * 0.25);
    else crop.wet = Math.max(0, crop.wet - dt * (1 / 45) * weather.dry);
    const blocked = bed.pest !== null || bed.weed !== null;
    if (!blocked && crop.wet > 0.15 && crop.growth < 1) {
      crop.growth = Math.min(1, crop.growth + dt * weather.growth / CROPS[crop.key].growS);
    }
    if (crop.growth >= 1) {
      crop.ripeAge += dt;
      if (crop.ripeAge >= RIPE_WITHER_S) witherCrop(state, bed, state.seasonIndex);
    }
    if (bed.weed) {
      bed.weed.age += dt;
      if (bed.weed.age >= WEED_WITHER_S) witherCrop(state, bed, state.seasonIndex);
    }
    if (bed.pest) {
      bed.pest.age += dt;
      if (pestWithersCrop(bed.pest)) witherCrop(state, bed, state.seasonIndex);
    }
  }

  // --- spawns ---
  state.weedTimer -= dt;
  if (state.weedTimer <= 0) {
    state.weedTimer = WEED_EVERY_S;
    spawnWeed(state);
  }
  state.pestTimer -= dt;
  if (state.pestTimer <= 0) {
    state.pestTimer = PEST_EVERY_S;
    spawnPest(state);
  }

  checkRibbons(state);

  // --- lose check: too many withered crops ends the year at once ---
  if (inv.withered >= LOSE_WITHERED && state.phase === 'play') {
    finishRun(state);
    return;
  }

  // --- season clock ---
  if (state.seasonTime >= SEASON_SECONDS) {
    endSeason(state);
  }
}

// --- player verbs (kept here so the sim and the browser share one truth) ---

export function nearestBed(state, x, y, maxDist) {
  let best = -1;
  let bestD = maxDist;
  for (let i = 0; i < state.beds.length; i += 1) {
    const c = bedCenter(i);
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

export function tendBed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed) return 'nothing';
  const tool = state.player.tool;
  const inv = state.inv;
  if (tool === 'hoe') {
    if (!bed.tilled) {
      bed.tilled = true;
      state.toast = 'Tilled a new plot.';
      state.toastT = 1.5;
      checkRibbons(state);
      return 'till';
    }
    if (bed.weed) {
      bed.weed = null;
      state.weedsCleared += 1;
      state.toast = 'Weed cleared.';
      state.toastT = 1.5;
      return 'weed';
    }
    return 'nothing';
  }
  if (tool === 'spray') {
    if (bed.pest) {
      if (inv.spray <= 0) {
        state.toast = 'Spray empty — refill at the well (2 gold).';
        state.toastT = 2;
        return 'empty';
      }
      inv.spray -= 1;
      bed.pest = null;
      state.pestsCleared += 1;
      state.toast = 'Pest sprayed.';
      state.toastT = 1.5;
      checkRibbons(state);
      return 'spray';
    }
    return 'nothing';
  }
  // watering can
  if (bed.crop) {
    if (bed.crop.growth >= 1) {
      return harvestBed(state, bedIndex);
    }
    if (inv.water <= 0) {
      state.toast = 'Can is empty — refill at the well.';
      state.toastT = 2;
      return 'empty';
    }
    if (bed.crop.wet >= 0.99) return 'nothing';
    inv.water -= 1;
    bed.crop.wet = 1;
    return 'water';
  }
  if (bed.tilled) {
    const sel = state.player.cropSel;
    if (!spendSeed(inv, sel)) {
      state.toast = `No ${sel} seeds left.`;
      state.toastT = 2;
      return 'noseed';
    }
    bed.crop = { key: sel, growth: 0, wet: 0.6, ripeAge: 0 };
    state.toast = `Planted ${CROPS[sel].name}.`;
    state.toastT = 1.5;
    return 'plant';
  }
  return 'nothing';
}

export function harvestBed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed || !bed.crop || bed.crop.growth < 1) return 'nothing';
  const key = bed.crop.key;
  bed.crop = null;
  state.stock[key] = (state.stock[key] || 0) + 1;
  recordHarvest(state.inv, key, state.seasonIndex);
  if (key === 'pumpkin') {
    state.pumpkinsTotal += 1;
    if (state.seasonIndex === 2) state.autumnPumpkins += 1;
  }
  state.toast = `Harvested ${CROPS[key].name} (+1). Sell at the stall.`;
  state.toastT = 1.5;
  checkRibbons(state);
  return 'harvest';
}

export function sellStock(state) {
  const inv = state.inv;
  let gold = 0;
  let n = 0;
  for (const key of CROP_KEYS) {
    const count = state.stock[key] || 0;
    if (count === 0) continue;
    let price = CROPS[key].sellGold;
    if (state.seasonIndex === 3) price += WINTER_PREMIUM;
    gold += price * count;
    n += count;
    state.stock[key] = 0;
  }
  if (n === 0) return 'nothing';
  inv.gold += gold;
  inv.soldTotal += n;
  state.toast = `Sold ${n} crops for ${gold} gold.`;
  state.toastT = 2;
  return 'sell';
}

export function refillAtWell(state) {
  const inv = state.inv;
  if (inv.water < CAN_MAX) {
    inv.water = CAN_MAX;
    state.toast = 'Can refilled at the well.';
    state.toastT = 1.5;
    return 'water-refill';
  }
  if (inv.spray < SPRAY_MAX && inv.gold >= SPRAY_REFILL_GOLD) {
    inv.gold -= SPRAY_REFILL_GOLD;
    inv.spray = SPRAY_MAX;
    state.toast = `Spray refilled (-${SPRAY_REFILL_GOLD} gold).`;
    state.toastT = 1.5;
    return 'spray-refill';
  }
  if (inv.spray < SPRAY_MAX) {
    state.toast = 'Need 2 gold to refill the spray.';
    state.toastT = 2;
    return 'nogold';
  }
  return 'nothing';
}

export function snapshot(state) {
  return JSON.parse(JSON.stringify({
    seed: state.seed,
    tick: state.tick,
    time: state.time,
    seasonIndex: state.seasonIndex,
    seasonTime: state.seasonTime,
    beds: state.beds.map((b) => ({
      tilled: b.tilled,
      crop: b.crop ? { key: b.crop.key, growth: +b.crop.growth.toFixed(3), wet: +b.crop.wet.toFixed(2) } : null,
      weed: !!b.weed,
      pest: b.pest ? b.pest.kind : null,
    })),
    gold: state.inv.gold,
    water: state.inv.water,
    spray: state.inv.spray,
    seeds: state.inv.seeds,
    harvested: state.inv.harvestedTotal,
    withered: state.inv.withered,
    pestsCleared: state.pestsCleared,
    ribbons: state.ribbonsEarned,
    phase: state.phase,
    result: state.result,
  }));
}
