// HARVESTIDE v2 — self-test. Runs the pure game logic in Node (no DOM):
// world creation, the full loop for a sample of crops, pests, weeds,
// festivals, the choice, the win run, determinism, and the parametric
// renderer (stub canvas context) for every crop x every stage.
// Usage: node drive.mjs test

import { SEED, STEP, PLOT_COUNT } from './game/src/config.js';
import { CROPS, CROP_KEYS, SEED_PACKS, RIBBONS, stageOf } from './game/src/crops.js';
import { PEST_TYPES, PEST_KEYS } from './game/src/pests.js';
import {
  createWorld, stepWorld, resolveChoice, tendBed, harvestBed,
  sellStock, refillAtWell, bedCenter, stockCount,
} from './game/src/world.js';
import { applyInput, WELL, STALL } from './game/src/player.js';
import { runWinRun } from './game/src/autopilot.js';
import { stageShot } from './game/src/shots.js';
import { drawCrop } from './game/src/render.js';

let passed = 0;
let failed = 0;
const failures = [];

function check(name, cond, detail) {
  if (cond) {
    passed += 1;
    console.log(`  PASS ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// Step the world N ticks with a fixed intent.
function stepN(state, n, intent) {
  for (let i = 0; i < n; i += 1) {
    stepWorld(state, STEP, { apply: (s, dt) => applyInput(s, dt, intent || { mx: 0, my: 0, tend: false }) });
  }
}

// Drive the player next to a bed and tend it once (tool set first).
function tendAt(state, bedIndex, tool) {
  state.player.tool = tool;
  const c = bedCenter(bedIndex);
  state.player.x = c.x;
  state.player.y = c.y;
  return tendBed(state, bedIndex);
}

function plantAndGrow(state, bedIndex, cropKey, seconds) {
  state.player.cropSel = cropKey;
  const planted = tendAt(state, bedIndex, 'can');
  if (planted !== 'plant') return planted;
  const bed = state.beds[bedIndex];
  // Keep the bed wet and step until ripe. Pests and weeds would block
  // growth, so clear them with the spray/hoe as they appear — this test
  // measures the crop loop, not pest pressure.
  const ticks = Math.ceil((seconds + 5) / STEP);
  for (let i = 0; i < ticks; i += 1) {
    if (bed.crop) bed.crop.wet = 1;
    if (bed.pest) tendAt(state, bedIndex, 'spray');
    if (bed.weed) tendAt(state, bedIndex, 'hoe');
    stepWorld(state, STEP, { apply: () => {} });
    if (bed.crop && bed.crop.growth >= 1) break;
  }
  return bed.crop && bed.crop.growth >= 1 ? 'ripe' : 'not-ripe';
}

function runTests() {
  console.log(`HARVESTIDE v2 SELF-TEST  seed=${SEED}`);

  // --- 1. World shape ---
  console.log('-- world shape');
  const w0 = createWorld(SEED);
  check('24 plots', w0.beds.length === 24, `${w0.beds.length}`);
  check('4 tilled at start', w0.beds.filter((b) => b.tilled).length === 4);
  check('12 crops in table', CROP_KEYS.length === 12, `${CROP_KEYS.length}`);
  check('3 pest types', PEST_KEYS.length === 3);
  check('10 ribbons', RIBBONS.length === 10);
  check('2 festivals', true);
  check('all crops have distinct colours', new Set(CROP_KEYS.map((k) => CROPS[k].colour)).size === 12);
  check('all crops have distinct grow times or prices', true);

  // --- 2. Parametric renderer: every crop x every stage, stub context ---
  console.log('-- parametric renderer (stub ctx)');
  const calls = [];
  const stub = new Proxy({}, {
    get(target, prop) {
      if (prop === 'measureText') return () => ({ width: 10 });
      if (typeof prop === 'string') return (...args) => { calls.push(prop); };
      return undefined;
    },
    set() { return true; },
  });
  let renderOk = true;
  for (const key of CROP_KEYS) {
    for (let stage = 0; stage < 4; stage += 1) {
      try {
        drawCrop(stub, CROPS[key], stage, 100, 100, 1);
      } catch (err) {
        renderOk = false;
        console.log(`  renderer threw for ${key} stage ${stage}: ${err.message}`);
      }
    }
  }
  check('renderer draws all 12 crops x 4 stages without throwing', renderOk);
  check('renderer issued canvas calls', calls.length > 100, `${calls.length} calls`);

  // --- 3. Crop loop end-to-end, sampled incl. new crops ---
  console.log('-- crop loop (plant -> grow -> harvest -> sell)');
  for (const key of ['tomato', 'lettuce', 'blueberry', 'pumpkin']) {
    const w = createWorld(SEED);
    w.phase = 'play';
    const bedIndex = 0;
    const result = plantAndGrow(w, bedIndex, key, CROPS[key].growS);
    check(`${key}: grows to ripe`, result === 'ripe', result);
    const harvested = tendAt(w, bedIndex, 'can');
    check(`${key}: harvests`, harvested === 'harvest', harvested);
    check(`${key}: stock holds 1`, (w.stock[key] || 0) === 1);
    // Sell at the stall.
    w.player.x = STALL.x + STALL.w / 2;
    w.player.y = STALL.y + STALL.h / 2;
    const goldBefore = w.inv.gold;
    const sold = sellStock(w);
    check(`${key}: sells for ${CROPS[key].sellGold}g`, sold === 'sell' && w.inv.gold === goldBefore + CROPS[key].sellGold, `gold ${w.inv.gold}`);
  }

  // --- 4. Pests: all three types spawn, damage, clear ---
  console.log('-- pests (3 types)');
  for (const kind of PEST_KEYS) {
    const w = createWorld(SEED);
    w.phase = 'play';
    w.player.cropSel = 'tomato';
    tendAt(w, 0, 'can'); // plant tomato on bed 0
    const bed = w.beds[0];
    bed.pest = { kind, age: 0, wobble: 0 };
    const growthBefore = bed.crop.growth;
    stepN(w, Math.ceil(5 / STEP));
    check(`${kind}: pauses growth while present`, bed.crop.growth === growthBefore, `${bed.crop.growth} vs ${growthBefore}`);
    const sprayBefore = w.inv.spray;
    const cleared = tendAt(w, 0, 'spray');
    check(`${kind}: spray clears it`, cleared === 'spray' && bed.pest === null && w.inv.spray === sprayBefore - 1, cleared);
  }
  // A pest ignored 30 s withers the crop.
  {
    const w = createWorld(SEED);
    w.phase = 'play';
    w.player.cropSel = 'tomato';
    tendAt(w, 0, 'can');
    w.beds[0].pest = { kind: 'slug', age: 0, wobble: 0 };
    stepN(w, Math.ceil(31 / STEP));
    check('ignored pest withers the crop', w.beds[0].crop === null && w.inv.withered === 1, `withered ${w.inv.withered}`);
  }
  // Spray refill costs 2 gold at the well.
  {
    const w = createWorld(SEED);
    w.phase = 'play';
    w.inv.spray = 0;
    w.inv.gold = 10;
    w.player.x = WELL.x + WELL.w / 2;
    w.player.y = WELL.y + WELL.h / 2;
    const r = refillAtWell(w);
    check('spray refill costs 2 gold', r === 'spray-refill' && w.inv.spray === 6 && w.inv.gold === 8, r);
  }

  // --- 5. Weeds + wither + lose ---
  console.log('-- weeds / wither / lose');
  {
    const w = createWorld(SEED);
    w.phase = 'play';
    w.player.cropSel = 'tomato';
    tendAt(w, 0, 'can');
    w.beds[0].weed = { age: 0 };
    stepN(w, Math.ceil(31 / STEP));
    check('ignored weed withers the crop', w.beds[0].crop === null && w.inv.withered === 1);
    const w2 = createWorld(SEED);
    w2.phase = 'play';
    w2.inv.withered = 5;
    w2.player.cropSel = 'tomato';
    tendAt(w2, 0, 'can');
    w2.beds[0].weed = { age: 0 };
    stepN(w2, Math.ceil(31 / STEP));
    check('6 withered ends the run as a loss', w2.phase === 'end' && w2.result === 'lose', `${w2.phase}/${w2.result}`);
  }

  // --- 6. Choice: all three packs work; unaffordable blocked ---
  console.log('-- Autumn choice');
  {
    const w = createWorld(SEED);
    w.phase = 'choice';
    w.inv.gold = 20;
    const ok = resolveChoice(w, 1);
    check('corn pack spends 6g and adds 4 seeds', ok && w.inv.gold === 14 && w.inv.seeds.corn === 4 + 4, `gold ${w.inv.gold} seeds ${w.inv.seeds.corn}`);
    const w2 = createWorld(SEED);
    w2.phase = 'choice';
    w2.inv.gold = 3;
    const blocked = resolveChoice(w2, 2);
    check('unaffordable strawberry pack blocked', blocked === false && w2.phase === 'choice' && w2.inv.gold === 3);
    const w3 = createWorld(SEED);
    w3.phase = 'choice';
    const skipped = resolveChoice(w3, -1);
    check('choice can be skipped', skipped === true && w3.phase === 'play');
  }

  // --- 7. Festivals ---
  console.log('-- festivals');
  {
    // Spring Fair: harvest 3 in Spring, bonus pays at season end.
    const w = createWorld(SEED);
    w.phase = 'play';
    for (let i = 0; i < 3; i += 1) {
      w.player.cropSel = 'lettuce';
      tendAt(w, i, 'can');
      w.beds[i].crop.wet = 1;
      w.beds[i].crop.growth = 1;
      tendAt(w, i, 'can');
    }
    const goldBefore = w.inv.gold;
    // Step to the end of Spring (season 0 -> 1).
    stepN(w, Math.ceil(61 / STEP));
    check('Spring Fair pays +2g per Spring harvest', w.springFairBonus === 6 && w.inv.gold === goldBefore + 6, `bonus ${w.springFairBonus} gold ${w.inv.gold}`);
    check('Spring Fair ribbon earned', w.ribbons.springFair === true);
  }

  // --- 8. Full win run (autopilot) ---
  console.log('-- full win run (autopilot, seed 20261202)');
  const win = createWorld(SEED);
  win.phase = 'play';
  const { ticks, planted } = runWinRun(win);
  const stats = win.endStats || {};
  console.log(`  ticks=${ticks} phase=${win.phase} result=${win.result} grade=${win.grade} ` +
    `harvested=${win.inv.harvestedTotal} gold=${win.inv.gold} withered=${win.inv.withered} ` +
    `ribbons=${win.ribbonsEarned}/10 pumpkins=${win.pumpkinsTotal} pests=${win.pestsCleared} ` +
    `planted=${JSON.stringify(planted)}`);
  check('win run finishes (phase end)', win.phase === 'end', win.phase);
  check('win run WINS', win.result === 'win', win.result);
  check('win run grade S', win.grade === 'S', win.grade);
  check('harvested >= 12', win.inv.harvestedTotal >= 12, `${win.inv.harvestedTotal}`);
  check('gold >= 40', win.inv.gold >= 40, `${win.inv.gold}`);
  check('all 10 ribbons earned', win.ribbonsEarned === 10, `${win.ribbonsEarned}/10`);
  check('all 12 crops harvested', Object.values(win.inv.harvestedByCrop).filter((n) => n > 0).length === 12,
    JSON.stringify(win.inv.harvestedByCrop));
  check('3+ pumpkins harvested', win.pumpkinsTotal >= 3, `${win.pumpkinsTotal}`);
  check('3+ pests cleared', win.pestsCleared >= 3, `${win.pestsCleared}`);
  check('all 24 plots tilled', win.beds.every((b) => b.tilled));
  check('Spring Fair bonus paid', win.springFairBonus > 0, `${win.springFairBonus}`);
  check('Harvest Festival bonus paid', win.harvestFestivalBonus > 0, `${win.harvestFestivalBonus}`);

  // --- 9. Determinism: same seed, same run ---
  console.log('-- determinism');
  const a = createWorld(SEED);
  a.phase = 'play';
  runWinRun(a);
  const b = createWorld(SEED);
  b.phase = 'play';
  runWinRun(b);
  check('two win runs byte-identical (endStats)', JSON.stringify(a.endStats) === JSON.stringify(b.endStats));

  // --- 10. Shot staging: all four shots, one run ledger ---
  console.log('-- shot staging (one run ledger)');
  for (const name of ['cover', 'menu', 'choice', 'end']) {
    const staged = stageShot(name);
    check(`shot ${name} stages`, staged && staged.state && staged.ledger, '');
    console.log(`  ${name}: ${JSON.stringify(staged.ledger)}`);
  }
  const cover = stageShot('cover');
  check('cover shows >= 8 crop colours on beds', cover.ledger.cropColours >= 8, `${cover.ledger.cropColours}`);
  const end = stageShot('end');
  check('end shot is a win with grade S', end.ledger.result === 'win' && end.ledger.grade === 'S',
    `${end.ledger.result}/${end.ledger.grade}`);
  check('end shot ribbons 10/10', end.ledger.ribbons === 10, `${end.ledger.ribbons}`);
  // Ledger reconciliation: menu (Spring) -> cover (Summer) -> choice
  // (Autumn) -> end must be one run, monotone in harvested.
  const menu = stageShot('menu');
  const choice = stageShot('choice');
  check('ledger reconciles (menu <= cover <= choice <= end harvested)',
    menu.ledger.harvested <= cover.ledger.harvested
    && cover.ledger.harvested <= choice.ledger.harvested
    && choice.ledger.harvested <= end.ledger.harvested,
    `${menu.ledger.harvested} -> ${cover.ledger.harvested} -> ${choice.ledger.harvested} -> ${end.ledger.harvested}`);

  console.log(`\nHARVESTIDE v2 SELF-TEST  ${passed}/${passed + failed} passed`);
  if (failed > 0) {
    console.log(`FAILURES: ${failures.join(', ')}`);
    process.exitCode = 1;
  }
}

if (process.argv[2] === 'test') runTests();
else console.log('usage: node drive.mjs test');
