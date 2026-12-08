// Keyboard + mouse input. One clear job: turn browser events into a
// single, testable input state the game loop reads each frame.

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  pass: ['Space', 'KeyJ'],
  shoot: ['KeyK', 'KeyX'],
  chip: ['KeyL', 'KeyC'],
  sprint: ['ShiftLeft', 'ShiftRight'],
};

export function createInput(canvas) {
  const state = {
    keys: new Set(),
    mouse: { x: 0, y: 0, inside: false },
    mouseClicked: null, // {x, y} in canvas pixels, consumed by the loop
    anyKeyPressed: false,
  };

  function codeOf(e) {
    return e.code;
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      state.keys.add(codeOf(e));
      state.anyKeyPressed = true;
    }
  });
  window.addEventListener('keyup', (e) => state.keys.delete(codeOf(e)));
  window.addEventListener('blur', () => state.keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = e.clientX - rect.left;
    state.mouse.y = e.clientY - rect.top;
    state.mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => { state.mouse.inside = false; });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseClicked = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    state.anyKeyPressed = true;
  });

  return state;
}

export function isDown(input, action) {
  return KEYS[action].some((code) => input.keys.has(code));
}

// Was this action pressed since the last frame? Call once per frame per action.
export function pressedOnce(input, action, prevKeys) {
  return KEYS[action].some((code) => input.keys.has(code) && !prevKeys.has(code));
}

export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (isDown(input, 'left')) x -= 1;
  if (isDown(input, 'right')) x += 1;
  if (isDown(input, 'up')) y -= 1;
  if (isDown(input, 'down')) y += 1;
  const len = Math.hypot(x, y);
  if (len > 0) { x /= len; y /= len; }
  return { x, y };
}
