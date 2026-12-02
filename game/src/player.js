// HARVESTIDE v2 — the gardener: movement, tool selection and the tend verb.
// The player walks anywhere in the garden area (no collision — top-down
// tending), and `tend` acts on the nearest bed in reach. The same apply()
// runs in the browser loop and in the headless autopilot.

import { CANVAS_W } from './config.js';
import { CROP_KEYS } from './crops.js';
import {
  bedCenter, nearestBed, tendBed, sellStock, refillAtWell,
} from './world.js';

export const PLAYER_SPEED = 230; // px per second
// Reach is deliberately < half the bed spacing (118 px): from any point at
// most ONE bed is ever in reach, so the bed the autopilot aims at is always
// the bed the tend verb hits. A larger reach let two beds qualify and the
// pilot aim at one while the verb hit the other — a permanent stall.
export const TEND_REACH = 55;

// Well (free water, paid spray refill) and market stall (sell) positions.
// The garden is 6 plots wide now, so both sit in the right-hand panel.
export const WELL = { x: 790, y: 180, w: 84, h: 84 };
export const STALL = { x: 900, y: 160, w: 220, h: 120 };

function nearPoint(state, point, radius) {
  return Math.hypot(state.player.x - point.x, state.player.y - point.y) < radius;
}

export function movePlayer(state, dt, mx, my) {
  const p = state.player;
  if (p.moveTarget) {
    const dx = p.moveTarget.x - p.x;
    const dy = p.moveTarget.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) {
      p.moveTarget = null;
    } else {
      const step = Math.min(d, PLAYER_SPEED * dt);
      p.x += (dx / d) * step;
      p.y += (dy / d) * step;
    }
  } else if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my) || 1;
    p.x += (mx / len) * PLAYER_SPEED * dt;
    p.y += (my / len) * PLAYER_SPEED * dt;
  }
  p.x = Math.max(36, Math.min(CANVAS_W - 36, p.x));
  p.y = Math.max(150, Math.min(585, p.y));
}

// One tick of player intent: move, then at most one tend action.
export function applyInput(state, dt, input) {
  movePlayer(state, dt, input.mx || 0, input.my || 0);
  if (!input.tend) return;
  const p = state.player;
  if (nearPoint(state, { x: WELL.x + WELL.w / 2, y: WELL.y + WELL.h / 2 }, 90)) {
    // Only consume the tend when the refill actually did something: the
    // well's radius overlaps the stall's, and an unconditional return here
    // swallowed every stall visit (water + spray full = "nothing" refilled,
    // but the sell never ran).
    if (refillAtWell(state) !== 'nothing') return;
  }
  if (nearPoint(state, { x: STALL.x + STALL.w / 2, y: STALL.y + STALL.h / 2 }, 120)) {
    if (sellStock(state) === 'nothing') {
      state.toast = 'Nothing to sell — harvest ripe crops first.';
      state.toastT = 1.5;
    }
    return;
  }
  const bedIndex = nearestBed(state, p.x, p.y, TEND_REACH);
  if (bedIndex >= 0) tendBed(state, bedIndex);
}

export function bedTargetFor(state, x, y) {
  return nearestBed(state, x, y, 110);
}

export function selectTool(state, tool) {
  state.player.tool = tool;
}

export function cycleCrop(state, dir) {
  const order = CROP_KEYS;
  const i = order.indexOf(state.player.cropSel);
  const next = (i + dir + order.length) % order.length;
  state.player.cropSel = order[next];
}

export function wellCenter() {
  return { x: WELL.x + WELL.w / 2, y: WELL.y + WELL.h / 2 };
}

export function stallCenter() {
  return { x: STALL.x + STALL.w / 2, y: STALL.y + STALL.h / 2 };
}

export function bedCenterOf(index) {
  return bedCenter(index);
}
