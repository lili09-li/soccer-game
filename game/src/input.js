// Keyboard and mouse: WASD or arrows to move, Space to pass or charge a shot,
// Shift to sprint, C to switch to another red player, V to switch the camera
// between the whole pitch and a close-up that follows your player, P to pause,
// M to mute, R to restart, Enter to start. Clicking the pitch passes toward that
// spot; clicking near the opponent goal shoots instead.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_SWITCH = 16;
export const ACTION_DEMO = 32;
export const ACTION_CAMERA = 64;

// Which keys move the player, as [x, y] steps. Both WASD and the arrows count.
const MOVES = {
  a: [-1, 0],
  arrowleft: [-1, 0],
  d: [1, 0],
  arrowright: [1, 0],
  w: [0, -1],
  arrowup: [0, -1],
  s: [0, 1],
  arrowdown: [0, 1],
};

// Keys that fire one action each, with no other state to track.
const SINGLE_ACTIONS = {
  p: ACTION_PAUSE,
  escape: ACTION_PAUSE,
  r: ACTION_RESTART,
  m: ACTION_MUTE,
  c: ACTION_SWITCH,
  v: ACTION_CAMERA,
  2: ACTION_DEMO,
};

export function createInput(canvas) {
  const down = new Set();
  let queued = 0;
  let passDown = false;
  let passUp = false;
  let pointer = null;

  // Every key is lowercased, including multi-character ones: the browser reports
  // 'Enter', 'ArrowLeft' and 'Shift', and the action table below is all lowercase.
  // (Without this, Enter never matched 'enter' and the title screen would not
  // start on Enter at all.)
  const readKey = (event) => event.key.toLowerCase();
  const scrollsPage = (key) => key === ' ' || key.startsWith('arrow');

  const onDown = (event) => {
    const key = readKey(event);
    if (scrollsPage(key)) event.preventDefault();
    if (event.repeat) return;
    down.add(key);
    if (key === ' ' || key === 'enter') {
      queued |= ACTION_CONFIRM;
      if (key === ' ') passDown = true;
    }
    const single = SINGLE_ACTIONS[key];
    if (single !== undefined) queued |= single;
  };

  const onUp = (event) => {
    const key = readKey(event);
    down.delete(key);
    if (key === ' ') passUp = true;
  };

  const onPointer = (event) => {
    const rect = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  canvas.addEventListener('mousedown', onPointer);

  const direction = () => {
    let x = 0;
    let y = 0;
    for (const key of down) {
      const step = MOVES[key];
      if (step === undefined) continue;
      x += step[0];
      y += step[1];
    }
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    return { x, y };
  };

  return {
    direction,
    sprinting() {
      return down.has('shift');
    },
    charging() {
      return down.has(' ');
    },
    takeActions() {
      const taken = queued;
      queued = 0;
      return taken;
    },
    takePass() {
      const pressed = passDown;
      passDown = false;
      return pressed;
    },
    takePassRelease() {
      const released = passUp;
      passUp = false;
      return released;
    },
    takeClick() {
      const taken = pointer;
      pointer = null;
      return taken;
    },
  };
}
