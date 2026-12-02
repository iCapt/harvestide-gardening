// HARVESTIDE v2 — the browser loop: fixed-timestep state, rendering
// read-only, input as UI commands only (architecture contract D4).
// ?shot=cover|menu|choice|end stages one screenshot scene and renders it
// once (deterministic, same seed). ?debug=1 prints an autopilot trace.

import { STEP, SEED, CANVAS_W, CANVAS_H } from './config.js';
import { createWorld, stepWorld, resolveChoice } from './world.js';
import { makeInput, onKeyDown, onKeyUp, moveVector } from './input.js';
import { applyInput, selectTool, cycleCrop } from './player.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import { ensureAudio, blip, toggleMute } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const debug = params.get('debug') === '1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const status = document.getElementById('status');

function announce(line) {
  if (status) status.textContent = line;
}

if (shotName) {
  // Screenshot mode: stage the scene, draw it once, stop.
  const staged = stageShot(shotName);
  draw(ctx, staged.state, { screen: staged.screen });
  document.title = `HARVESTIDE shot ${shotName}`;
  announce(`HARVESTIDE screenshot: ${shotName}`);
} else {
  const state = createWorld(SEED);
  const input = makeInput();
  // Test hook: the CDP play-test reads state through this handle.
  window.__harvestide = state;
  let paused = false;
  let inventoryOpen = false;
  let last = performance.now();
  let acc = 0;

  function screenFor() {
    if (state.phase === 'menu') return 'menu';
    if (state.phase === 'choice') return 'choice';
    if (state.phase === 'end') return 'end';
    return 'play';
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Tab') event.preventDefault();
    ensureAudio();
    const action = onKeyDown(input, event.code);
    if (action.type === 'tend') {
      if (state.phase === 'menu') {
        state.phase = 'play';
        announce('New run started');
      } else if (state.phase === 'choice') {
        resolveChoice(state, -1);
      } else if (state.phase === 'end') {
        // Enter on the end screen does nothing (use 1/2/3 below).
      } else if (!paused) {
        input.tend = true;
      }
      return;
    }
    if (action.type === 'tool') {
      selectTool(state, action.tool);
      return;
    }
    if (action.type === 'crop') {
      state.player.cropSel = action.crop;
      return;
    }
    if (action.type === 'cycleCrop') {
      cycleCrop(state, action.dir);
      return;
    }
    if (action.type === 'tab' && state.phase === 'play') {
      inventoryOpen = !inventoryOpen;
      return;
    }
    if (action.type === 'pause' && state.phase === 'play') {
      paused = !paused;
      return;
    }
    if (action.type === 'mute') {
      toggleMute();
      return;
    }
    if (state.phase === 'choice' && event.code.startsWith('Digit')) {
      const n = Number(event.code.slice(5)) - 1;
      if (n >= 0 && n <= 2) resolveChoice(state, n);
      return;
    }
    if (state.phase === 'end' && event.code.startsWith('Digit')) {
      const n = Number(event.code.slice(5));
      if (n === 1) {
        const fresh = createWorld((Math.random() * 1e9) | 0);
        Object.assign(state, fresh);
        state.phase = 'play';
      } else if (n === 2) {
        const fresh = createWorld(SEED);
        Object.assign(state, fresh);
        state.phase = 'play';
      } else if (n === 3) {
        const fresh = createWorld(SEED);
        Object.assign(state, fresh);
        state.phase = 'menu';
      }
    }
  });

  window.addEventListener('keyup', (event) => onKeyUp(input, event.code));

  canvas.addEventListener('mousedown', (event) => {
    ensureAudio();
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * CANVAS_W;
    const y = ((event.clientY - rect.top) / rect.height) * CANVAS_H;
    if (state.phase === 'menu') {
      state.phase = 'play';
      return;
    }
    // Walk there first; the tend fires when the gardener arrives (tending
    // from the click point would hit the wrong bed).
    state.player.moveTarget = { x, y };
    input.clickTend = true;
  });

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused && state.phase === 'play') {
      acc += dt;
      while (acc >= STEP) {
        const mv = moveVector(input);
        const intent = { mx: mv.mx, my: mv.my, tend: input.tend };
        input.tend = false;
        stepWorld(state, STEP, { apply: (s, d) => applyInput(s, d, intent) });
        acc -= STEP;
      }
      // Click-to-walk: tend once the gardener has arrived at the click.
      if (input.clickTend && !state.player.moveTarget) {
        input.clickTend = false;
        const intent = { mx: 0, my: 0, tend: true };
        stepWorld(state, STEP, { apply: (s, d) => applyInput(s, d, intent) });
      }
      if (debug && state.tick % 900 === 0) {
        console.log(
          `[trace] t=${state.time.toFixed(1)} season=${state.seasonIndex} ` +
          `harvest=${state.inv.harvestedTotal} gold=${state.inv.gold} ` +
          `withered=${state.inv.withered} pests=${state.pestsCleared} ribbons=${state.ribbonsEarned}`,
        );
      }
    }
    draw(ctx, state, { screen: screenFor(), paused, inventoryOpen });
    requestAnimationFrame(frame);
  }
  announce('HARVESTIDE — press Enter for a new run');
  requestAnimationFrame(frame);
}
