// HARVESTIDE — the gardener: movement, tools, tending. One job: every action the
// player (or the autopilot) can take on a bed, the well, or the stall. The bed-level
// actions are shared by the human tend() path and the autopilot — one code path,
// so a scripted run proves the same mechanics a human plays.
import { BED_RECTS, STALL_RECT, WELL_RECT } from './world.js';
import { CAN_CAPACITY, CROPS } from './config.js';
import { isRipe } from './crops.js';
import { sellAll, unsoldCount } from './inventory.js';

export const TOOLS = ['can', 'hoe', 'tomato', 'carrot', 'pumpkin'];
export const TOOL_LABELS = { can: 'CAN', hoe: 'HOE', tomato: 'TOMATO', carrot: 'CARROT', pumpkin: 'PUMPKIN' };
const TEND_RANGE = 130;
const PLAYER_SPEED = 220;

export function setTool(state, tool) {
  if (TOOLS.includes(tool)) state.player.tool = tool;
}

// --- Bed-level actions (return true when something happened) ---

export function tillBed(state, i) {
  const bed = state.beds[i];
  if (bed.tilled) return false;
  bed.tilled = true;
  return true;
}

export function plantBed(state, i, cropId) {
  const bed = state.beds[i];
  if (!bed.tilled || bed.crop || bed.withered) return false;
  if (state.inv.seeds[cropId] <= 0) return false;
  state.inv.seeds[cropId] -= 1;
  bed.crop = cropId;
  bed.growth = 0;
  bed.ripeT = 0;
  if (cropId === 'pumpkin') state.seasonPumpkinsPlanted += 1;
  return true;
}

export function waterBed(state, i) {
  const bed = state.beds[i];
  if (!bed.crop || bed.withered || state.player.water <= 0) return false;
  if (bed.wet >= 0.99) return false;
  state.player.water -= 1;
  bed.wet = 1;
  return true;
}

export function harvestBed(state, i) {
  const bed = state.beds[i];
  if (!isRipe(bed)) return false;
  const cropId = bed.crop;
  state.inv.harvest[cropId] += 1;
  state.harvestedTotal += 1;
  state.perSeason[state.season].harvested += 1;
  if (cropId === 'pumpkin') {
    state.pumpkinsTotal += 1;
    if (state.season === 2) state.autumnPumpkins += 1;
  }
  bed.crop = null;
  bed.growth = 0;
  bed.ripeT = 0;
  if (!state.ribbons.greenThumb) state.ribbons.greenThumb = true;
  if (state.harvestedTotal >= 12) state.ribbons.bountiful = true;
  if (state.pumpkinsTotal >= 3) state.ribbons.goldenPumpkin = true;
  return true;
}

export function clearWeed(state, i) {
  const bed = state.beds[i];
  if (!bed.weed) return false;
  bed.weed = false;
  bed.weedT = 0;
  return true;
}

export function clearWithered(state, i) {
  const bed = state.beds[i];
  if (!bed.withered) return false;
  bed.withered = false;
  return true;
}

export function refillCan(state) {
  if (state.player.water >= CAN_CAPACITY) return false;
  state.player.water = CAN_CAPACITY;
  return true;
}

// --- Movement ---

export function updatePlayer(state, input, dt) {
  const p = state.player;
  let dx = 0;
  let dy = 0;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (dx !== 0 || dy !== 0) {
    p.moveTarget = null;
    const len = Math.hypot(dx, dy);
    p.x += (dx / len) * PLAYER_SPEED * dt;
    p.y += (dy / len) * PLAYER_SPEED * dt;
  } else if (p.moveTarget) {
    const tx = p.moveTarget.x - p.x;
    const ty = p.moveTarget.y - p.y;
    const dist = Math.hypot(tx, ty);
    if (dist < 6) p.moveTarget = null;
    else {
      const step = Math.min(dist, PLAYER_SPEED * dt);
      p.x += (tx / dist) * step;
      p.y += (ty / dist) * step;
    }
  }
  p.x = Math.max(40, Math.min(1240, p.x));
  p.y = Math.max(140, Math.min(560, p.y));
}

function distTo(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearestBed(state) {
  const p = state.player;
  let best = -1;
  let bestD = Infinity;
  state.beds.forEach((bed, i) => {
    const d = distTo(p.x, p.y, BED_RECTS[i].cx, BED_RECTS[i].cy);
    if (d < bestD) { bestD = d; best = i; }
  });
  return bestD <= TEND_RANGE ? best : -1;
}

// --- The human action: E on whatever is nearest. Returns feedback for the HUD. ---

export function tend(state) {
  const p = state.player;
  // The market stall sells everything at once.
  if (distTo(p.x, p.y, STALL_RECT.cx, STALL_RECT.cy) <= 130 && unsoldCount(state.inv) > 0) {
    const gained = sellAll(state);
    return { ok: true, kind: 'sell', msg: `Sold the harvest: +${gained} gold.`, x: p.x, y: p.y - 30 };
  }
  // The well refills the can, free.
  if (distTo(p.x, p.y, WELL_RECT.cx, WELL_RECT.cy) <= 110 && p.tool === 'can') {
    if (refillCan(state)) return { ok: true, kind: 'water', msg: 'Can refilled.', x: p.x, y: p.y - 30 };
    return { ok: false, kind: 'info', msg: 'Can is already full.', x: p.x, y: p.y - 30 };
  }
  const i = nearestBed(state);
  if (i < 0) return { ok: false, kind: 'info', msg: 'Walk to a bed to tend it.', x: p.x, y: p.y - 30 };
  const bed = state.beds[i];
  const at = { x: BED_RECTS[i].cx, y: BED_RECTS[i].y - 8 };
  if (isRipe(bed)) {
    harvestBed(state, i);
    return { ok: true, kind: 'harvest', msg: `+1 ${CROPS[bed.crop || 'tomato'].name}`, x: at.x, y: at.y };
  }
  if (bed.weed) {
    if (p.tool !== 'hoe') return { ok: false, kind: 'info', msg: 'Switch to the hoe (2) to clear the weed.', x: at.x, y: at.y };
    clearWeed(state, i);
    return { ok: true, kind: 'hoe', msg: 'Weed cleared.', x: at.x, y: at.y };
  }
  if (bed.withered) {
    if (p.tool !== 'hoe') return { ok: false, kind: 'info', msg: 'Switch to the hoe (2) to clear the dead crop.', x: at.x, y: at.y };
    clearWithered(state, i);
    return { ok: true, kind: 'hoe', msg: 'Dead crop cleared.', x: at.x, y: at.y };
  }
  if (!bed.tilled) {
    if (p.tool !== 'hoe') return { ok: false, kind: 'info', msg: 'Switch to the hoe (2) to till this bed.', x: at.x, y: at.y };
    tillBed(state, i);
    return { ok: true, kind: 'hoe', msg: 'Bed tilled.', x: at.x, y: at.y };
  }
  if (!bed.crop) {
    if (!['tomato', 'carrot', 'pumpkin'].includes(p.tool)) {
      return { ok: false, kind: 'info', msg: 'Select a seed (3/4/5) to plant.', x: at.x, y: at.y };
    }
    if (state.inv.seeds[p.tool] <= 0) {
      return { ok: false, kind: 'info', msg: `No ${CROPS[p.tool].name.toLowerCase()} seeds left.`, x: at.x, y: at.y };
    }
    plantBed(state, i, p.tool);
    return { ok: true, kind: 'plant', msg: `${CROPS[p.tool].name} planted.`, x: at.x, y: at.y };
  }
  // A growing crop: water it.
  if (p.tool !== 'can') return { ok: false, kind: 'info', msg: 'Switch to the can (1) to water.', x: at.x, y: at.y };
  if (p.water <= 0) return { ok: false, kind: 'info', msg: 'Can is empty — refill at the well.', x: at.x, y: at.y };
  if (bed.wet >= 0.99) return { ok: false, kind: 'info', msg: 'Already wet.', x: at.x, y: at.y };
  waterBed(state, i);
  return { ok: true, kind: 'water', msg: 'Watered.', x: at.x, y: at.y };
}
