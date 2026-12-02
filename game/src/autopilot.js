// HARVESTIDE — the autopilot. One job: play the game well, on the same actions a
// human uses (player.js bed actions), so a scripted run proves the real mechanics.
// Policy: one action a second (a gardener walks between beds); succession planting
// for pumpkins — two early in Summer, two more at Summer +30s, so they ripen
// through Autumn instead of all on the same day.
import { buyPack, sellAll } from './inventory.js';
import {
  clearWeed, clearWithered, harvestBed, plantBed, refillCan, tillBed, waterBed,
} from './player.js';
import { isRipe } from './crops.js';
import { tick } from './world.js';

const DT = 1 / 60;

function chooseCrop(state) {
  const seeds = state.inv.seeds;
  if (state.season === 3) return seeds.tomato > 0 ? 'tomato' : null; // Winter: only tomato can ripen
  if (state.season === 1) {
    // Summer: pumpkins in two waves (succession planting), then tomato, then carrot.
    if (seeds.pumpkin > 0 && state.seasonPumpkinsPlanted < 2 && state.seasonT < 10) return 'pumpkin';
    if (seeds.pumpkin > 0 && state.seasonPumpkinsPlanted < 4 && state.seasonT >= 30) return 'pumpkin';
    if (seeds.tomato > 0) return 'tomato';
    if (seeds.carrot > 0) return 'carrot';
    return null;
  }
  // Spring and Autumn: fast crops first; pumpkins are saved for Summer.
  if (seeds.tomato > 0) return 'tomato';
  if (seeds.carrot > 0) return 'carrot';
  return null;
}

function choosePack(state) {
  const gold = state.inv.gold;
  const afford = (cost) => gold >= cost;
  if (state.choiceFor === 1) {
    // Into Summer: pumpkin seeds feed the Autumn festival.
    if (afford(10)) return 'pumpkin';
    if (afford(8)) return 'carrot';
    if (afford(6)) return 'tomato';
    return null;
  }
  if (state.choiceFor === 2) {
    // Into Autumn: fast tomatoes turn over before Winter.
    if (afford(6)) return 'tomato';
    if (afford(8)) return 'carrot';
    if (afford(10)) return 'pumpkin';
    return null;
  }
  // Into Winter: nothing ripens reliably — take no pack.
  return null;
}

// One autopilot action per second. Returns false when the run is over.
export function autopilotStep(state, dt, opts) {
  if (state.phase === 'choice') {
    if (opts && opts.autoChoose === false) return false;
    const pack = choosePack(state);
    if (pack) buyPack(state, pack);
    state.phase = 'play';
    return true;
  }
  if (state.phase !== 'play') return false;
  state.autoCooldown = (state.autoCooldown || 0) - dt;
  if (state.autoCooldown > 0) return true;
  const acted = autopilotAct(state);
  if (acted) state.autoCooldown = 1;
  return true;
}

function autopilotAct(state) {
  const beds = state.beds;
  // 1. Dead crops and weeds first — they wither the garden.
  for (let i = 0; i < beds.length; i++) if (beds[i].withered) return clearWithered(state, i);
  for (let i = 0; i < beds.length; i++) if (beds[i].weed) return clearWeed(state, i);
  // 2. Harvest what is ripe.
  for (let i = 0; i < beds.length; i++) if (isRipe(beds[i])) return harvestBed(state, i);
  // 3. Water dry planted beds (refill at the well when the can is empty).
  for (let i = 0; i < beds.length; i++) {
    if (beds[i].crop && !beds[i].withered && beds[i].wet < 0.5) {
      if (state.player.water <= 0) return refillCan(state);
      return waterBed(state, i);
    }
  }
  // 4. Plant empty tilled beds.
  for (let i = 0; i < beds.length; i++) {
    if (beds[i].tilled && !beds[i].crop && !beds[i].withered) {
      const crop = chooseCrop(state);
      if (crop) return plantBed(state, i, crop);
    }
  }
  // 5. Till the remaining beds.
  for (let i = 0; i < beds.length; i++) if (!beds[i].tilled) return tillBed(state, i);
  // 6. Sell the harvest (same inventory path as the stall).
  const unsold = state.inv.harvest.tomato + state.inv.harvest.carrot + state.inv.harvest.pumpkin;
  if (unsold > 0) {
    sellAll(state);
    return true;
  }
  return false;
}

// Run the autopilot until sim time `until`, the year ends, or (with autoChoose
// false) a season-change choice appears. onSecond(state) fires each sim second.
export function runAutopilot(state, until, opts = {}) {
  let lastSecond = -1;
  let guard = 0;
  while (state.time < until && state.phase !== 'end' && guard < 60000) {
    guard += 1;
    if (!autopilotStep(state, DT, opts)) break;
    tick(state, DT);
    const s = Math.floor(state.time);
    if (s !== lastSecond) {
      lastSecond = s;
      if (opts.onSecond) opts.onSecond(state);
    }
  }
  return state;
}

export function winRunSummary(state) {
  return {
    harvested: state.harvestedTotal,
    gold: state.inv.gold,
    grade: state.grade,
    won: state.won,
    withered: state.withered,
    pumpkins: state.pumpkinsTotal,
    autumnPumpkins: state.autumnPumpkins,
    festivalBonus: state.festivalBonus,
    perSeason: state.perSeason.map((p) => ({ ...p })),
    ribbons: { ...state.ribbons },
    time: state.time,
  };
}
