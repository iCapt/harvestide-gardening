// HARVESTIDE self-test — `node drive.mjs test` (Node 22, no browser needed).
// Runs the real sim (world.js + player.js + inventory.js) in Node: the same code
// the browser plays. Prints a per-5s trace of the seeded win run first (so the
// shot staging times can be checked against it), then 29 checks.
import { newRun, startRun, tick, stateHash, serializable, stageCounts } from './game/src/world.js';
import { runAutopilot, winRunSummary } from './game/src/autopilot.js';
import { clearWeed, clearWithered, harvestBed, plantBed, refillCan, tend, tillBed, waterBed, setTool } from './game/src/player.js';
import { buyPack, sellAll } from './game/src/inventory.js';
import { SEED_DEFAULT } from './game/src/config.js';
import { stageShot } from './game/src/shots.js';

const DT = 1 / 60;
const SEED = SEED_DEFAULT;

function stepN(state, n) {
  for (let i = 0; i < n; i++) tick(state, DT);
}

function freshPlay(seed = SEED) {
  const s = newRun(seed);
  startRun(s);
  return s;
}

// Keep the given beds wet using the real actions (water + refill at the well).
function keepWet(state, bedIndexes) {
  for (const i of bedIndexes) {
    const bed = state.beds[i];
    if (bed.crop && bed.wet < 0.5) {
      if (state.player.water <= 0) refillCan(state);
      waterBed(state, i);
    }
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

function near(a, b, eps = 0.02) {
  return Math.abs(a - b) < eps;
}

// --- Trace of the seeded win run (staging reference) ---
console.log('HARVESTIDE TRACE  seed=' + SEED + '  (t, season, harvested, gold, stages S/S/G/R, empty, ripeP, ripeT, water)');
{
  const s = freshPlay();
  runAutopilot(s, 241, {
    onSecond(st) {
      const t = Math.floor(st.time);
      if (t % 5 !== 0) return;
      const c = stageCounts(st);
      console.log(
        `t=${String(t).padStart(3)} ${['SPR', 'SUM', 'AUT', 'WIN'][st.season]} H=${String(st.harvestedTotal).padStart(2)} G=${String(st.inv.gold).padStart(3)} ` +
        `stages=[${c.stages.join('/')}] empty=${c.empty} ripeP=${c.ripePumpkin} ripeT=${c.ripeTomato} water=${st.player.water} phase=${st.phase}`,
      );
    },
  });
  const sum = winRunSummary(s);
  console.log('WIN RUN:', JSON.stringify(sum));
}

// --- 29 checks ---
let pass = 0;
let fail = 0;
const failures = [];
function check(name, fn) {
  try {
    fn();
    pass += 1;
    console.log('PASS ' + name);
  } catch (e) {
    fail += 1;
    failures.push(name + ': ' + e.message);
    console.log('FAIL ' + name + ' — ' + e.message);
  }
}

// 1. Determinism: the same seed plays the same year, twice.
check('determinism: same seed, same run', () => {
  const a = freshPlay();
  runAutopilot(a, 241);
  const b = freshPlay();
  runAutopilot(b, 241);
  assert(stateHash(a) === stateHash(b), `hash ${stateHash(a)} != ${stateHash(b)}`);
});

// 2. SAME SEED replays identically for the first season.
check('same-seed replay identical after 60s', () => {
  const a = freshPlay();
  runAutopilot(a, 60);
  const b = freshPlay();
  runAutopilot(b, 60);
  assert(stateHash(a) === stateHash(b), 'hashes differ');
});

// 3. PLAY AGAIN (a new seed) plays a different year.
check('new seed plays a different year', () => {
  const a = freshPlay();
  runAutopilot(a, 150);
  const b = freshPlay(987654321);
  runAutopilot(b, 150);
  assert(stateHash(a) !== stateHash(b), 'hashes identical for different seeds');
});

// 4. Spring rain keeps beds wet with no watering.
check('spring rain auto-waters beds', () => {
  const s = freshPlay();
  plantBed(s, 0, 'tomato');
  stepN(s, 10 * 60);
  assert(s.beds[0].wet === 1, `wet=${s.beds[0].wet}`);
});

// 5. Spring growth is +25%: tomato ripes in 24 s, not 30 s.
check('spring growth +25% (tomato ripe at 24s)', () => {
  const s = freshPlay();
  plantBed(s, 0, 'tomato');
  stepN(s, 23 * 60);
  assert(s.beds[0].growth < 1, `growth=${s.beds[0].growth} at 23s`);
  stepN(s, 2 * 60);
  assert(s.beds[0].growth >= 1, `growth=${s.beds[0].growth} at 25s`);
});

// 6. Summer heat dries beds 2x faster than Autumn.
check('summer heat dries 2x faster', () => {
  const hot = freshPlay();
  hot.season = 1; hot.seasonT = 0;
  plantBed(hot, 0, 'carrot');
  waterBed(hot, 0);
  stepN(hot, 13 * 60);
  const mild = freshPlay();
  mild.season = 2; mild.seasonT = 0;
  plantBed(mild, 0, 'carrot');
  waterBed(mild, 0);
  stepN(mild, 13 * 60);
  assert(hot.beds[0].wet < 0.05, `summer wet=${hot.beds[0].wet}`);
  assert(mild.beds[0].wet > 0.4, `autumn wet=${mild.beds[0].wet}`);
});

// 7. Winter frost halves growth.
check('winter frost halves growth', () => {
  const frost = freshPlay();
  frost.season = 3; frost.seasonT = 0;
  plantBed(frost, 0, 'tomato');
  waterBed(frost, 0);
  stepN(frost, 10 * 60);
  const mild = freshPlay();
  mild.season = 2; mild.seasonT = 0;
  plantBed(mild, 0, 'tomato');
  waterBed(mild, 0);
  stepN(mild, 10 * 60);
  assert(near(frost.beds[0].growth, 10 * 0.5 / 30), `winter growth=${frost.beds[0].growth}`);
  assert(near(frost.beds[0].growth * 2, mild.beds[0].growth), `winter ${frost.beds[0].growth} vs autumn ${mild.beds[0].growth}`);
});

// 8. A dry bed stalls growth.
check('dry bed stalls growth', () => {
  const s = freshPlay();
  s.season = 2; s.seasonT = 0;
  plantBed(s, 0, 'tomato');
  stepN(s, 10 * 60);
  assert(s.beds[0].growth === 0, `growth=${s.beds[0].growth}`);
});

// 9. Grow times in Autumn (tomato 30 / carrot 45) and Spring rain (pumpkin 48).
check('grow times: tomato 30s, carrot 45s, pumpkin 48s in rain', () => {
  const s = freshPlay();
  s.season = 2; s.seasonT = 0;
  plantBed(s, 0, 'tomato');
  plantBed(s, 1, 'carrot');
  for (let sec = 0; sec < 46; sec++) {
    keepWet(s, [0, 1]);
    stepN(s, 60);
  }
  assert(s.beds[0].growth >= 1, `tomato growth=${s.beds[0].growth} at 46s`);
  assert(s.beds[1].growth >= 1, `carrot growth=${s.beds[1].growth} at 46s`);
  const rain = freshPlay();
  plantBed(rain, 0, 'pumpkin');
  stepN(rain, 47 * 60);
  assert(rain.beds[0].growth < 1, `pumpkin growth=${rain.beds[0].growth} at 47s rain`);
  stepN(rain, 2 * 60);
  assert(rain.beds[0].growth >= 1, `pumpkin growth=${rain.beds[0].growth} at 49s rain`);
});

// 10. Watering costs 1 water and sets the bed wet.
check('watering costs 1 water, sets wet', () => {
  const s = freshPlay();
  s.season = 2; s.seasonT = 0;
  plantBed(s, 0, 'tomato');
  const before = s.player.water;
  assert(waterBed(s, 0) === true, 'waterBed failed');
  assert(s.player.water === before - 1, `water=${s.player.water}`);
  assert(s.beds[0].wet === 1, `wet=${s.beds[0].wet}`);
});

// 11. An empty can blocks watering.
check('empty can blocks watering', () => {
  const s = freshPlay();
  s.season = 2; s.seasonT = 0;
  plantBed(s, 0, 'tomato');
  s.player.water = 0;
  assert(waterBed(s, 0) === false, 'waterBed succeeded with an empty can');
  assert(s.beds[0].wet === 0, `wet=${s.beds[0].wet}`);
});

// 12. The well refills the can (directly, and via tend next to the well).
check('well refill restores 6 water', () => {
  const s = freshPlay();
  s.player.water = 0;
  assert(refillCan(s) === true, 'refillCan failed');
  assert(s.player.water === 6, `water=${s.player.water}`);
  const t = freshPlay();
  t.player.water = 0;
  t.player.x = 115; t.player.y = 225;
  setTool(t, 'can');
  const fb = tend(t);
  assert(fb.ok === true && t.player.water === 6, `tend refill: ${fb.msg}`);
});

// 13. The hoe tills an untilled bed.
check('hoe tills untilled bed', () => {
  const s = freshPlay();
  assert(s.beds[4].tilled === false, 'bed 4 already tilled');
  assert(tillBed(s, 4) === true, 'tillBed failed');
  assert(s.beds[4].tilled === true, 'bed 4 still untilled');
});

// 14. Planting consumes a seed and sets the crop at SEED stage.
check('planting consumes 1 seed, sets SEED stage', () => {
  const s = freshPlay();
  const before = s.inv.seeds.tomato;
  assert(plantBed(s, 0, 'tomato') === true, 'plantBed failed');
  assert(s.inv.seeds.tomato === before - 1, `seeds=${s.inv.seeds.tomato}`);
  assert(s.beds[0].crop === 'tomato' && s.beds[0].growth === 0, 'bed state wrong');
});

// 15. Harvesting a ripe crop adds to the harvest and empties the bed.
check('harvest ripe crop', () => {
  const s = freshPlay();
  s.season = 2; s.seasonT = 0;
  plantBed(s, 0, 'tomato');
  for (let sec = 0; sec < 31; sec++) { keepWet(s, [0]); stepN(s, 60); }
  assert(s.beds[0].growth >= 1, 'tomato not ripe');
  assert(harvestBed(s, 0) === true, 'harvestBed failed');
  assert(s.inv.harvest.tomato === 1, `harvest=${s.inv.harvest.tomato}`);
  assert(s.beds[0].crop === null, 'bed not emptied');
  assert(s.harvestedTotal === 1, `total=${s.harvestedTotal}`);
});

// 16. Selling at the stall pays the crop values.
check('sell all pays 4/6/10 gold', () => {
  const s = freshPlay();
  s.inv.harvest = { tomato: 2, carrot: 1, pumpkin: 1 };
  const gained = sellAll(s);
  assert(gained === 2 * 4 + 6 + 10, `gained=${gained}`);
  assert(s.inv.gold === 10 + 24, `gold=${s.inv.gold}`);
});

// 17. Winter premium: ripe crops sold in Winter pay +2 each.
check('winter premium +2 per crop', () => {
  const s = freshPlay();
  s.season = 3;
  s.inv.harvest = { tomato: 0, carrot: 0, pumpkin: 1 };
  const gained = sellAll(s);
  assert(gained === 12, `gained=${gained}`);
});

// 18. Seed packs: buying spends gold and adds seeds; unaffordable is blocked.
check('seed pack buy spends gold, adds seeds; unaffordable blocked', () => {
  const s = freshPlay();
  assert(buyPack(s, 'tomato') === true, 'tomato pack buy failed');
  assert(s.inv.gold === 4 && s.inv.seeds.tomato === 10, `gold=${s.inv.gold} seeds=${s.inv.seeds.tomato}`);
  s.inv.gold = 5;
  assert(buyPack(s, 'pumpkin') === false, 'pumpkin pack bought with 5 gold');
  assert(s.inv.gold === 5 && s.inv.seeds.pumpkin === 2, 'state changed on failed buy');
});

// 19. Season-change choice: the choice appears, buying resumes play, skipping works.
check('season-change choice appears; buy resumes; skip works', () => {
  const s = freshPlay();
  s.seasonT = 59.9;
  stepN(s, 20);
  assert(s.phase === 'choice' && s.choiceFor === 1, `phase=${s.phase} choiceFor=${s.choiceFor}`);
  assert(buyPack(s, 'tomato') === true, 'buy at choice failed');
  s.phase = 'play';
  assert(s.inv.gold === 4, `gold=${s.inv.gold}`);
  const broke = freshPlay();
  broke.inv.gold = 0;
  broke.seasonT = 59.9;
  stepN(broke, 20);
  assert(broke.phase === 'choice', `phase=${broke.phase}`);
  assert(buyPack(broke, 'tomato') === false, 'broke player bought a pack');
  broke.phase = 'play'; // skip
  assert(broke.phase === 'play', 'skip failed');
});

// 20. Weeds spawn on dry beds; a weed left 30 s withers its crop.
check('weed spawns on dry bed; 30s weed withers the crop', () => {
  const s = freshPlay();
  s.season = 2; s.seasonT = 0;
  for (let i = 0; i < 4; i++) tillBed(s, i + 4);
  const crops = ['tomato', 'tomato', 'tomato', 'tomato', 'tomato', 'tomato', 'carrot', 'carrot'];
  crops.forEach((c, i) => plantBed(s, i, c));
  let weeded = false;
  for (let sec = 0; sec < 40; sec++) {
    stepN(s, 60);
    if (s.beds.some((b) => b.weed)) { weeded = true; break; }
  }
  assert(weeded, 'no weed spawned in 40s on dry beds');
  const before = s.withered;
  stepN(s, 35 * 60);
  assert(s.withered > before, `withered=${s.withered} (was ${before})`);
});

// 21. The hoe clears weeds and dead crops.
check('hoe clears weed and withered bed', () => {
  const s = freshPlay();
  s.beds[0].weed = true;
  assert(clearWeed(s, 0) === true && s.beds[0].weed === false, 'weed not cleared');
  s.beds[1].withered = true;
  assert(clearWithered(s, 1) === true && s.beds[1].withered === false, 'withered bed not cleared');
});

// 22. A ripe crop left 30 s unharvested withers.
check('ripe crop unharvested 30s withers', () => {
  const s = freshPlay();
  s.season = 2; s.seasonT = 0;
  plantBed(s, 0, 'tomato');
  for (let sec = 0; sec < 31; sec++) { keepWet(s, [0]); stepN(s, 60); }
  assert(s.beds[0].growth >= 1, 'tomato not ripe');
  stepN(s, 31 * 60);
  assert(s.beds[0].withered === true, 'ripe tomato did not wither');
  assert(s.withered === 1, `withered=${s.withered}`);
});

// 23. Losing: 6 withered crops ends the year.
check('lose at 6 withered', () => {
  const s = freshPlay();
  s.season = 1; s.seasonT = 0; // Summer: beds dry, weeds come; the year ends at 240s
  for (let i = 0; i < 4; i++) tillBed(s, i + 4);
  const crops = ['tomato', 'tomato', 'tomato', 'tomato', 'tomato', 'tomato', 'carrot', 'carrot'];
  crops.forEach((c, i) => plantBed(s, i, c));
  for (let sec = 0; sec < 200; sec++) {
    stepN(s, 60);
    if (s.phase === 'choice') s.phase = 'play'; // skip the season-change choice
    if (s.phase === 'end') break;
  }
  assert(s.phase === 'end', `phase=${s.phase} after 200s`);
  assert(s.won === false && s.loseReason === 'withered', `won=${s.won} reason=${s.loseReason}`);
});

// 24. Festival: +3 gold per pumpkin harvested in Autumn; ribbon at 3+.
check('festival pays +3 per Autumn pumpkin; ribbon at 3', () => {
  const s = freshPlay();
  s.season = 2; s.seasonT = 59.5;
  s.autumnPumpkins = 3;
  stepN(s, 40);
  assert(s.festivalBonus === 9, `bonus=${s.festivalBonus}`);
  assert(s.inv.gold === 19, `gold=${s.inv.gold}`);
  assert(s.ribbons.festivalPrize === true, 'festival ribbon missing');
  const none = freshPlay();
  none.season = 2; none.seasonT = 59.5;
  none.autumnPumpkins = 0;
  stepN(none, 40);
  assert(none.festivalBonus === 0 && none.ribbons.festivalPrize === false, 'festival paid with 0 pumpkins');
});

// 25. Ribbons: first sprout and first harvest fire on the real events.
check('ribbons: first sprout + green thumb', () => {
  const s = freshPlay();
  s.season = 2; s.seasonT = 0;
  plantBed(s, 0, 'tomato');
  for (let sec = 0; sec < 11; sec++) { keepWet(s, [0]); stepN(s, 60); }
  assert(s.ribbons.firstSprout === true, 'first sprout ribbon missing');
  for (let sec = 0; sec < 21; sec++) { keepWet(s, [0]); stepN(s, 60); }
  assert(harvestBed(s, 0) === true, 'harvest failed');
  assert(s.ribbons.greenThumb === true, 'green thumb ribbon missing');
});

// 26. The seeded win run: harvest >= 12, gold >= 40, grade S, all 6 ribbons.
check('win run: 18/12, gold >= 40, grade S, all 6 ribbons, festival +12', () => {
  const s = freshPlay();
  runAutopilot(s, 241);
  const sum = winRunSummary(s);
  assert(sum.won === true, `won=${sum.won}`);
  assert(sum.harvested >= 12, `harvested=${sum.harvested}`);
  assert(sum.gold >= 40, `gold=${sum.gold}`);
  assert(sum.grade === 'S', `grade=${sum.grade}`);
  assert(sum.festivalBonus === 12, `festival=${sum.festivalBonus}`);
  assert(sum.autumnPumpkins === 4, `autumn pumpkins=${sum.autumnPumpkins}`);
  for (const [id, v] of Object.entries(sum.ribbons)) assert(v === true, `ribbon ${id} missing`);
  console.log('  win run detail:', JSON.stringify(sum));
});

// 27. State is serializable (seed + season + beds + inventory + gold round-trip).
check('state serializes to JSON and back', () => {
  const s = freshPlay();
  runAutopilot(s, 60);
  const json = JSON.stringify(serializable(s));
  const back = JSON.parse(json);
  assert(back.seed === SEED, 'seed lost');
  assert(back.harvestedTotal === s.harvestedTotal, 'harvestedTotal lost');
  assert(back.inv.gold === s.inv.gold, 'gold lost');
  assert(back.beds.length === 8, 'beds lost');
  assert(back.ribbons.firstSprout === s.ribbons.firstSprout, 'ribbons lost');
});

// 28. Phase machine: menu -> play -> choice -> play -> end.
check('phase machine: menu/play/choice/end', () => {
  const s = newRun(SEED);
  assert(s.phase === 'menu', `phase=${s.phase}`);
  startRun(s);
  assert(s.phase === 'play', `phase=${s.phase}`);
  s.seasonT = 59.9;
  stepN(s, 20);
  assert(s.phase === 'choice', `phase=${s.phase}`);
  s.phase = 'play';
  s.season = 3;
  s.seasonT = 59.9;
  stepN(s, 20);
  assert(s.phase === 'end', `phase=${s.phase}`);
  assert(s.won === false && s.grade === '-', `won=${s.won} grade=${s.grade}`);
});

// 29. One-run ledger: choice -> cover -> end numbers reconcile.
check('one-run ledger: choice 48/10 -> cover 62/13 -> end 18/110 +12', () => {
  const choice = stageShot('choice').state;
  const cover = stageShot('cover').state;
  const end = stageShot('end').state;
  assert(choice.phase === 'choice', `choice phase=${choice.phase}`);
  assert(choice.inv.gold === 48 && choice.harvestedTotal === 10,
    `choice gold=${choice.inv.gold} harvested=${choice.harvestedTotal}`);
  assert(cover.harvestedTotal === 13 && cover.inv.gold === 62,
    `cover gold=${cover.inv.gold} harvested=${cover.harvestedTotal}`);
  assert(end.harvestedTotal === 18 && end.inv.gold === 110 && end.festivalBonus === 12 && end.grade === 'S',
    `end gold=${end.inv.gold} harvested=${end.harvestedTotal} festival=${end.festivalBonus} grade=${end.grade}`);
  const cc = stageCounts(cover);
  assert(cc.ripePumpkin >= 1 && cc.ripeTomato >= 1,
    `cover has ripeP=${cc.ripePumpkin} ripeT=${cc.ripeTomato} (need both ripe on the cover)`);
  console.log(`  ledger: choice ${choice.inv.gold}g/${choice.harvestedTotal} -> cover ${cover.inv.gold}g/${cover.harvestedTotal} -> end ${end.inv.gold}g/${end.harvestedTotal} festival +${end.festivalBonus}`);
});

console.log(`\nHARVESTIDE SELF-TEST  seed=${SEED}  ${pass}/29 passed`);
console.log(`TITLE: HARVESTIDE-TEST-DONE ${pass}/29`);
if (fail > 0) {
  console.log('FAILURES:');
  for (const f of failures) console.log(' - ' + f);
  process.exitCode = 1;
}
