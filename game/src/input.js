// Keyboard and pointer input. Held keys give a steering direction (most recent axis wins, so
// turning a corner feels instant); one-shot presses (confirm, pause, restart, mute) are queued
// as bit flags and taken once by the loop. Pointer presses are reported in logical 1280x720
// coordinates for click-to-move. Movement letters (WASD) never double as commands.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

const DIRS = {
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas, field) {
  const held = []; // direction codes, most recent last
  let actions = 0;
  let pointerHandler = null;

  window.addEventListener('keydown', (event) => {
    if (DIRS[event.code]) {
      if (!held.includes(event.code)) held.push(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const index = held.indexOf(event.code);
    if (index !== -1) held.splice(index, 1);
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.length = 0;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * field.width;
    const y = ((event.clientY - rect.top) / rect.height) * field.height;
    if (pointerHandler) pointerHandler(x, y);
  });

  return {
    /** Current steering direction; the most recently pressed key wins outright. */
    direction() {
      if (held.length === 0) return { x: 0, y: 0 };
      return DIRS[held[held.length - 1]];
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    onPointer(handler) {
      pointerHandler = handler;
    },
  };
}
