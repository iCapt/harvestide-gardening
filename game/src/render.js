// HARVESTIDE — canvas rendering. One job: draw the state, read-only. It never
// mutates the game state; input produces commands, the tick applies them, this
// file only shows the result. Wood / leather / cream HUD, brown soil beds, and
// distinct crop colours so the cover never reads as a green wash.
import { BED_RECTS, STALL_RECT, WELL_RECT } from './world.js';
import { CROPS, PACKS, RIBBON_DEFS, SEASON_SECONDS, SEASONS, SEASON_SHORT, WEATHER, WIN_GOLD, WIN_HARVEST } from './config.js';
import { stageOf } from './crops.js';
import { maraLine } from './dialog.js';
import { TOOL_LABELS } from './player.js';
import { unsoldCount } from './inventory.js';

const W = 1280;
const H = 800;
const CREAM = '#f5e9c8';
const WOOD = '#6b4a2b';
const INK = '#2e2118';
const GOLD = '#d9a521';

const PALETTES = [
  { grass: '#79b264', patch: '#6aa557' },
  { grass: '#5d9b4a', patch: '#548c43' },
  { grass: '#9a8a4a', patch: '#8a7d3c' },
  { grass: '#b9c4c9', patch: '#a9b4ba' },
];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = CREAM, edge = WOOD) {
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = edge;
  ctx.stroke();
}

function txt(ctx, str, x, y, size, color = INK, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function fmtTime(s) {
  const left = Math.max(0, Math.ceil(s));
  return `0:${String(left).padStart(2, '0')}`;
}

function hash2(x, y) {
  const h = Math.abs(Math.sin(x * 127.1 + y * 311.7) * 43758.5453) % 1;
  return h;
}

function drawGrass(ctx, state) {
  const pal = PALETTES[state.season];
  ctx.fillStyle = pal.grass;
  ctx.fillRect(0, 0, W, H);
  // Small grass tufts at hashed positions — texture without banding.
  ctx.strokeStyle = pal.patch;
  ctx.lineWidth = 2;
  for (let gy = 0; gy < 20; gy++) {
    for (let gx = 0; gx < 32; gx++) {
      if (hash2(gx, gy) > 0.72) {
        const px = gx * 40 + 8 + hash2(gy, gx) * 24;
        const py = gy * 40 + 10 + hash2(gx + 50, gy) * 20;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 3, py - 9);
        ctx.moveTo(px + 4, py);
        ctx.lineTo(px + 4, py - 10);
        ctx.moveTo(px + 8, py);
        ctx.lineTo(px + 11, py - 8);
        ctx.stroke();
      }
    }
  }
}

function drawCrop(ctx, bed, cx, cy) {
  const stage = stageOf(bed.growth);
  const crop = CROPS[bed.crop];
  if (stage === 0) {
    // SEED: three small dots in the soil.
    ctx.fillStyle = '#3d2a18';
    for (const dx of [-24, 0, 24]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (stage === 1) {
    // SPROUT: a small green shoot.
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 12);
    ctx.lineTo(cx, cy - 10);
    ctx.stroke();
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.ellipse(cx - 9, cy - 6, 9, 5, -0.5, 0, Math.PI * 2);
    ctx.ellipse(cx + 9, cy - 6, 9, 5, 0.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (stage === 2) {
    // GROWING: a bush with crop-coloured hints.
    ctx.fillStyle = crop.leaf;
    for (const [dx, dy, r] of [[-18, 6, 16], [0, -6, 18], [18, 6, 16]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.arc(cx - 8, cy + 2, 5, 0, Math.PI * 2);
    ctx.arc(cx + 10, cy - 2, 5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // RIPE: the full plant, fruit showing, gold ring around the bed.
  ctx.fillStyle = crop.leaf;
  for (const [dx, dy, r] of [[-20, 8, 17], [0, -8, 19], [20, 8, 17]]) {
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (bed.crop === 'pumpkin') {
    ctx.fillStyle = crop.color;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b25f14';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy - 18);
    ctx.lineTo(cx - 14, cy + 18);
    ctx.moveTo(cx + 14, cy - 18);
    ctx.lineTo(cx + 14, cy + 18);
    ctx.stroke();
    ctx.strokeStyle = '#3f7d33';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 26);
    ctx.lineTo(cx + 6, cy - 36);
    ctx.stroke();
  } else if (bed.crop === 'tomato') {
    ctx.fillStyle = crop.color;
    for (const [dx, dy] of [[-14, 4], [2, -8], [14, 8]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Carrot: orange shoulders peeking out of the soil, green tops.
    ctx.fillStyle = crop.color;
    for (const dx of [-16, 0, 16]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy + 12, 8, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 4;
    for (const dx of [-16, 0, 16]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx, cy + 2);
      ctx.lineTo(cx + dx - 5, cy - 14);
      ctx.moveTo(cx + dx, cy + 2);
      ctx.lineTo(cx + dx + 5, cy - 14);
      ctx.stroke();
    }
  }
}

function drawBed(ctx, state, bed, i) {
  const r = BED_RECTS[i];
  if (!bed.tilled) {
    // Untilled: grass with tufts — the hoe's work is visible.
    ctx.fillStyle = PALETTES[state.season].patch;
    rr(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.strokeStyle = '#4a7a35';
    ctx.lineWidth = 3;
    for (const [dx, dy] of [[-60, -20], [40, 20], [70, -30], [-20, 30]]) {
      ctx.beginPath();
      ctx.moveTo(r.cx + dx, r.cy + dy);
      ctx.lineTo(r.cx + dx - 6, r.cy + dy - 14);
      ctx.moveTo(r.cx + dx, r.cy + dy);
      ctx.lineTo(r.cx + dx + 6, r.cy + dy - 14);
      ctx.stroke();
    }
    return;
  }
  rr(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fillStyle = bed.wet > 0.05 ? '#5d3d22' : '#7a5230';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#4a2f18';
  ctx.stroke();
  // Furrows.
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  for (let fy = -1; fy <= 1; fy++) {
    ctx.beginPath();
    ctx.moveTo(r.x + 14, r.cy + fy * 32);
    ctx.lineTo(r.x + r.w - 14, r.cy + fy * 32);
    ctx.stroke();
  }
  if (bed.withered) {
    ctx.strokeStyle = '#8a7a66';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(r.cx - 14, r.cy + 10);
    ctx.lineTo(r.cx - 20, r.cy - 16);
    ctx.moveTo(r.cx + 10, r.cy + 10);
    ctx.lineTo(r.cx + 16, r.cy - 12);
    ctx.stroke();
    txt(ctx, 'WITHERED', r.cx, r.cy + 34, 13, '#e8dcc0', 'center');
    return;
  }
  if (bed.crop) drawCrop(ctx, bed, r.cx, r.cy);
  if (bed.weed) {
    ctx.fillStyle = '#2d5c1e';
    for (const dx of [-70, 70]) {
      ctx.beginPath();
      ctx.moveTo(r.cx + dx - 12, r.cy - 34);
      ctx.lineTo(r.cx + dx, r.cy - 52);
      ctx.lineTo(r.cx + dx + 12, r.cy - 34);
      ctx.closePath();
      ctx.fill();
    }
    txt(ctx, 'WEED', r.cx, r.cy - 56, 13, '#e8f0c0', 'center');
  }
  if (bed.crop && bed.growth >= 1) {
    // RIPE: a gold ring says "harvest me".
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 4;
    rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 12);
    ctx.stroke();
  }
  // Growth bar under the bed.
  if (bed.crop && bed.growth < 1) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(r.x + 20, r.y + r.h - 12, r.w - 40, 6);
    ctx.fillStyle = '#8fce6a';
    ctx.fillRect(r.x + 20, r.y + r.h - 12, (r.w - 40) * bed.growth, 6);
  }
}

function drawWell(ctx) {
  const r = WELL_RECT;
  ctx.fillStyle = '#8a8a8a';
  ctx.beginPath();
  ctx.arc(r.cx, r.cy + 10, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d4a55';
  ctx.beginPath();
  ctx.arc(r.cx, r.cy + 10, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(r.cx - 46, r.cy - 48, 10, 60);
  ctx.fillRect(r.cx + 36, r.cy - 48, 10, 60);
  ctx.fillStyle = '#a34a2e';
  ctx.beginPath();
  ctx.moveTo(r.cx - 56, r.cy - 44);
  ctx.lineTo(r.cx, r.cy - 72);
  ctx.lineTo(r.cx + 56, r.cy - 44);
  ctx.closePath();
  ctx.fill();
  txt(ctx, 'WELL', r.cx, r.cy + 62, 14, INK, 'center');
}

function drawStall(ctx) {
  const r = STALL_RECT;
  // Striped awning.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#a34a2e' : CREAM;
    ctx.fillRect(r.x + i * 25, r.y, 25, 34);
  }
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(r.x, r.y + 34, r.w, 66);
  ctx.fillStyle = '#8a6b45';
  ctx.fillRect(r.x + 8, r.y + 40, r.w - 16, 54);
  txt(ctx, 'STALL', r.cx, r.y + 62, 18, CREAM, 'center');
  txt(ctx, 'E = sell all', r.cx, r.y + 84, 13, '#e8dcc0', 'center');
  txt(ctx, 'MARKET', r.cx, r.y + 122, 14, INK, 'center');
}

function drawPlayer(ctx, state) {
  const p = state.player;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 22, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = '#3a6ea5';
  rr(ctx, p.x - 13, p.y - 6, 26, 26, 8);
  ctx.fill();
  // Head + straw hat.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9b36a';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 20, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a24e';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 22, 9, Math.PI, 0);
  ctx.fill();
  // Tool in hand.
  if (p.tool === 'can') {
    ctx.fillStyle = '#7a8894';
    rr(ctx, p.x + 12, p.y - 4, 18, 14, 4);
    ctx.fill();
    ctx.strokeStyle = '#7a8894';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x + 30, p.y + 2);
    ctx.lineTo(p.x + 40, p.y - 6);
    ctx.stroke();
    ctx.fillStyle = '#5a686f';
    ctx.fillRect(p.x + 12, p.y - 10, 18, 5);
  } else if (p.tool === 'hoe') {
    ctx.strokeStyle = '#8a6b45';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x + 14, p.y - 18);
    ctx.lineTo(p.x + 26, p.y + 14);
    ctx.stroke();
    ctx.fillStyle = '#9aa2a8';
    ctx.fillRect(p.x + 20, p.y + 10, 14, 7);
  } else {
    ctx.fillStyle = '#a3865a';
    ctx.beginPath();
    ctx.arc(p.x + 18, p.y + 4, 9, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, state) {
  panel(ctx, 0, 0, W, 56, CREAM, WOOD);
  txt(ctx, 'HARVESTIDE', 16, 38, 26, INK);
  const next = state.season < 3 ? SEASONS[state.season + 1] : 'YEAR END';
  const seasonLabel = state.season === 3
    ? `WINTER — YEAR ENDS IN ${fmtTime(SEASON_SECONDS - state.seasonT)}`
    : `${SEASONS[state.season]} — ${next} IN ${fmtTime(SEASON_SECONDS - state.seasonT)}`;
  txt(ctx, seasonLabel, 640, 40, 32, INK, 'center');
  txt(ctx, `GOLD ${state.inv.gold}`, 1264, 38, 20, INK, 'right');
  // Water pips.
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(1080 + i * 18, 36, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < state.player.water ? '#3a8fd9' : '#c9bda0';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = WOOD;
    ctx.stroke();
  }
  txt(ctx, 'WATER', 1064, 38, 14, INK, 'right');
}

function drawCalendar(ctx, state) {
  panel(ctx, 0, 56, W, 34, '#efe3bd', WOOD);
  let x = 16;
  for (let s = 0; s < 4; s++) {
    const active = s === state.season;
    const label = SEASON_SHORT[s] + (s === 2 ? ' ★ FEST' : '');
    ctx.fillStyle = active ? GOLD : '#d9cba4';
    rr(ctx, x, 62, 118, 22, 6);
    ctx.fill();
    if (active) { ctx.lineWidth = 2; ctx.strokeStyle = WOOD; ctx.stroke(); }
    txt(ctx, label, x + 59, 78, 14, INK, 'center');
    x += 126;
  }
  const weather = WEATHER[state.season];
  txt(ctx, `WEATHER: ${weather.label}`, 540, 78, 15, INK);
  txt(ctx, `WIN: HARVEST ${WIN_HARVEST} · GOLD ${WIN_GOLD} — NOW ${state.harvestedTotal}/${WIN_HARVEST} · ${state.inv.gold}G · WITHERED ${state.withered}/6`,
    1264, 78, 15, state.withered >= 4 ? '#a32e1e' : INK, 'right');
}

function drawDialog(ctx, state) {
  panel(ctx, 240, 94, 800, 32, '#fff6dd', WOOD);
  txt(ctx, maraLine(state.season), 640, 116, 18, INK, 'center', 'normal');
}

function drawInventory(ctx, state) {
  panel(ctx, 60, 570, 1160, 80, CREAM, WOOD);
  txt(ctx, 'SEEDS', 80, 600, 16, INK);
  let x = 170;
  for (const id of ['tomato', 'carrot', 'pumpkin']) {
    ctx.fillStyle = CROPS[id].color;
    ctx.beginPath();
    ctx.arc(x, 594, 9, 0, Math.PI * 2);
    ctx.fill();
    txt(ctx, `${CROPS[id].short} ${state.inv.seeds[id]}`, x + 16, 600, 18, INK);
    x += 150;
  }
  txt(ctx, 'HARVEST (unsold)', 700, 600, 16, INK);
  x = 880;
  for (const id of ['tomato', 'carrot', 'pumpkin']) {
    ctx.fillStyle = CROPS[id].color;
    ctx.beginPath();
    ctx.arc(x, 594, 9, 0, Math.PI * 2);
    ctx.fill();
    txt(ctx, `${CROPS[id].short} ${state.inv.harvest[id]}`, x + 16, 600, 18, INK);
    x += 130;
  }
  txt(ctx, `HARVESTED TOTAL ${state.harvestedTotal}/${WIN_HARVEST}`, 80, 636, 16, INK);
  const earned = Object.values(state.ribbons).filter(Boolean).length;
  txt(ctx, `RIBBONS ${earned}/6`, 700, 636, 16, INK);
  txt(ctx, `TOOL: ${TOOL_LABELS[state.player.tool]}`, 1080, 636, 16, INK, 'right');
}

function drawHotbar(ctx, state) {
  const tools = ['can', 'hoe', 'tomato', 'carrot', 'pumpkin'];
  let x = 440;
  for (let i = 0; i < tools.length; i++) {
    const t = tools[i];
    const sel = state.player.tool === t;
    ctx.fillStyle = sel ? GOLD : '#d9cba4';
    rr(ctx, x, 660, 78, 42, 6);
    ctx.fill();
    if (sel) { ctx.lineWidth = 3; ctx.strokeStyle = WOOD; ctx.stroke(); }
    txt(ctx, `${i + 1} ${TOOL_LABELS[t]}`, x + 39, 687, 15, INK, 'center');
    x += 84;
  }
}

function drawHintBar(ctx) {
  txt(ctx, 'WASD move · E tend · 1 can · 2 hoe · 3/4/5 seeds · TAB inventory · P pause · M mute', 640, 738, 16, '#efe3bd', 'center', 'normal');
}

function drawFx(ctx, ui) {
  for (const pt of ui.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ui.toasts.forEach((t, i) => {
    const age = t.t;
    ctx.globalAlpha = age > 2 ? Math.max(0, 1 - (age - 2) / 0.5) : 1;
    panel(ctx, 440, 140 + i * 36, 400, 30, '#fff6dd', WOOD);
    txt(ctx, t.text, 640, 161 + i * 36, 16, INK, 'center');
  });
  ctx.globalAlpha = 1;
}

function drawGarden(ctx, state, ui) {
  drawGrass(ctx, state);
  drawWell(ctx);
  drawStall(ctx);
  state.beds.forEach((bed, i) => drawBed(ctx, state, bed, i));
  drawPlayer(ctx, state);
  drawFx(ctx, ui);
  drawHud(ctx, state);
  // The lower panels belong to the play view only: under a menu / choice /
  // end overlay they would peek out from behind the panel and collide with it.
  if (state.phase === 'play') {
    drawCalendar(ctx, state);
    drawDialog(ctx, state);
    drawInventory(ctx, state);
    drawHotbar(ctx, state);
    drawHintBar(ctx);
  }
}

// --- Overlays ---

const MENU_ITEMS = ['CONTINUE', 'NEW RUN', 'HOW TO PLAY', 'RIBBONS', 'SEED'];

function drawMenu(ctx, state, ui) {
  ctx.fillStyle = 'rgba(20,16,8,0.35)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 60, 100, 580, 600, CREAM, WOOD);
  txt(ctx, 'HARVESTIDE', 90, 170, 44, INK);
  txt(ctx, 'Grow one year in the garden.', 90, 202, 18, INK, 'left', 'normal');
  MENU_ITEMS.forEach((item, i) => {
    const y = 260 + i * 52;
    const sel = ui.menuSel === i;
    if (sel) {
      ctx.fillStyle = GOLD;
      rr(ctx, 84, y - 26, 532, 40, 6);
      ctx.fill();
    }
    const label = item === 'SEED' ? `SEED ${state.seed}` : item;
    txt(ctx, (sel ? '> ' : '   ') + label, 96, y, 24, INK);
    if (item === 'RIBBONS') {
      const earned = Object.values(state.ribbons).filter(Boolean).length;
      txt(ctx, `${earned}/6`, 580, y, 20, INK, 'right');
    }
  });
  txt(ctx, '4 SEASONS · 3 CROPS · 4 STAGES · 2 TOOLS · 1 FESTIVAL · 6 RIBBONS', 90, 560, 16, INK);
  txt(ctx, 'Seasons grow crops on different schedules.', 90, 592, 15, INK, 'left', 'normal');
  txt(ctx, 'Water keeps them growing. Sell at the stall.', 90, 616, 15, INK, 'left', 'normal');
  txt(ctx, 'Win: harvest 12 and hold 40 gold by Winter’s end.', 90, 640, 15, INK, 'left', 'normal');
  txt(ctx, 'ENTER select · W/S move', 90, 676, 14, '#6b4a2b', 'left', 'normal');
}

function drawHowTo(ctx) {
  ctx.fillStyle = 'rgba(20,16,8,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 130, 700, 540, CREAM, WOOD);
  txt(ctx, 'HOW TO PLAY', 320, 180, 30, INK);
  const lines = [
    'Till beds with the hoe (2), plant seeds (3/4/5),',
    'water with the can (1). Refill the can at the well.',
    'Crops grow through 4 stages while wet:',
    'SEED → SPROUT → GROWING → RIPE.',
    'Harvest ripe crops (E), sell them at the stall (E).',
    'Weeds grow on dry beds — hoe them before they',
    'wither a crop. A ripe crop left 30 s withers too.',
    'At each season change, pick 1 of 3 seed packs.',
    'The Harvest Festival pays +3 gold per pumpkin',
    'harvested in Autumn. Winter pays +2 per crop sold.',
    'WIN: harvest 12 crops and hold 40 gold by the',
    'end of Winter. LOSE: 6 crops wither.',
  ];
  lines.forEach((l, i) => txt(ctx, l, 320, 222 + i * 34, 18, INK, 'left', 'normal'));
  txt(ctx, 'ENTER / ESC back', 320, 632, 16, '#6b4a2b', 'left', 'normal');
}

function drawRibbonsPanel(ctx, state) {
  ctx.fillStyle = 'rgba(20,16,8,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 150, 600, 480, CREAM, WOOD);
  txt(ctx, 'RIBBONS', 370, 200, 30, INK);
  RIBBON_DEFS.forEach((r, i) => {
    const earned = state.ribbons[r.id];
    const y = 250 + i * 58;
    ctx.fillStyle = earned ? GOLD : '#c9bda0';
    ctx.beginPath();
    ctx.arc(396, y - 6, 18, 0, Math.PI * 2);
    ctx.fill();
    txt(ctx, earned ? '★' : '☆', 396, y + 1, 22, INK, 'center');
    txt(ctx, r.label, 428, y, 20, INK);
    txt(ctx, r.hint, 428, y + 22, 15, '#6b4a2b', 'left', 'normal');
  });
  txt(ctx, 'ENTER / ESC back', 370, 600, 16, '#6b4a2b', 'left', 'normal');
}

function drawChoice(ctx, state, ui) {
  ctx.fillStyle = 'rgba(20,16,8,0.55)';
  ctx.fillRect(0, 0, W, H);
  const seasonName = SEASONS[state.choiceFor];
  txt(ctx, `PICK 1 OF 3 — ${seasonName} SEED PACKS`, 640, 120, 30, CREAM, 'center');
  txt(ctx, `GOLD ${state.inv.gold} · HARVESTED ${state.harvestedTotal}/${WIN_HARVEST}`, 640, 152, 18, CREAM, 'center', 'normal');
  PACKS.forEach((pack, i) => {
    const x = 130 + i * 360;
    const afford = state.inv.gold >= pack.cost;
    const sel = ui.choiceSel === i;
    panel(ctx, x, 190, 320, 330, afford ? CREAM : '#d9cba4', WOOD);
    if (sel) {
      ctx.lineWidth = 4;
      ctx.strokeStyle = GOLD;
      rr(ctx, x - 4, 186, 328, 338, 10);
      ctx.stroke();
    }
    txt(ctx, pack.label, x + 160, 236, 24, INK, 'center');
    txt(ctx, `−${pack.cost} GOLD`, x + 160, 282, 26, afford ? '#a32e1e' : '#8a7a66', 'center');
    txt(ctx, pack.benefit, x + 160, 330, 19, INK, 'center');
    // Consequence wraps onto two lines.
    const words = pack.consequence.split(' ');
    let line = '';
    let ly = 372;
    for (const w of words) {
      if ((line + ' ' + w).trim().length > 26) {
        txt(ctx, line.trim(), x + 160, ly, 16, INK, 'center', 'normal');
        ly += 24;
        line = w;
      } else line += ' ' + w;
    }
    txt(ctx, line.trim(), x + 160, ly, 16, INK, 'center', 'normal');
    txt(ctx, afford ? `PRESS ${i + 1}` : 'NOT AFFORDABLE', x + 160, 480, 18, afford ? INK : '#8a7a66', 'center');
  });
  txt(ctx, '1 / 2 / 3 choose · ENTER skip (take no pack)', 640, 580, 18, CREAM, 'center', 'normal');
}

function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(20,16,8,0.45)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 90, 60, 1100, 690, CREAM, WOOD);
  txt(ctx, 'WINTER — THE YEAR IN REVIEW', 640, 116, 30, INK, 'center');
  txt(ctx, state.won ? 'HARVEST COMPLETE' : 'THE YEAR ENDED SHORT', 640, 152, 20, state.won ? '#2e7d32' : '#a32e1e', 'center');
  txt(ctx, state.grade, 220, 280, 120, state.won ? '#b8860b' : '#8a7a66', 'center');
  txt(ctx, 'GRADE', 220, 310, 18, INK, 'center');
  txt(ctx, `SEASONS 4/4`, 420, 210, 26, INK);
  txt(ctx, `HARVESTED ${state.harvestedTotal}/${WIN_HARVEST}`, 420, 250, 26, INK);
  txt(ctx, `GOLD ${state.inv.gold}/${WIN_GOLD}`, 420, 290, 26, INK);
  txt(ctx, `WITHERED ${state.withered}/6`, 420, 330, 26, INK);
  // Per-season bar chart (each series on its own max, exact values printed).
  txt(ctx, 'HARVEST BY SEASON', 420, 360, 18, INK);
  const maxH = Math.max(1, ...state.perSeason.map((p) => p.harvested));
  state.perSeason.forEach((p, s) => {
    const x = 420 + s * 150;
    const h = Math.round((p.harvested / maxH) * 80);
    ctx.fillStyle = '#5d9b4a';
    ctx.fillRect(x, 480 - h, 60, h);
    ctx.fillStyle = '#c9bda0';
    ctx.fillRect(x, 480, 60, 4);
    txt(ctx, SEASON_SHORT[s], x + 30, 506, 16, INK, 'center');
    txt(ctx, `${p.harvested}`, x + 30, 470 - h, 20, INK, 'center');
    if (p.withered > 0) txt(ctx, `withered ${p.withered}`, x + 30, 530, 13, '#a32e1e', 'center');
  });
  txt(ctx, `HARVEST FESTIVAL: +${state.festivalBonus} GOLD (${state.autumnPumpkins} pumpkins in Autumn)`, 640, 580, 20, INK, 'center');
  // Ribbons row.
  RIBBON_DEFS.forEach((r, i) => {
    const earned = state.ribbons[r.id];
    const x = 400 + i * 80;
    ctx.fillStyle = earned ? GOLD : '#c9bda0';
    ctx.beginPath();
    ctx.arc(x, 630, 24, 0, Math.PI * 2);
    ctx.fill();
    txt(ctx, earned ? '★' : '☆', x, 638, 26, INK, 'center');
    txt(ctx, r.label.split(' ')[0], x, 668, 11, INK, 'center');
  });
  txt(ctx, `SEED ${state.seed}`, 640, 700, 18, INK, 'center', 'normal');
  txt(ctx, '1 PLAY AGAIN (new seed) · 2 SAME SEED · 3 MENU', 640, 730, 18, INK, 'center');
}

function drawInventoryPanel(ctx, state) {
  ctx.fillStyle = 'rgba(20,16,8,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 390, 180, 500, 420, CREAM, WOOD);
  txt(ctx, 'INVENTORY', 420, 230, 28, INK);
  let y = 280;
  for (const id of ['tomato', 'carrot', 'pumpkin']) {
    ctx.fillStyle = CROPS[id].color;
    ctx.beginPath();
    ctx.arc(440, y - 6, 9, 0, Math.PI * 2);
    ctx.fill();
    txt(ctx, `${CROPS[id].name} seeds: ${state.inv.seeds[id]} · harvest: ${state.inv.harvest[id]}`, 460, y, 20, INK);
    y += 40;
  }
  txt(ctx, `GOLD ${state.inv.gold} · HARVESTED ${state.harvestedTotal}/${WIN_HARVEST}`, 420, y + 10, 20, INK);
  txt(ctx, `WATER ${state.player.water}/6 · WITHERED ${state.withered}/6`, 420, y + 44, 20, INK);
  txt(ctx, 'TAB / ESC close', 420, y + 100, 16, '#6b4a2b', 'left', 'normal');
}

export function draw(ctx, state, ui) {
  drawGarden(ctx, state, ui);
  if (state.phase === 'menu') {
    drawMenu(ctx, state, ui);
    if (ui.showHowTo) drawHowTo(ctx);
    else if (ui.showRibbons) drawRibbonsPanel(ctx, state);
  } else if (state.phase === 'choice') {
    drawChoice(ctx, state, ui);
  } else if (state.phase === 'end') {
    drawEnd(ctx, state);
  } else if (state.paused) {
    ctx.fillStyle = 'rgba(20,16,8,0.55)';
    ctx.fillRect(0, 0, W, H);
    txt(ctx, 'PAUSED — P to resume', 640, 400, 32, CREAM, 'center');
  }
  if (ui.inventoryOpen && state.phase === 'play') drawInventoryPanel(ctx, state);
}
