// HARVESTIDE — seeds, harvest and gold. One job: the inventory economy.
// Every gold movement in the game goes through here (sell / buy pack).
import { CROPS, PACKS, START_GOLD, START_SEEDS } from './config.js';
import { sellValue } from './crops.js';

export function freshInventory() {
  return {
    seeds: { ...START_SEEDS },
    harvest: { tomato: 0, carrot: 0, pumpkin: 0 },
    gold: START_GOLD,
  };
}

export function unsoldCount(inv) {
  return inv.harvest.tomato + inv.harvest.carrot + inv.harvest.pumpkin;
}

// Sell everything at the stall. Returns the gold gained (0 when nothing to sell).
export function sellAll(state) {
  const inv = state.inv;
  let gained = 0;
  for (const id of Object.keys(inv.harvest)) {
    const n = inv.harvest[id];
    if (n > 0) {
      gained += n * sellValue(id, state.season);
      inv.harvest[id] = 0;
    }
  }
  inv.gold += gained;
  return gained;
}

// Buy a season-change seed pack. False when the gold is not there (no partial buy).
export function buyPack(state, packId) {
  const pack = PACKS.find((p) => p.id === packId);
  if (!pack) return false;
  if (state.inv.gold < pack.cost) return false;
  state.inv.gold -= pack.cost;
  for (const id of Object.keys(pack.seeds)) state.inv.seeds[id] += pack.seeds[id];
  return true;
}

export function packById(packId) {
  return PACKS.find((p) => p.id === packId) || null;
}

export function cropName(id) {
  return CROPS[id].name;
}
