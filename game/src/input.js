// HARVESTIDE v2 — keyboard + mouse input. Tracks held keys, click-to-walk
// targets and the tend pulse. No game logic here: this only reports intent.

export function makeInput() {
  return {
    keys: new Set(),
    mx: 0,
    my: 0,
    tend: false, // set true on the keydown/click frame, consumed by the loop
    clickX: 0,
    clickY: 0,
    clicked: false,
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function onKeyDown(input, code) {
  const dir = KEYMAP[code];
  if (dir) {
    input.keys.add(dir);
    return { type: 'move' };
  }
  if (code === 'KeyE' || code === 'Enter') return { type: 'tend' };
  if (code === 'Digit1') return { type: 'tool', tool: 'can' };
  if (code === 'Digit2') return { type: 'tool', tool: 'hoe' };
  if (code === 'Digit3') return { type: 'tool', tool: 'spray' };
  if (code === 'Digit4') return { type: 'crop', crop: 'tomato' };
  if (code === 'Digit5') return { type: 'crop', crop: 'bean' };
  if (code === 'Digit6') return { type: 'crop', crop: 'corn' };
  if (code === 'Digit7') return { type: 'crop', crop: 'carrot' };
  if (code === 'Digit8') return { type: 'crop', crop: 'strawberry' };
  if (code === 'Digit9') return { type: 'crop', crop: 'pumpkin' };
  if (code === 'KeyQ') return { type: 'cycleCrop', dir: 1 };
  if (code === 'Tab') return { type: 'tab' };
  if (code === 'KeyP') return { type: 'pause' };
  if (code === 'KeyM') return { type: 'mute' };
  return { type: 'none' };
}

export function onKeyUp(input, code) {
  const dir = KEYMAP[code];
  if (dir) input.keys.delete(dir);
}

export function moveVector(input) {
  let mx = 0;
  let my = 0;
  if (input.keys.has('left')) mx -= 1;
  if (input.keys.has('right')) mx += 1;
  if (input.keys.has('up')) my -= 1;
  if (input.keys.has('down')) my += 1;
  return { mx, my };
}
