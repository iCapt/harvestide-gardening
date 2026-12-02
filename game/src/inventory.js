// HARVESTIDE v2 — seeds, harvest stock, gold and spray charges.
// One small ledger: everything the HUD and the end screen print comes from here.

import { GOLD_START, SPRAY_MAX, CAN_MAX } from './config.js';
import { SEEDS_START, CROP_KEYS } from './crops.js';

export function makeInventory() {
  const seeds = {};
  for (const key of CROP_KEYS) seeds[key] = SEEDS_START[key];
  const harvestedByCrop = {};
  for (const key of CROP_KEYS) harvestedByCrop[key] = 0;
  return {
    gold: GOLD_START,
    water: CAN_MAX,
    spray: SPRAY_MAX,
    seeds,
    harvestedByCrop,
    harvestedTotal: 0,
    harvestedBySeason: [0, 0, 0, 0],
    soldTotal: 0,
    withered: 0,
    witheredBySeason: [0, 0, 0, 0],
  };
}

export function seedsOf(inv, cropKey) {
  return inv.seeds[cropKey] || 0;
}

export function spendSeed(inv, cropKey) {
  if ((inv.seeds[cropKey] || 0) <= 0) return false;
  inv.seeds[cropKey] -= 1;
  return true;
}

export function addSeeds(inv, cropKey, n) {
  inv.seeds[cropKey] = (inv.seeds[cropKey] || 0) + n;
}

export function recordHarvest(inv, cropKey, seasonIndex) {
  inv.harvestedByCrop[cropKey] = (inv.harvestedByCrop[cropKey] || 0) + 1;
  inv.harvestedTotal += 1;
  inv.harvestedBySeason[seasonIndex] += 1;
}

export function recordWithered(inv, seasonIndex) {
  inv.withered += 1;
  inv.witheredBySeason[seasonIndex] += 1;
}

export function distinctCropsHarvested(inv) {
  let n = 0;
  for (const key of CROP_KEYS) if ((inv.harvestedByCrop[key] || 0) > 0) n += 1;
  return n;
}
