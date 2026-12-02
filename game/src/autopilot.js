// HARVESTIDE v2 — the autopilot. A deterministic policy that plays a full
// winning run: till, plant all twelve crops, water, clear weeds and pests,
// harvest ripe crops, sell at the stall, and pick a seed pack at the Autumn
// choice. It is the same policy the self-test runs in Node and shots.js
// uses to stage the four screenshots, so the run ledger is one run.

import { STEP } from './config.js';
import { CROP_KEYS } from './crops.js';
import { bedCenter, resolveChoice, stockCount, stepWorld } from './world.js';
import { wellCenter, stallCenter, applyInput } from './player.js';
import { TEND_REACH } from './player.js';

export function makeAutopilot() {
  // Planted counts are read from the world (beds + harvested + stock), never
  // from a local counter: a tend that waters is not a planting, and counting
  // it as one corrupts the first-round plan.
  function plantedCount(state, key) {
    let n = state.inv.harvestedByCrop[key] || 0;
    n += state.stock[key] || 0;
    for (const bed of state.beds) if (bed.crop && bed.crop.key === key) n += 1;
    return n;
  }

  function bedList(state, test) {
    const out = [];
    for (let i = 0; i < state.beds.length; i += 1) {
      if (test(state.beds[i], i)) out.push(i);
    }
    return out;
  }

  function nearest(state, indices) {
    let best = -1;
    let bestD = Infinity;
    for (const i of indices) {
      const c = bedCenter(i);
      const d = Math.hypot(c.x - state.player.x, c.y - state.player.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function moveTo(state, point) {
    const p = state.player;
    const dx = point.x - p.x;
    const dy = point.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 8) return { mx: 0, my: 0, arrived: true };
    return { mx: dx / d, my: dy / d, arrived: false };
  }

  function goBed(state, index) {
    const c = bedCenter(index);
    const d = Math.hypot(c.x - state.player.x, c.y - state.player.y);
    if (d <= TEND_REACH) return { mx: 0, my: 0, tend: true };
    const m = moveTo(state, c);
    return { mx: m.mx, my: m.my, tend: false };
  }

  function goPoint(state, point, radius) {
    const d = Math.hypot(point.x - state.player.x, point.y - state.player.y);
    if (d <= radius) return { mx: 0, my: 0, tend: true };
    const m = moveTo(state, point);
    return { mx: m.mx, my: m.my, tend: false };
  }

  // Which crop goes into the next empty bed? First round: one of each type
  // except pumpkin (saved for Summer, so it ripens in Autumn for the
  // festival). Then fast crops, pumpkins in Summer, only fast crops in Winter.
  function chooseCrop(state) {
    const inv = state.inv;
    const season = state.seasonIndex;
    const firstRound = [
      'tomato', 'bean', 'corn', 'carrot', 'strawberry',
      'lettuce', 'pepper', 'onion', 'potato', 'cucumber', 'blueberry',
    ];
    for (const key of firstRound) {
      if (plantedCount(state, key) === 0 && (inv.seeds[key] || 0) > 0) return key;
    }
    if (season === 1 && plantedCount(state, 'pumpkin') < 3 && (inv.seeds.pumpkin || 0) > 0) return 'pumpkin';
    if (season === 3) {
      for (const key of ['bean', 'tomato', 'lettuce']) {
        if ((inv.seeds[key] || 0) > 0) return key;
      }
    }
    if (season >= 1 && plantedCount(state, 'pumpkin') < 3 && (inv.seeds.pumpkin || 0) > 0) return 'pumpkin';
    const fast = [
      'bean', 'tomato', 'lettuce', 'pepper', 'onion',
      'corn', 'carrot', 'cucumber', 'strawberry', 'blueberry',
    ];
    let best = null;
    let bestN = Infinity;
    for (const key of fast) {
      if ((inv.seeds[key] || 0) > 0 && plantedCount(state, key) < bestN) {
        bestN = plantedCount(state, key);
        best = key;
      }
    }
    if (best) return best;
    for (const key of CROP_KEYS) if ((inv.seeds[key] || 0) > 0) return key;
    return null;
  }

  function pickPack(state) {
    const gold = state.inv.gold;
    if (gold >= 10) return 2; // strawberry pack
    if (gold >= 6) return 1; // corn pack
    if (gold >= 5) return 0; // bean pack
    return -1; // skip
  }

  // One tick of intent. The driver calls this, then steps the world with
  // the returned { mx, my, tend } (the world applies movement + tend).
  function intent(state) {
    if (state.phase === 'choice') {
      resolveChoice(state, pickPack(state));
      return { mx: 0, my: 0, tend: false };
    }
    if (state.phase !== 'play') return { mx: 0, my: 0, tend: false };

    const p = state.player;
    const inv = state.inv;

    // 1. Ripe crops first — a ripe crop withers after 30 s.
    const ripe = bedList(state, (b) => b.crop && b.crop.growth >= 1);
    if (ripe.length > 0) {
      p.tool = 'can';
      return goBed(state, nearest(state, ripe));
    }
    // 2. Pests — a pest withers its crop after 30 s.
    const pests = bedList(state, (b) => b.pest !== null);
    if (pests.length > 0) {
      if (inv.spray <= 0) {
        if (inv.gold >= 2) return goPoint(state, wellCenter(), 80);
      } else {
        p.tool = 'spray';
        return goBed(state, nearest(state, pests));
      }
    }
    // 3. Weeds.
    const weeds = bedList(state, (b) => b.weed !== null);
    if (weeds.length > 0) {
      p.tool = 'hoe';
      return goBed(state, nearest(state, weeds));
    }
    // 4. Empty can with thirsty crops — refill at the well (free).
    const thirsty = bedList(state, (b) => b.crop && b.crop.growth < 1 && b.crop.wet < 0.5);
    if (thirsty.length > 0 && inv.water <= 0) {
      p.tool = 'can';
      return goPoint(state, wellCenter(), 80);
    }
    // 5. Water thirsty crops.
    if (thirsty.length > 0) {
      p.tool = 'can';
      return goBed(state, nearest(state, thirsty));
    }
    // 6. Sell a stockpile at the stall.
    if (stockCount(state) >= 4) {
      return goPoint(state, stallCenter(), 110);
    }
    // 7. Plant in empty tilled beds.
    const empty = bedList(state, (b) => b.tilled && !b.crop);
    if (empty.length > 0) {
      const crop = chooseCrop(state);
      if (crop) {
        p.tool = 'can';
        p.cropSel = crop;
        const target = nearest(state, empty);
        return goBed(state, target);
      }
    }
    // 8. Till untilled plots.
    const untilled = bedList(state, (b) => !b.tilled);
    if (untilled.length > 0) {
      p.tool = 'hoe';
      return goBed(state, nearest(state, untilled));
    }
    // 9. Sell whatever is left, then wait by the well.
    if (stockCount(state) > 0) {
      return goPoint(state, stallCenter(), 110);
    }
    const m = moveTo(state, { x: 380, y: 420 });
    return { mx: m.mx, my: m.my, tend: false };
  }

  return { intent };
}

// Play a full run with a fresh autopilot. Returns ticks run + a planted
// snapshot (per crop: harvested + stock + still growing) proving the
// planting plan ran.
export function runWinRun(state) {
  const pilot = makeAutopilot();
  const maxTicks = Math.ceil(260 / STEP);
  let n = 0;
  while (n < maxTicks && state.phase !== 'end') {
    const it = pilot.intent(state);
    stepWorld(state, STEP, { apply: (s, dt) => applyInput(s, dt, it) });
    n += 1;
  }
  const planted = {};
  for (const key of CROP_KEYS) {
    planted[key] = (state.inv.harvestedByCrop[key] || 0) + (state.stock[key] || 0);
    for (const bed of state.beds) if (bed.crop && bed.crop.key === key) planted[key] += 1;
  }
  return { ticks: n, planted };
}
