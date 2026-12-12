// Every tuning number, layout rectangle and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule depends on screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Three hand-sized labyrinths; each level is a fresh, larger maze and the clock keeps running. */
export const LEVELS = [
  { cols: 25, rows: 17, coins: 8 },
  { cols: 29, rows: 19, coins: 10 },
  { cols: 33, rows: 21, coins: 12 },
];

/** Seconds for the whole run; reaching zero is the game-over condition. */
export const TIME_LIMIT = 360;

/** Keeper speed in maze cells per second (smooth gliding, not cell-by-cell hopping). */
export const PLAYER_SPEED = 5.6;
export const PLAYER_RADIUS = 0.32;

export const POINTS = { coin: 50, key: 200, level: 500, timeBonusPerSecond: 2 };

/** Layout: HUD strip on top, maze on the left, minimap + objective panel on the right. */
export const LAYOUT = {
  hud: { x: 0, y: 0, w: 1280, h: 66 },
  maze: { x: 18, y: 78, w: 842, h: 624 },
  panel: { x: 874, y: 78, w: 388, h: 624 },
};

export const PALETTE = {
  backdrop: '#0b0e17',
  panel: '#141a2a',
  panelEdge: '#2c3a5c',
  hud: '#10162a',
  text: '#f4ecd8',
  muted: '#9aa7c4',
  wall: '#46639c',
  wallTop: '#6f93cc',
  wallDim: '#2a3a5c',
  wallDimTop: '#3d5480',
  floorLit: '#3a2c1c',
  floorDim: '#171c2b',
  floorEdge: '#241a10',
  gold: '#f6c945',
  goldDeep: '#c98f1b',
  ember: '#ff9a3c',
  teal: '#2ee6c8',
  exit: '#39e08a',
  locked: '#e5534b',
  keeper: '#2ec4b6',
  cloak: '#14665e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'ember-lantern-labyrinth.best';

/** Fixed default seed, so every visitor meets the same labyrinth unless ?seed=N says otherwise. */
export const DEFAULT_SEED = 20261212;
