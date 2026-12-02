// HARVESTIDE — main loop and state machine. One job: wire input, the fixed-step
// sim, and the renderer together. The sim lives in world.js; this file only
// turns keys and clicks into commands and draws the result.
import { BED_RECTS, STALL_RECT, WELL_RECT, newRun, startRun, tick } from './world.js';
import { draw } from './render.js';
import { consumeClick, consumePressed, createInput } from './input.js';
import { createAudio } from './audio.js';
import { TOOLS, setTool, tend, updatePlayer } from './player.js';
import { buyPack } from './inventory.js';
import { stageShot } from './shots.js';
import { autopilotStep, runAutopilot, winRunSummary } from './autopilot.js';
import { PACKS, RIBBON_DEFS, SEED_DEFAULT } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fit() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(800 * scale)}px`;
}
window.addEventListener('resize', fit);
fit();

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '', 10) || SEED_DEFAULT;
const shotName = params.get('shot');
const autoMode = params.get('auto') === '1';

const audio = createAudio();
const input = createInput(canvas);
const ui = {
  particles: [], toasts: [], menuSel: 1, choiceSel: 0,
  showHowTo: false, showRibbons: false, inventoryOpen: false,
  hasRun: false, pendingTend: null,
};

let state;
if (shotName) {
  state = stageShot(shotName, seed).state;
  ui.hasRun = shotName === 'menu';
  document.title = `HARVESTIDE-SHOT-${shotName.toUpperCase()}`;
} else {
  state = newRun(seed);
}

// Debug handle for headless verification (read-only observation of the live state).
window.__harvestide = { get state() { return state; }, get ui() { return ui; } };

// ?debug=1 logs the full autopilot win run to the console (verification aid).
if (params.get('debug') === '1') {
  const probe = newRun(seed);
  startRun(probe);
  runAutopilot(probe, 241);
  console.log('[HARVESTIDE-DEBUG]', JSON.stringify(winRunSummary(probe)));
}

function toast(text) {
  ui.toasts.push({ text, t: 0 });
  if (ui.toasts.length > 3) ui.toasts.shift();
}

function burst(x, y, color) {
  for (let i = 0; i < 12; i++) {
    ui.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 140, vy: (Math.random() - 0.5) * 140 - 30,
      life: 0.6, maxLife: 0.6, color, r: 3,
    });
  }
}

const FX_COLOR = { harvest: '#8fce6a', water: '#3a8fd9', plant: '#7ac74f', hoe: '#c9a24e', sell: '#d9a521' };

function doTend() {
  const fb = tend(state);
  if (fb.ok) {
    burst(fb.x, fb.y, FX_COLOR[fb.kind] || '#ffffff');
    audio.play(fb.kind === 'harvest' ? 'harvest' : fb.kind === 'sell' ? 'sell' : fb.kind === 'water' ? 'water' : fb.kind === 'plant' ? 'plant' : 'hoe');
  } else {
    audio.play('error');
  }
  toast(fb.msg);
}

function choosePack(i) {
  const pack = PACKS[i];
  if (!pack) return;
  if (buyPack(state, pack.id)) {
    state.phase = 'play';
    audio.play('choice');
    toast(`${pack.label} bought.`);
  } else {
    audio.play('error');
    toast('Not enough gold for that pack.');
  }
}

function skipChoice() {
  state.phase = 'play';
}

const MENU_ITEMS = ['CONTINUE', 'NEW RUN', 'HOW TO PLAY', 'RIBBONS', 'SEED'];

function activateMenu() {
  const item = MENU_ITEMS[ui.menuSel];
  if (item === 'CONTINUE') {
    if (!ui.hasRun) { toast('No run in progress yet.'); return; }
    state.phase = 'play';
    ui.showHowTo = false;
    ui.showRibbons = false;
  } else if (item === 'NEW RUN') {
    state = newRun((Math.random() * 0x7fffffff) | 0);
    startRun(state);
    ui.hasRun = true;
    ui.showHowTo = false;
    ui.showRibbons = false;
  } else if (item === 'HOW TO PLAY') {
    ui.showHowTo = true;
  } else if (item === 'RIBBONS') {
    ui.showRibbons = true;
  } else if (item === 'SEED') {
    toast(`Seed ${state.seed} — SAME SEED replays this garden.`);
  }
}

function heldInput() {
  const h = input.held;
  return {
    up: h.has('KeyW') || h.has('ArrowUp'),
    down: h.has('KeyS') || h.has('ArrowDown'),
    left: h.has('KeyA') || h.has('ArrowLeft'),
    right: h.has('KeyD') || h.has('ArrowRight'),
  };
}

function handleKeys(codes) {
  for (const code of codes) {
    if (code === 'KeyM') {
      state.muted = audio.toggleMute();
      continue;
    }
    if (ui.showHowTo || ui.showRibbons) {
      if (code === 'Enter' || code === 'Escape' || code === 'Space') {
        ui.showHowTo = false;
        ui.showRibbons = false;
      }
      continue;
    }
    if (state.phase === 'menu') {
      if (code === 'ArrowUp' || code === 'KeyW') ui.menuSel = (ui.menuSel + 4) % 5;
      else if (code === 'ArrowDown' || code === 'KeyS') ui.menuSel = (ui.menuSel + 1) % 5;
      else if (code === 'Enter' || code === 'Space') activateMenu();
      continue;
    }
    if (state.phase === 'choice') {
      if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') choosePack(parseInt(code.slice(5), 10) - 1);
      else if (code === 'ArrowLeft') ui.choiceSel = (ui.choiceSel + 2) % 3;
      else if (code === 'ArrowRight') ui.choiceSel = (ui.choiceSel + 1) % 3;
      else if (code === 'Enter' || code === 'Escape') skipChoice();
      continue;
    }
    if (state.phase === 'end') {
      if (code === 'Digit1') {
        state = newRun((Math.random() * 0x7fffffff) | 0);
        startRun(state);
        ui.hasRun = true;
      } else if (code === 'Digit2') {
        const s = state.seed;
        state = newRun(s);
        startRun(state);
        ui.hasRun = true;
      } else if (code === 'Digit3') {
        state.phase = 'menu';
        ui.hasRun = false;
        ui.menuSel = 1;
      }
      continue;
    }
    // Play phase.
    if (code === 'KeyP') {
      state.paused = !state.paused;
      continue;
    }
    if (state.paused) continue;
    if (code === 'Escape') {
      state.phase = 'menu';
      ui.hasRun = true;
      ui.menuSel = 0;
      continue;
    }
    if (code === 'Tab') {
      ui.inventoryOpen = !ui.inventoryOpen;
      continue;
    }
    if (code === 'KeyE') {
      doTend();
      continue;
    }
    if (code.startsWith('Digit')) {
      const n = parseInt(code.slice(5), 10);
      if (n >= 1 && n <= 5) setTool(state, TOOLS[n - 1]);
    }
  }
}

function clickTarget(click) {
  const p = state.player;
  for (let i = 0; i < BED_RECTS.length; i++) {
    const r = BED_RECTS[i];
    if (click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h) {
      return { kind: 'bed', i, x: r.cx, y: r.cy };
    }
  }
  if (click.x >= WELL_RECT.x && click.x <= WELL_RECT.x + WELL_RECT.w && click.y >= WELL_RECT.y && click.y <= WELL_RECT.y + WELL_RECT.h) {
    return { kind: 'well', x: WELL_RECT.cx, y: WELL_RECT.cy };
  }
  if (click.x >= STALL_RECT.x && click.x <= STALL_RECT.x + STALL_RECT.w && click.y >= STALL_RECT.y && click.y <= STALL_RECT.y + STALL_RECT.h) {
    return { kind: 'stall', x: STALL_RECT.cx, y: STALL_RECT.cy };
  }
  return null;
}

function nearTarget(t) {
  const p = state.player;
  const range = t.kind === 'well' ? 110 : 130;
  return Math.hypot(p.x - t.x, p.y - t.y) <= range;
}

function handleClick() {
  const click = consumeClick(input);
  if (!click) return;
  if (state.phase === 'menu' && !ui.showHowTo && !ui.showRibbons) {
    if (click.x >= 84 && click.x <= 616) {
      for (let i = 0; i < 5; i++) {
        const y = 260 + i * 52;
        if (click.y >= y - 26 && click.y <= y + 14) {
          ui.menuSel = i;
          activateMenu();
          return;
        }
      }
    }
    return;
  }
  if (state.phase === 'choice') {
    for (let i = 0; i < 3; i++) {
      const x = 130 + i * 360;
      if (click.x >= x && click.x <= x + 320 && click.y >= 190 && click.y <= 520) {
        ui.choiceSel = i;
        choosePack(i);
        return;
      }
    }
    return;
  }
  if (state.phase !== 'play' || state.paused) return;
  const target = clickTarget(click);
  if (target) {
    if (nearTarget(target)) doTend();
    else {
      state.player.moveTarget = { x: target.x, y: target.y };
      ui.pendingTend = target;
    }
  } else {
    state.player.moveTarget = { x: click.x, y: click.y };
    ui.pendingTend = null;
  }
}

let last = performance.now();
let acc = 0;
let prevRibbons = { ...state.ribbons };
let lastStatus = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dtMs = Math.min(100, now - last);
  last = now;
  const dt = dtMs / 1000;

  handleKeys(consumePressed(input));
  handleClick();

  if (state.phase === 'play' && !state.paused && !state.frozen) {
    if (autoMode) autopilotStep(state, 1 / 60, {});
    acc += dt;
    let steps = 0;
    while (acc >= 1 / 60 && steps < 5) {
      updatePlayer(state, heldInput(), 1 / 60);
      tick(state, 1 / 60);
      acc -= 1 / 60;
      steps += 1;
    }
    if (ui.pendingTend && nearTarget(ui.pendingTend)) {
      ui.pendingTend = null;
      doTend();
    }
  }

  for (const pt of ui.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  ui.particles = ui.particles.filter((pt) => pt.life > 0);
  for (const t of ui.toasts) t.t += dt;
  ui.toasts = ui.toasts.filter((t) => t.t < 2.5);

  for (const id of Object.keys(state.ribbons)) {
    if (state.ribbons[id] && !prevRibbons[id]) {
      const def = RIBBON_DEFS.find((r) => r.id === id);
      toast(`Ribbon earned: ${def.label}`);
      audio.play('ribbon');
    }
  }
  prevRibbons = { ...state.ribbons };

  if (now - lastStatus > 1000) {
    lastStatus = now;
    statusEl.textContent = `HARVESTIDE: ${state.phase}, season ${state.season + 1} of 4, harvested ${state.harvestedTotal}, gold ${state.inv.gold}.`;
  }

  draw(ctx, state, ui);
  if (shotName) document.body.dataset.shotReady = '1';
}
requestAnimationFrame(frame);
