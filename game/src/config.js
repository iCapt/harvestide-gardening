// HARVESTIDE — tuning constants. One job: every number the game balances on.
// Written from the Master Brief (gardening-game-master-brief.md §6). No code copied.

// Full entry title (written LAST from the verified build — every count is true
// of the built game; see README.md "Number ledger").
export const TITLE = 'HARVESTIDE — grow 4 seasons: 3 crops, 4 stages, 2 tools, 1 festival, 6 ribbons';

export const SEED_DEFAULT = 20261202;
export const SEASON_SECONDS = 60;
export const SEASONS = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER'];
export const SEASON_SHORT = ['SPR', 'SUM', 'AUT', 'WIN'];

// One season of weather, fixed per season (brief §6): rain helps, heat dries,
// Autumn is mild, Winter frost slows growth and pays a winter premium.
export const WEATHER = [
  { id: 'rain', label: 'RAIN', growth: 1.25, dryMul: 0, note: 'Rain waters the beds · growth +25%' },
  { id: 'hot', label: 'HOT SUN', growth: 1.0, dryMul: 2, note: 'Hot sun — beds dry 2x faster' },
  { id: 'mild', label: 'MILD', growth: 1.0, dryMul: 1, note: 'Mild autumn air' },
  { id: 'frost', label: 'FROST', growth: 0.5, dryMul: 1, note: 'Frost — growth 50% slower · ripe crops sell +2' },
];

export const CROPS = {
  tomato: { id: 'tomato', name: 'TOMATO', grow: 30, seedCost: 2, sell: 4, color: '#d9382b', leaf: '#3f9e4d', short: 'TOM' },
  carrot: { id: 'carrot', name: 'CARROT', grow: 45, seedCost: 3, sell: 6, color: '#e07b1f', leaf: '#4da34d', short: 'CAR' },
  pumpkin: { id: 'pumpkin', name: 'PUMPKIN', grow: 60, seedCost: 5, sell: 10, color: '#e8862a', leaf: '#3f7d33', short: 'PUM' },
};
export const CROP_IDS = ['tomato', 'carrot', 'pumpkin'];
export const STAGE_NAMES = ['SEED', 'SPROUT', 'GROWING', 'RIPE'];

// Season-change seed packs: every card prints price + benefit + consequence (C2).
export const PACKS = [
  { id: 'tomato', label: 'TOMATO PACK', cost: 6, seeds: { tomato: 4, carrot: 0, pumpkin: 0 },
    benefit: '+4 tomato seeds', consequence: 'Fast crop, low value — sells 4 gold each.' },
  { id: 'carrot', label: 'CARROT PACK', cost: 8, seeds: { tomato: 0, carrot: 3, pumpkin: 0 },
    benefit: '+3 carrot seeds', consequence: 'Steady crop — sells 6 gold each.' },
  { id: 'pumpkin', label: 'PUMPKIN PACK', cost: 10, seeds: { tomato: 0, carrot: 0, pumpkin: 2 },
    benefit: '+2 pumpkin seeds', consequence: 'Slow, high value — sells 10 gold; +3 each at the festival.' },
];

export const RIBBON_DEFS = [
  { id: 'firstSprout', label: 'FIRST SPROUT', hint: 'First crop reaches sprout' },
  { id: 'greenThumb', label: 'GREEN THUMB', hint: 'First harvest' },
  { id: 'bountiful', label: 'BOUNTIFUL', hint: 'Harvest 12 crops' },
  { id: 'festivalPrize', label: 'FESTIVAL PRIZE', hint: '3+ pumpkins in Autumn' },
  { id: 'weedFree', label: 'WEED-FREE SEASON', hint: 'A full season, 0 withered' },
  { id: 'goldenPumpkin', label: 'GOLDEN PUMPKIN', hint: 'Harvest 3 pumpkins' },
];

export const WIN_HARVEST = 12;
export const WIN_GOLD = 40;
export const LOSE_WITHERED = 6;
export const CAN_CAPACITY = 6;
export const FESTIVAL_BONUS_PER_PUMPKIN = 3;
export const WINTER_PREMIUM = 2;
export const WEED_SPAWN_SECONDS = 15;
export const WEED_WITHER_SECONDS = 30;
export const RIPE_WITHER_SECONDS = 30;
export const WET_DRY_SECONDS = 25;
export const START_GOLD = 10;
export const START_SEEDS = { tomato: 6, carrot: 4, pumpkin: 2 };
export const BED_COUNT = 8;
export const START_TILLED = 4;

// Grade at year end: S needs a big harvest and a full purse.
export function gradeFor(harvested, gold) {
  if (harvested >= 16 && gold >= 80) return 'S';
  if (harvested >= 14 && gold >= 60) return 'A';
  if (harvested >= WIN_HARVEST && gold >= WIN_GOLD) return 'B';
  return '-';
}
