// Keyboard + mouse for Starfall Frontier. The game reads this, never the DOM:
// keys held right now, keys just pressed this frame, and the last click in
// sector coordinates (the autopilot's destination).
import { KEYS } from './config.js';

export function createInput(canvas, toSector) {
  const input = {
    held: new Set(),
    pressed: new Set(),
    click: null, // { x, y } in sector coordinates, consumed by the game
    mouse: { x: 0, y: 0 },
  };

  window.addEventListener('keydown', (event) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    input.held.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.held.clear();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    input.click = toSector(input.mouse.x, input.mouse.y);
  });
  return input;
}

/** Thrust direction from the keys held: -1..1 on each axis. */
export function thrustFromKeys(input) {
  const has = (codes) => codes.some((code) => input.held.has(code));
  return {
    x: (has(KEYS.right) ? 1 : 0) - (has(KEYS.left) ? 1 : 0),
    y: (has(KEYS.down) ? 1 : 0) - (has(KEYS.up) ? 1 : 0),
  };
}

export function justPressed(input, codes) {
  return codes.some((code) => input.pressed.has(code));
}

export function endFrame(input) {
  input.pressed.clear();
  input.click = null;
}
