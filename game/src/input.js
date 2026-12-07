// Keyboard and mouse: WASD or arrows to move, Space to pass or charge a shot,
// Shift to sprint, P to pause, M to mute, R to restart, Enter to start.
// Clicking the pitch passes toward that spot; clicking near the opponent goal shoots.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let passPressed = false;
  let passReleased = false;
  let click = null;

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === ' ' || key === 'enter') {
      actions |= ACTION_CONFIRM;
      if (key === ' ') passPressed = true;
    }
    if (key === 'p' || key === 'escape') actions |= ACTION_PAUSE;
    if (key === 'r') actions |= ACTION_RESTART;
    if (key === 'm') actions |= ACTION_MUTE;
  });

  window.addEventListener('keyup', (event) => {
    const key = keyName(event);
    keys.delete(key);
    if (key === ' ') passReleased = true;
  });

  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.hypot(x, y);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  return {
    direction,
    sprinting() {
      return keys.has('shift');
    },
    charging() {
      return keys.has(' ');
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takePass() {
      const pressed = passPressed;
      passPressed = false;
      return pressed;
    },
    takePassRelease() {
      const released = passReleased;
      passReleased = false;
      return released;
    },
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
