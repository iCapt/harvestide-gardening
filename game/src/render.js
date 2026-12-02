// HARVESTIDE v2 — rendering. One canvas, one palette family (wood /
// leather / cream), season palettes, and ONE parametric plant renderer:
// drawCrop draws any crop's four stages from its table params alone.
// Rendering is read-only: it never mutates state.

import {
  CANVAS_W, CANVAS_H, SEASONS, PLOT_W, PLOT_H, PLOT_GAP_X, PLOT_GAP_Y,
  GARDEN_X, GARDEN_Y, PLOTS_COLS, PLOTS_ROWS, CAN_MAX, SPRAY_MAX,
  WIN_HARVEST, WIN_GOLD, LOSE_WITHERED,
} from './config.js';
import { CROPS, CROP_KEYS, SEED_PACKS, RIBBONS, stageOf } from './crops.js';
import { PEST_TYPES } from './pests.js';
import { bedCenter, seasonName, weatherNow, seasonTimeLeft, stockCount } from './world.js';
import { WELL, STALL } from './player.js';
import { dialogFor } from './dialog.js';

const SOIL = ['#7a5230', '#6b4423', '#8a5f38', '#5d3a1e'];
const GROUND = ['#8fbf6f', '#6fae4e', '#b98a4a', '#cfd8dc'];
const PANEL = '#f5e9c9';
const PANEL_DARK = '#e8d5a8';
const WOOD = '#6b4423';
const INK = '#3b2a18';
const GOLD = '#ffd700';

const SEASON_SHORT = ['SPR', 'SUM', 'AUT', 'WIN'];

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
}

function text(ctx, str, x, y, size, colour, align, bold) {
  ctx.fillStyle = colour || INK;
  ctx.font = `${bold ? 'bold ' : ''}${size}px sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function mmss(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// --- the parametric plant renderer: one function, any crop, any stage ---
export function drawCrop(ctx, def, stage, cx, cy, scale) {
  const s = scale * (def.size || 1);
  if (stage === 0) {
    // SEED: three dots in the soil.
    ctx.fillStyle = '#4e342e';
    for (const dx of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, cy + 8 * s, 3.5 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (stage === 1) {
    // SPROUT: a stem and two leaves (big enough to read at 768x480).
    ctx.strokeStyle = def.leaf;
    ctx.lineWidth = 3.5 * s;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 12 * s);
    ctx.lineTo(cx, cy - 12 * s);
    ctx.stroke();
    ctx.fillStyle = def.leaf;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + dir * 10 * s, cy - 6 * s, 10 * s, 5 * s, dir * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  // GROWING and RIPE share the bush; ripe adds fruit + a gold ring.
  const bushR = (stage === 2 ? 19 : 17) * s;
  ctx.fillStyle = def.leaf;
  if (def.shape === 'tall') {
    ctx.fillRect(cx - 3 * s, cy - 30 * s, 6 * s, 42 * s);
    for (const [dx, dy] of [[-12, -18], [12, -12], [-10, 2], [10, 6]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * s, cy + dy * s, 10 * s, 4 * s, dx > 0 ? 0.6 : -0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (def.shape === 'leafy') {
    for (const [dx, dy, r] of [[-12, 4, 12], [12, 4, 12], [0, -6, 14], [-6, 10, 10], [6, 10, 10]]) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (def.shape === 'long') {
    ctx.beginPath();
    ctx.ellipse(cx, cy + 6 * s, 20 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy - 6 * s, 14 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (const [dx, dy, r] of [[-11, 6, 11], [11, 6, 11], [0, -8, 12], [-5, 12, 9], [5, 12, 9]]) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (stage === 3) {
    ctx.fillStyle = def.colour;
    ctx.strokeStyle = def.colour;
    if (def.shape === 'round') {
      for (const [dx, dy] of [[-10, 0], [10, -4], [0, 8]]) {
        ctx.beginPath();
        ctx.arc(cx + dx * s, cy + dy * s, 7 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (def.shape === 'long') {
      for (const [dx, dy, rot] of [[-8, 2, 0.5], [8, -2, -0.5]]) {
        ctx.save();
        ctx.translate(cx + dx * s, cy + dy * s);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, 11 * s, 5 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (def.shape === 'cluster') {
      for (const [dx, dy] of [[-12, -2], [-4, -8], [4, -2], [10, 4], [-2, 6], [6, 8]]) {
        ctx.beginPath();
        ctx.arc(cx + dx * s, cy + dy * s, 4.5 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (def.shape === 'tall') {
      for (const [dx, dy] of [[-7, -14], [7, -8]]) {
        ctx.beginPath();
        ctx.ellipse(cx + dx * s, cy + dy * s, 6 * s, 11 * s, dx > 0 ? 0.3 : -0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (def.shape === 'leafy') {
      ctx.beginPath();
      ctx.arc(cx, cy + 2 * s, 14 * s, 0, Math.PI * 2);
      ctx.fill();
    } else if (def.shape === 'big') {
      ctx.beginPath();
      ctx.arc(cx, cy + 4 * s, 16 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d84315';
      ctx.lineWidth = 2 * s;
      for (const dx of [-6, 0, 6]) {
        ctx.beginPath();
        ctx.arc(cx + dx * s, cy + 4 * s, 12 * s, -1.1, 1.1);
        ctx.stroke();
      }
    } else if (def.shape === 'bulb') {
      ctx.beginPath();
      ctx.arc(cx, cy + 10 * s, 10 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.leaf;
      ctx.lineWidth = 3 * s;
      for (const dx of [-6, 0, 6]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * s, cy + 4 * s);
        ctx.lineTo(cx + dx * s * 1.4, cy - 14 * s);
        ctx.stroke();
      }
    }
    // Ripe ring: the gold circle that says "harvest me".
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 26 * s, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPest(ctx, pest, cx, cy, tick) {
  const wob = Math.sin(tick / 14 + pest.wobble) * 2;
  if (pest.kind === 'aphid') {
    ctx.fillStyle = PEST_TYPES.aphid.colour;
    for (const [dx, dy] of [[-8, -6], [0, -10], [8, -4], [-4, 2], [6, 4]]) {
      ctx.beginPath();
      ctx.arc(cx + dx + wob, cy + dy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pest.kind === 'slug') {
    ctx.fillStyle = PEST_TYPES.slug.colour;
    ctx.beginPath();
    ctx.ellipse(cx + wob, cy + 12, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PEST_TYPES.slug.colour;
    ctx.lineWidth = 2;
    for (const dx of [-4, 4]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx + wob, cy + 6);
      ctx.lineTo(cx + dx + wob, cy - 2);
      ctx.stroke();
    }
  } else {
    // beetle: dark shell with a centre line and legs.
    ctx.fillStyle = PEST_TYPES.beetle.colour;
    ctx.beginPath();
    ctx.ellipse(cx + wob, cy + 2, 11, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d7ccc8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + wob, cy - 6);
    ctx.lineTo(cx + wob, cy + 10);
    ctx.stroke();
    ctx.strokeStyle = PEST_TYPES.beetle.colour;
    for (const [dx, dy] of [[-10, -2], [10, -2], [-10, 6], [10, 6]]) {
      ctx.beginPath();
      ctx.moveTo(cx + wob + dx * 0.6, cy + dy);
      ctx.lineTo(cx + wob + dx, cy + dy + 4);
      ctx.stroke();
    }
  }
}

function drawWeed(ctx, cx, cy) {
  ctx.strokeStyle = '#1b5e20';
  ctx.lineWidth = 3;
  for (const [dx, h, lean] of [[-10, 18, -0.4], [0, 24, 0], [10, 16, 0.4]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx, cy + 14);
    ctx.quadraticCurveTo(cx + dx + lean * 20, cy - h / 2, cx + dx + lean * 26, cy - h);
    ctx.stroke();
  }
}

function drawGardener(ctx, x, y, tool) {
  // Bigger than v1: ~54 wide, ~68 tall, readable at 768x480.
  ctx.fillStyle = '#37474f';
  ctx.fillRect(x - 13, y + 12, 11, 22);
  ctx.fillRect(x + 2, y + 12, 11, 22);
  ctx.fillStyle = '#5d4037';
  ctx.fillRect(x - 13, y + 32, 11, 6);
  ctx.fillRect(x + 2, y + 32, 11, 6);
  ctx.fillStyle = '#1565c0';
  ctx.fillRect(x - 16, y - 12, 32, 26);
  ctx.fillStyle = '#f5e9c9';
  ctx.fillRect(x - 11, y - 4, 22, 18);
  ctx.fillStyle = '#ffccbc';
  ctx.beginPath();
  ctx.arc(x, y - 20, 12, 0, Math.PI * 2);
  ctx.fill();
  // Straw hat.
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(x, y - 28, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - 30, 10, Math.PI, 0);
  ctx.fill();
  // The tool in hand (right side).
  if (tool === 'can') {
    ctx.fillStyle = '#0288d1';
    ctx.fillRect(x + 14, y - 2, 16, 14);
    ctx.strokeStyle = '#0288d1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 28, y + 2);
    ctx.lineTo(x + 38, y - 8);
    ctx.stroke();
    ctx.fillStyle = '#4fc3f7';
    ctx.beginPath();
    ctx.arc(x + 39, y - 9, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (tool === 'hoe') {
    ctx.strokeStyle = '#6d4c41';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 14, y - 14);
    ctx.lineTo(x + 26, y + 12);
    ctx.stroke();
    ctx.fillStyle = '#90a4ae';
    ctx.beginPath();
    ctx.moveTo(x + 26, y + 12);
    ctx.lineTo(x + 36, y + 16);
    ctx.lineTo(x + 32, y + 24);
    ctx.lineTo(x + 22, y + 20);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#43a047';
    ctx.fillRect(x + 14, y - 6, 12, 18);
    ctx.fillStyle = '#1b5e20';
    ctx.fillRect(x + 17, y - 12, 6, 6);
    ctx.fillStyle = '#c8e6c9';
    ctx.fillRect(x + 17, y - 2, 6, 8);
  }
}

function drawWell(ctx) {
  ctx.fillStyle = '#90a4ae';
  ctx.beginPath();
  ctx.arc(WELL.x + WELL.w / 2, WELL.y + WELL.h / 2, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4fc3f7';
  ctx.beginPath();
  ctx.arc(WELL.x + WELL.w / 2, WELL.y + WELL.h / 2, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6d4c41';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(WELL.x + 8, WELL.y + WELL.h / 2);
  ctx.lineTo(WELL.x + 8, WELL.y - 6);
  ctx.moveTo(WELL.x + WELL.w - 8, WELL.y + WELL.h / 2);
  ctx.lineTo(WELL.x + WELL.w - 8, WELL.y - 6);
  ctx.stroke();
  ctx.fillStyle = '#8d6e63';
  ctx.beginPath();
  ctx.moveTo(WELL.x - 4, WELL.y - 2);
  ctx.lineTo(WELL.x + WELL.w / 2, WELL.y - 26);
  ctx.lineTo(WELL.x + WELL.w + 4, WELL.y - 2);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'WELL', WELL.x + WELL.w / 2, WELL.y + WELL.h + 14, 14, INK, 'center', true);
}

function drawStall(ctx) {
  ctx.fillStyle = '#8d6e63';
  ctx.fillRect(STALL.x, STALL.y + 60, STALL.w, 46);
  ctx.fillStyle = '#6d4c41';
  ctx.fillRect(STALL.x, STALL.y + 52, STALL.w, 10);
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#d32f2f' : '#f5e9c9';
    ctx.fillRect(STALL.x + i * (STALL.w / 8), STALL.y, STALL.w / 8, 34);
  }
  ctx.fillStyle = '#fff8e1';
  ctx.fillRect(STALL.x + 14, STALL.y + 14, 90, 22);
  text(ctx, 'MARKET', STALL.x + 59, STALL.y + 26, 15, INK, 'center', true);
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.arc(STALL.x + 130, STALL.y + 40, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e23b2e';
  ctx.beginPath();
  ctx.arc(STALL.x + 155, STALL.y + 40, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c230';
  ctx.beginPath();
  ctx.ellipse(STALL.x + 180, STALL.y + 40, 8, 12, 0.4, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'STALL — press E to sell', STALL.x + STALL.w / 2, STALL.y + STALL.h + 10, 14, INK, 'center', true);
}

function drawSoil(ctx, bed, cx, cy) {
  const shade = SOIL[bed.soilShade % SOIL.length];
  ctx.fillStyle = shade;
  ctx.fillRect(cx - PLOT_W / 2, cy - PLOT_H / 2, PLOT_W, PLOT_H);
  if (bed.crop && bed.crop.wet > 0.15) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(cx - PLOT_W / 2, cy - PLOT_H / 2, PLOT_W, PLOT_H);
  }
  // Speckles break the flat checker: deterministic dots per bed.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  const base = bed.soilShade * 13 + 5;
  for (let i = 0; i < 6; i += 1) {
    const dx = ((base + i * 29) % 80) - 40;
    const dy = ((base + i * 41) % 76) - 38;
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(59,42,24,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - PLOT_W / 2 + 1, cy - PLOT_H / 2 + 1, PLOT_W - 2, PLOT_H - 2);
}

function drawGarden(ctx, state) {
  // Fence + flower edging around the whole garden.
  ctx.strokeStyle = '#8d6e63';
  ctx.lineWidth = 6;
  ctx.strokeRect(48, 142, 706, 448);
  ctx.fillStyle = '#f48fb1';
  for (let x = 60; x < 745; x += 46) {
    ctx.beginPath();
    ctx.arc(x, 146, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, 586, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff176';
  for (let y = 170; y < 580; y += 46) {
    ctx.beginPath();
    ctx.arc(52, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(750, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < state.beds.length; i += 1) {
    const bed = state.beds[i];
    const c = bedCenter(i);
    if (!bed.tilled) {
      // Untilled ground: grass with faint plot outline.
      ctx.fillStyle = GROUND[state.seasonIndex];
      ctx.fillRect(c.x - PLOT_W / 2, c.y - PLOT_H / 2, PLOT_W, PLOT_H);
      ctx.strokeStyle = 'rgba(59,42,24,0.35)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.strokeRect(c.x - PLOT_W / 2 + 1, c.y - PLOT_H / 2 + 1, PLOT_W - 2, PLOT_H - 2);
      ctx.setLineDash([]);
      continue;
    }
    drawSoil(ctx, bed, c.x, c.y);
    if (bed.crop) {
      const def = CROPS[bed.crop.key];
      drawCrop(ctx, def, stageOf(bed.crop.growth), c.x, c.y - 4, 1.3);
    }
    if (bed.weed) drawWeed(ctx, c.x - 20, c.y + 18);
    if (bed.pest) drawPest(ctx, bed.pest, c.x + 14, c.y - 6, state.tick);
  }
}

function drawRightPanel(ctx, state) {
  const inv = state.inv;
  // Market board: all 12 sell prices.
  panel(ctx, 770, 300, 470, 178);
  text(ctx, 'MARKET — SELL PRICES', 790, 322, 17, INK, 'left', true);
  for (let i = 0; i < CROP_KEYS.length; i += 1) {
    const key = CROP_KEYS[i];
    const def = CROPS[key];
    const col = i < 6 ? 0 : 1;
    const row = i % 6;
    const x = 790 + col * 235;
    const y = 348 + row * 20;
    ctx.fillStyle = def.colour;
    ctx.beginPath();
    ctx.arc(x + 6, y, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${def.name} ${def.sellGold}g`, x + 18, y, 15, INK);
    text(ctx, `${def.seedGold}g · ${def.growS}s`, x + 132, y, 13, '#6d4c41');
  }
  text(ctx, `STOCK ${stockCount(state)} — E to sell · Winter ripe +2`, 790, 468, 13, '#6d4c41');
  // Ribbons panel.
  panel(ctx, 770, 480, 470, 148);
  text(ctx, `RIBBONS  ${state.ribbonsEarned}/10`, 790, 502, 17, INK, 'left', true);
  let col = 0;
  let row = 0;
  for (const r of RIBBONS) {
    const earned = state.ribbons[r.key];
    const x = 790 + col * 235;
    const y = 528 + row * 20;
    text(ctx, earned ? '★' : '☆', x, y, 16, earned ? '#b8860b' : '#9e9e9e', 'left', true);
    text(ctx, r.name, x + 20, y, 13, earned ? INK : '#9e9e9e');
    row += 1;
    if (row >= 5) {
      row = 0;
      col = 1;
    }
  }
  text(ctx, 'Spring Fair +2g per Spring harvest · Harvest Festival +3g per Autumn pumpkin', 790, 620, 13, '#6d4c41');
}

function pips(ctx, label, value, max, x, y) {
  text(ctx, label, x, y, 17, INK, 'left', true);
  let px = x + 74;
  for (let i = 0; i < max; i += 1) {
    ctx.fillStyle = i < value ? '#0288d1' : 'rgba(59,42,24,0.25)';
    ctx.beginPath();
    ctx.arc(px, y, 6, 0, Math.PI * 2);
    ctx.fill();
    px += 16;
  }
}

function drawHUD(ctx, state) {
  const inv = state.inv;
  panel(ctx, 0, 0, CANVAS_W, 96);
  text(ctx, 'HARVESTIDE', 24, 30, 30, INK, 'left', true);
  text(ctx, 'grow 4 seasons', 24, 62, 16, '#6d4c41');
  // ONE dominant number: the season timer.
  const left = seasonTimeLeft(state);
  const next = SEASONS[(state.seasonIndex + 1) % SEASONS.length];
  text(ctx, seasonName(state), 640, 30, 32, INK, 'center', true);
  text(ctx, `${next} IN ${mmss(left)}`, 640, 66, 18, '#6d4c41', 'center');
  text(ctx, `GOLD ${inv.gold}`, 880, 30, 20, INK, 'left', true);
  // ONE harvested-progress number (the v1 HARVEST-vs-NOW confusion is gone).
  text(ctx, `HARVESTED ${inv.harvestedTotal}/${WIN_HARVEST}`, 880, 62, 20, INK, 'left', true);
  const pestCount = state.beds.filter((b) => b.pest !== null).length;
  text(ctx, `PESTS ${pestCount}`, 1120, 30, 20, pestCount > 0 ? '#b71c1c' : INK, 'left', true);
  text(ctx, `WITHERED ${inv.withered}/${LOSE_WITHERED}`, 1120, 62, 20, INK, 'left');
  // Second strip: calendar, weather, goal, pips.
  panel(ctx, 0, 100, CANVAS_W, 42, PANEL_DARK);
  let cx = 24;
  for (let i = 0; i < SEASONS.length; i += 1) {
    const fest = i === 0 || i === 2 ? ' ★' : '';
    const label = `${SEASON_SHORT[i]}${fest}`;
    ctx.fillStyle = i === state.seasonIndex ? '#8d6e63' : 'rgba(59,42,24,0.2)';
    ctx.fillRect(cx - 4, 110, 74, 24);
    text(ctx, label, cx + 33, 122, 15, i === state.seasonIndex ? '#fff8e1' : INK, 'center', true);
    cx += 82;
  }
  text(ctx, weatherNow(state).line, 360, 122, 15, INK);
  text(ctx, `GOAL: HARVEST ${WIN_HARVEST} + HOLD ${WIN_GOLD} GOLD`, 700, 122, 15, INK, 'left', true);
  pips(ctx, 'WATER', inv.water, CAN_MAX, 1080, 122);
  // Spray pips live next to the tool slots in the bottom bar.
}

function drawBottom(ctx, state) {
  const inv = state.inv;
  // Seed row: 12 chips, selected crop outlined in gold.
  const chipW = 98;
  const startX = 40;
  for (let i = 0; i < CROP_KEYS.length; i += 1) {
    const key = CROP_KEYS[i];
    const def = CROPS[key];
    const x = startX + i * (chipW + 4);
    const y = 606;
    const selected = state.player.cropSel === key;
    ctx.fillStyle = selected ? '#ffe082' : PANEL;
    ctx.fillRect(x, y, chipW, 40);
    ctx.strokeStyle = selected ? GOLD : WOOD;
    ctx.lineWidth = selected ? 3 : 2;
    ctx.strokeRect(x + 1, y + 1, chipW - 2, 38);
    ctx.fillStyle = def.colour;
    ctx.beginPath();
    ctx.arc(x + 14, y + 20, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, def.name.slice(0, 4), x + 28, y + 14, 13, INK, 'left', true);
    text(ctx, `x${inv.seeds[key] || 0}`, x + 28, y + 30, 15, INK, 'left', true);
  }
  // Tool slots.
  const tools = [
    { key: 'can', label: '1 CAN' },
    { key: 'hoe', label: '2 HOE' },
    { key: 'spray', label: '3 SPRAY' },
  ];
  let tx = 40;
  for (const t of tools) {
    const selected = state.player.tool === t.key;
    ctx.fillStyle = selected ? '#ffe082' : PANEL;
    ctx.fillRect(tx, 656, 110, 34);
    ctx.strokeStyle = selected ? GOLD : WOOD;
    ctx.lineWidth = selected ? 3 : 2;
    ctx.strokeRect(tx + 1, 657, 108, 32);
    text(ctx, `TOOL: ${t.label}`, tx + 55, 673, 15, INK, 'center', true);
    tx += 120;
  }
  // Spray charges live next to the tool slots.
  let px = tx + 10;
  text(ctx, 'SPRAY', px, 673, 15, INK, 'left', true);
  px += 62;
  for (let i = 0; i < SPRAY_MAX; i += 1) {
    ctx.fillStyle = i < inv.spray ? '#43a047' : 'rgba(59,42,24,0.25)';
    ctx.beginPath();
    ctx.arc(px, 673, 6, 0, Math.PI * 2);
    ctx.fill();
    px += 16;
  }
  // Dialog pill.
  const line = dialogFor(state.seasonIndex);
  ctx.fillStyle = 'rgba(245,233,201,0.95)';
  ctx.fillRect(560, 656, 680, 34);
  ctx.strokeStyle = WOOD;
  ctx.lineWidth = 2;
  ctx.strokeRect(561, 657, 678, 32);
  text(ctx, line, 580, 673, 16, INK);
  // Hint bar.
  text(ctx, 'WASD move · E tend · 1 can · 2 hoe · 3 spray · Q cycle seed · TAB inventory · P pause', 40, 716, 16, '#fff8e1');
  // Toast.
  if (state.toastT > 0 && state.toast) {
    ctx.fillStyle = 'rgba(59,42,24,0.9)';
    const w = ctx.measureText(state.toast).width + 30;
    ctx.fillRect(640 - w / 2, 740, w, 30);
    text(ctx, state.toast, 640, 755, 16, '#fff8e1', 'center');
  }
  // The stock count lives in the market board footer (one number, no second
  // HUD figure) — never as a separate label over the board.
}

function drawPlay(ctx, state) {
  ctx.fillStyle = GROUND[state.seasonIndex];
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawGarden(ctx, state);
  drawWell(ctx);
  drawStall(ctx);
  drawRightPanel(ctx, state);
  drawGardener(ctx, state.player.x, state.player.y, state.player.tool);
  drawHUD(ctx, state);
  drawBottom(ctx, state);
}

function drawMenu(ctx, state) {
  drawPlay(ctx, state);
  ctx.fillStyle = 'rgba(20,26,18,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, 340, 140, 600, 500);
  text(ctx, 'HARVESTIDE', 640, 210, 54, INK, 'center', true);
  text(ctx, 'grow 4 seasons — 12 crops, 24 plots, 3 tools', 640, 258, 20, '#6d4c41', 'center');
  const items = ['NEW RUN', 'CONTINUE', 'HOW TO PLAY', 'RIBBONS', `SEED ${state.seed}`];
  let y = 320;
  for (const item of items) {
    text(ctx, item, 640, y, 24, INK, 'center', item === 'NEW RUN');
    y += 42;
  }
  text(ctx, '12 CROPS · 4 STAGES · 3 TOOLS · 2 FESTIVALS · 10 RIBBONS · 24 PLOTS', 640, 556, 15, INK, 'center', true);
  text(ctx, `RIBBONS ${state.ribbonsEarned}/10`, 640, 584, 16, '#6d4c41', 'center');
  text(ctx, 'Press Enter for NEW RUN', 640, 618, 16, INK, 'center');
}

function drawChoice(ctx, state) {
  drawPlay(ctx, state);
  ctx.fillStyle = 'rgba(20,26,18,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, 190, 150, 900, 420);
  text(ctx, 'PICK 1 OF 3 — Autumn is coming', 640, 196, 28, INK, 'center', true);
  text(ctx, `Gold ${state.inv.gold} — each pack costs gold and adds seeds`, 640, 230, 17, '#6d4c41', 'center');
  for (let i = 0; i < SEED_PACKS.length; i += 1) {
    const pack = SEED_PACKS[i];
    const x = 220 + i * 290;
    const y = 260;
    const afford = state.inv.gold >= pack.price;
    ctx.fillStyle = afford ? '#fff8e1' : 'rgba(245,233,201,0.55)';
    ctx.fillRect(x, y, 260, 240);
    ctx.strokeStyle = afford ? WOOD : '#9e9e9e';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1, y + 1, 258, 238);
    text(ctx, pack.name, x + 130, y + 36, 22, INK, 'center', true);
    text(ctx, `-${pack.price} GOLD`, x + 130, y + 76, 20, afford ? '#b71c1c' : '#9e9e9e', 'center', true);
    text(ctx, pack.benefit, x + 130, y + 120, 15, INK, 'center');
    text(ctx, pack.cost, x + 130, y + 152, 14, '#6d4c41', 'center');
    text(ctx, `Press ${i + 1}`, x + 130, y + 200, 17, INK, 'center', true);
  }
  text(ctx, 'ENTER skips the choice (no pack)', 640, 536, 16, INK, 'center');
}

function drawEnd(ctx, state) {
  const stats = state.endStats || {
    harvested: state.inv.harvestedTotal, gold: state.inv.gold,
    bySeason: state.inv.harvestedBySeason, witheredBySeason: state.inv.witheredBySeason,
    springFairBonus: state.springFairBonus, harvestFestivalBonus: state.harvestFestivalBonus,
    pumpkins: state.pumpkinsTotal, pestsCleared: state.pestsCleared,
    weedsCleared: state.weedsCleared, ribbonsEarned: state.ribbonsEarned,
    grade: state.grade || 'B', result: state.result || 'lose', seed: state.seed,
  };
  ctx.fillStyle = GROUND[3];
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, 190, 60, 900, 680);
  text(ctx, "WINTER — THE YEAR IN REVIEW", 640, 110, 30, INK, 'center', true);
  text(ctx, stats.result === 'win' ? 'A WINNING YEAR' : 'THE YEAR FELL SHORT', 640, 148, 20, stats.result === 'win' ? '#2e7d32' : '#b71c1c', 'center', true);
  text(ctx, `GRADE ${stats.grade}`, 640, 210, 56, INK, 'center', true);
  text(ctx, 'SEASONS 4/4', 420, 280, 22, INK, 'center', true);
  text(ctx, `HARVESTED ${stats.harvested}/${WIN_HARVEST}`, 640, 280, 22, INK, 'center', true);
  text(ctx, `GOLD ${stats.gold}/${WIN_GOLD}`, 860, 280, 22, INK, 'center', true);
  // Per-season bar chart (harvested per season, withered marked).
  const chartX = 300;
  const chartY = 340;
  const maxV = Math.max(1, ...stats.bySeason);
  for (let i = 0; i < 4; i += 1) {
    const h = Math.round((stats.bySeason[i] / maxV) * 90);
    ctx.fillStyle = ['#8fbf6f', '#6fae4e', '#b98a4a', '#90a4ae'][i];
    ctx.fillRect(chartX + i * 170, chartY + 90 - h, 90, h);
    text(ctx, SEASONS[i], chartX + i * 170 + 45, chartY + 112, 16, INK, 'center', true);
    text(ctx, `${stats.bySeason[i]} harvested`, chartX + i * 170 + 45, chartY + 134, 14, INK, 'center');
    text(ctx, `${stats.witheredBySeason[i]} withered`, chartX + i * 170 + 45, chartY + 154, 14, '#b71c1c', 'center');
  }
  text(ctx, `SPRING FAIR: +${stats.springFairBonus} GOLD`, 640, 540, 18, INK, 'center');
  text(ctx, `HARVEST FESTIVAL: +${stats.harvestFestivalBonus} GOLD (${stats.pumpkins} pumpkins)`, 640, 568, 18, INK, 'center');
  text(ctx, `PESTS SPRAYED ${stats.pestsCleared} · WEEDS HOED ${stats.weedsCleared}`, 640, 596, 16, '#6d4c41', 'center');
  // Ribbon row: all ten.
  let rx = 300;
  for (const r of RIBBONS) {
    const earned = state.ribbons[r.key];
    text(ctx, earned ? '★' : '☆', rx, 640, 26, earned ? '#b8860b' : '#9e9e9e', 'center', true);
    rx += 68;
  }
  text(ctx, `RIBBONS ${stats.ribbonsEarned}/10`, 640, 668, 16, INK, 'center');
  text(ctx, `SEED ${stats.seed}`, 640, 692, 15, '#6d4c41', 'center');
  text(ctx, '1 PLAY AGAIN · 2 SAME SEED · 3 MENU', 640, 720, 17, INK, 'center', true);
}

function drawInventoryOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(20,26,18,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, 390, 150, 500, 440);
  text(ctx, 'INVENTORY', 640, 190, 28, INK, 'center', true);
  let y = 240;
  for (const key of CROP_KEYS) {
    const def = CROPS[key];
    ctx.fillStyle = def.colour;
    ctx.beginPath();
    ctx.arc(430, y, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${def.name} seeds`, 450, y, 17, INK);
    text(ctx, `${state.inv.seeds[key] || 0}`, 800, y, 17, INK, 'right', true);
    y += 26;
  }
  text(ctx, `Harvest stock: ${stockCount(state)} (sell at the stall)`, 640, y + 10, 16, INK, 'center');
  text(ctx, 'TAB to close', 640, y + 40, 15, '#6d4c41', 'center');
}

// ui: { screen, paused, inventoryOpen }
export function draw(ctx, state, ui) {
  const screen = ui.screen || 'play';
  if (screen === 'menu') {
    drawMenu(ctx, state);
    return;
  }
  if (screen === 'choice') {
    drawChoice(ctx, state);
    return;
  }
  if (screen === 'end') {
    drawEnd(ctx, state);
    return;
  }
  drawPlay(ctx, state);
  if (ui.inventoryOpen) drawInventoryOverlay(ctx, state);
  if (ui.paused) {
    ctx.fillStyle = 'rgba(20,26,18,0.5)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    text(ctx, 'PAUSED — P to resume', 640, 400, 36, '#fff8e1', 'center', true);
  }
}

export function drawContactSheet() {
  return null; // the parent builds the contact sheet from the 4 shots.
}
