// HARVESTIDE — guided capture of the 4 shots. One job: stage real game states
// from ONE run ledger (seed 20261202, the same autopilot run) so the numbers in
// every shot reconcile: choice → cover → end screen.
//   choice: Autumn starts (t=120) — the season-change choice, gold 48, 10/12.
//   cover:  Autumn +35s (t=155) — second pumpkin wave and first tomato wave
//           ripen together: 1 ripe pumpkin + 1 ripe tomato, 13/12, 62 gold.
//   menu:   Spring +26s (t=26) — mid-harvest morning, ribbons 2/6.
//   end:    Winter ends (t=240) — the year in review, grade S.
import { newRun, startRun } from './world.js';
import { runAutopilot } from './autopilot.js';
import { SEED_DEFAULT } from './config.js';

export const COVER_TIME = 155;
export const MENU_TIME = 26;
export const CHOICE_TIME = 120;
export const END_TIME = 240;

export function stageShot(name, seed = SEED_DEFAULT) {
  const state = newRun(seed);
  startRun(state);
  if (name === 'cover') {
    runAutopilot(state, COVER_TIME);
    state.frozen = true;
    return { state, label: 'cover' };
  }
  if (name === 'menu') {
    runAutopilot(state, MENU_TIME);
    state.phase = 'menu';
    state.frozen = true;
    return { state, label: 'menu' };
  }
  if (name === 'choice') {
    runAutopilot(state, CHOICE_TIME - 0.1, { autoChoose: true });
    runAutopilot(state, CHOICE_TIME + 1, { autoChoose: false });
    state.frozen = true;
    return { state, label: 'choice' };
  }
  if (name === 'end') {
    runAutopilot(state, END_TIME + 1);
    state.frozen = true;
    return { state, label: 'end' };
  }
  return { state, label: name };
}
