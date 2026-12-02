// HARVESTIDE v2 — the crop TABLE. Twelve crops, one parametric renderer.
// Each row is data (name / colour / growth time / price / stage params);
// no crop is hand-authored. Every crop is real: plantable, growable through
// 4 stages, harvestable, sellable, with a distinct colour. The renderer in
// render.js draws any crop's four stages from its params alone.

export const STAGES = ['SEED', 'SPROUT', 'GROWING', 'RIPE'];

// shape: how the ripe fruit is drawn — round | long | cluster | tall |
// leafy | big | bulb. size scales the plant (1.0 = a standard bed plant).
export const CROPS = {
  tomato: {
    key: 'tomato', name: 'TOMATO', growS: 30, seedGold: 2, sellGold: 4,
    colour: '#e23b2e', leaf: '#2e7d32', shape: 'round', size: 1.0,
  },
  bean: {
    key: 'bean', name: 'BEAN', growS: 25, seedGold: 2, sellGold: 5,
    colour: '#8bc34a', leaf: '#33691e', shape: 'cluster', size: 0.9,
  },
  corn: {
    key: 'corn', name: 'CORN', growS: 40, seedGold: 3, sellGold: 7,
    colour: '#f2c230', leaf: '#558b2f', shape: 'tall', size: 1.2,
  },
  carrot: {
    key: 'carrot', name: 'CARROT', growS: 45, seedGold: 3, sellGold: 6,
    colour: '#ff8c42', leaf: '#43a047', shape: 'long', size: 1.0,
  },
  strawberry: {
    key: 'strawberry', name: 'STRAWBERRY', growS: 50, seedGold: 4, sellGold: 9,
    colour: '#e83e6b', leaf: '#2e7d32', shape: 'cluster', size: 0.85,
  },
  pumpkin: {
    key: 'pumpkin', name: 'PUMPKIN', growS: 60, seedGold: 5, sellGold: 10,
    colour: '#ff7a1a', leaf: '#33691e', shape: 'big', size: 1.3,
  },
  lettuce: {
    key: 'lettuce', name: 'LETTUCE', growS: 20, seedGold: 2, sellGold: 4,
    colour: '#aed581', leaf: '#7cb342', shape: 'leafy', size: 1.0,
  },
  pepper: {
    key: 'pepper', name: 'PEPPER', growS: 35, seedGold: 3, sellGold: 6,
    colour: '#7e57c2', leaf: '#2e7d32', shape: 'round', size: 0.95,
  },
  onion: {
    key: 'onion', name: 'ONION', growS: 38, seedGold: 3, sellGold: 6,
    colour: '#fff3e0', leaf: '#43a047', shape: 'bulb', size: 0.9,
  },
  potato: {
    key: 'potato', name: 'POTATO', growS: 42, seedGold: 3, sellGold: 7,
    colour: '#8d6e63', leaf: '#558b2f', shape: 'bulb', size: 1.0,
  },
  cucumber: {
    key: 'cucumber', name: 'CUCUMBER', growS: 48, seedGold: 4, sellGold: 8,
    colour: '#26a69a', leaf: '#2e7d32', shape: 'long', size: 1.1,
  },
  blueberry: {
    key: 'blueberry', name: 'BLUEBERRY', growS: 55, seedGold: 4, sellGold: 9,
    colour: '#3949ab', leaf: '#33691e', shape: 'cluster', size: 0.9,
  },
};

export const CROP_KEYS = [
  'tomato', 'bean', 'corn', 'carrot', 'strawberry', 'pumpkin',
  'lettuce', 'pepper', 'onion', 'potato', 'cucumber', 'blueberry',
];

export const SEEDS_START = {
  tomato: 6, bean: 4, corn: 4, carrot: 4, strawberry: 2, pumpkin: 3,
  lettuce: 4, pepper: 3, onion: 3, potato: 3, cucumber: 3, blueberry: 2,
};

// The Autumn choice: PICK 1 OF 3. Every card prints price + benefit +
// consequence, and every card works (spends gold, adds seeds). Card text is
// kept short enough to fit a 260 px card at 15 px.
export const SEED_PACKS = [
  {
    key: 'bean', name: 'BEAN PACK', price: 5, seeds: 5, crop: 'bean',
    benefit: '+5 bean seeds — fastest, 25 s',
    cost: 'Costs 5 gold — low value',
  },
  {
    key: 'corn', name: 'CORN PACK', price: 6, seeds: 4, crop: 'corn',
    benefit: '+4 corn seeds — steady, 40 s',
    cost: 'Costs 6 gold — mid value',
  },
  {
    key: 'strawberry', name: 'STRAWBERRY PACK', price: 10, seeds: 2, crop: 'strawberry',
    benefit: '+2 strawberry seeds — sells 9',
    cost: 'Costs 10 gold — slow, 50 s',
  },
];

// Ten ribbons, all earnable in one run. The autopilot must earn all ten.
export const RIBBONS = [
  { key: 'firstSprout', name: 'FIRST SPROUT', need: 'First crop reaches SPROUT' },
  { key: 'greenThumb', name: 'GREEN THUMB', need: 'First harvest' },
  { key: 'bountiful', name: 'BOUNTIFUL', need: 'Harvest 12 crops' },
  { key: 'festivalPrize', name: 'FESTIVAL PRIZE', need: '3 pumpkins in Autumn' },
  { key: 'weedFree', name: 'WEED-FREE SEASON', need: 'A full season, 0 withered' },
  { key: 'goldenPumpkin', name: 'GOLDEN PUMPKIN', need: '3 pumpkins in one run' },
  { key: 'pestPatrol', name: 'PEST PATROL', need: 'Clear 3 pests' },
  { key: 'twelveCrop', name: 'TWELVE-CROP HARVEST', need: 'Harvest all 12 crops' },
  { key: 'springFair', name: 'SPRING FAIR', need: '3 harvested in Spring' },
  { key: 'fullField', name: 'FULL FIELD', need: 'Till all 24 plots' },
];

export function stageOf(growth) {
  if (growth >= 1) return 3;
  if (growth >= 0.66) return 2;
  if (growth >= 0.33) return 1;
  return 0;
}
