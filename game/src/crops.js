// HARVESTIDE — crop growth stages. One job: what a bed's growth number means.
// Stage thresholds split the growth bar into thirds; RIPE is full growth only.
import { CROPS, STAGE_NAMES } from './config.js';

export function stageOf(growth) {
  if (growth >= 1) return 3;
  if (growth >= 2 / 3) return 2;
  if (growth >= 1 / 3) return 1;
  return 0;
}

export function stageName(growth) {
  return STAGE_NAMES[stageOf(growth)];
}

export function isRipe(bed) {
  return bed.crop !== null && bed.growth >= 1;
}

// Seconds of watering a crop needs to ripen, before the season's growth multiplier.
export function growSeconds(cropId) {
  return CROPS[cropId].grow;
}

export function sellValue(cropId, seasonIndex) {
  // Winter premium: ripe crops sold in Winter pay +2 (brief §6).
  return CROPS[cropId].sell + (seasonIndex === 3 ? 2 : 0);
}
