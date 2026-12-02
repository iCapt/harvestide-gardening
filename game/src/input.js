// HARVESTIDE — keyboard + mouse. One job: turn browser events into a small
// input object the main loop reads. No game logic here.
export function createInput(canvas) {
  const input = {
    held: new Set(),
    pressed: [],
    click: null,
  };
  const GAME_W = 1280;
  const GAME_H = 800;

  window.addEventListener('keydown', (e) => {
    if (['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.push(e.code);
    input.held.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.held.delete(e.code));
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * GAME_W;
    const y = ((e.clientY - r.top) / r.height) * GAME_H;
    input.click = { x, y };
  });
  return input;
}

export function consumePressed(input) {
  const out = input.pressed;
  input.pressed = [];
  return out;
}

export function consumeClick(input) {
  const c = input.click;
  input.click = null;
  return c;
}
