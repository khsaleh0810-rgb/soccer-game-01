// Keyboard and pointer input. Held keys give a steering vector and a sprint flag; one-shot
// presses (start, pause, mute, restart) are queued as bit flags and taken once by the loop, so
// a press between two frames is never lost and never counted twice. Space is a held charge
// (release fires the shot); a click is a one-shot pass toward the cursor.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let shootHeld = false;
  let shootReleased = false;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      if (!event.repeat) {
        shootHeld = true;
        actions |= ACTION_CONFIRM;
      }
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code) || SPRINT.has(event.code)) {
      keys.add(event.code);
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') {
      shootHeld = false;
      shootReleased = true;
      return;
    }
    keys.delete(event.code);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    keys.clear();
    shootHeld = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    click = { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
    actions |= ACTION_CONFIRM;
  });

  function axis(negative, positive) {
    let value = 0;
    for (const code of negative) if (keys.has(code)) value -= 1;
    for (const code of positive) if (keys.has(code)) value += 1;
    return value;
  }

  return {
    /** Steering vector, each component -1, 0 or 1. */
    move() {
      return { x: axis(LEFT, RIGHT), y: axis(UP, DOWN) };
    },
    sprint() {
      for (const code of SPRINT) if (keys.has(code)) return true;
      return false;
    },
    /** True while Space is held down (charging a shot). */
    shootHeld() {
      return shootHeld;
    },
    /** True once when Space is released, then consumed. */
    takeShootReleased() {
      const released = shootReleased;
      shootReleased = false;
      return released;
    },
    /** The last click's canvas coordinates, once, then consumed. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
