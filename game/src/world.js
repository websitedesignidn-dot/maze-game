// The game world: three seeded labyrinths, one running clock, and the loop at the heart of the
// game — find the ember key, unlock the exit gate, descend to a bigger maze. Coins reward
// detours; the fog-of-war record (visited cells) fills the minimap as the keeper explores.
// The world knows nothing about screens or drawing; it emits named events for sound/announcements.
import { LEVELS, POINTS, TIME_LIMIT } from './config.js';
import { findPath, generateMaze, placeFeatures } from './maze.js';
import { ageTrail, createPlayer, updatePlayer } from './player.js';
import { createRandom } from './random.js';

export function createWorld(seed) {
  const state = {
    seed,
    level: 1,
    maze: null,
    player: null,
    start: null,
    exit: null,
    key: null,
    coins: [],
    hasKey: false,
    keyDiscovered: false,
    exitDiscovered: false,
    visited: new Set(),
    path: [],
    score: 0,
    coinsGot: 0,
    coinsTotal: 0,
    elapsed: 0,
    timeLeft: TIME_LIMIT,
    finished: null, // null | 'won' | 'lost'
    banner: null, // { title, sub, t } seconds remaining
    lockWarnCooldown: 0,
    particles: [],
  };
  const events = [];

  function reveal(cx, cy) {
    // Lantern light spills into the neighbouring cells: a 3x3 patch joins the map each step.
    for (let y = cy - 1; y <= cy + 1; y += 1) {
      for (let x = cx - 1; x <= cx + 1; x += 1) {
        if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) continue;
        state.visited.add(y * state.maze.cols + x);
      }
    }
    if (state.visited.has(state.key.y * state.maze.cols + state.key.x)) state.keyDiscovered = true;
    if (state.visited.has(state.exit.y * state.maze.cols + state.exit.x)) state.exitDiscovered = true;
  }

  function banner(title, sub, seconds = 3.2) {
    state.banner = { title, sub, t: seconds };
  }

  function burst(x, y, colour, count = 14) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      state.particles.push({
        x, y, vx: Math.cos(angle) * 1.6, vy: Math.sin(angle) * 1.6 - 0.6, age: 0, colour,
      });
    }
  }

  function startLevel(level) {
    const spec = LEVELS[level - 1];
    const random = createRandom(seed + level * 7919);
    state.level = level;
    state.maze = generateMaze(spec.cols, spec.rows, random);
    const placed = placeFeatures(state.maze, random, spec.coins);
    state.start = placed.start;
    state.exit = placed.exit;
    state.key = placed.key;
    state.coins = placed.coins;
    state.coinsTotal += placed.coins.length;
    state.hasKey = false;
    state.keyDiscovered = false;
    state.exitDiscovered = false;
    state.visited = new Set();
    state.path = [];
    const keepSteps = state.player ? state.player.steps : 0;
    state.player = createPlayer(placed.start);
    state.player.steps = keepSteps;
    reveal(state.player.cellX, state.player.cellY);
  }

  function reset() {
    state.score = 0;
    state.coinsGot = 0;
    state.coinsTotal = 0;
    state.elapsed = 0;
    state.timeLeft = TIME_LIMIT;
    state.finished = null;
    state.banner = null;
    state.particles = [];
    state.player = null;
    startLevel(1);
    banner('LEVEL 1 — THE OUTER LABYRINTH', 'Find the Ember Key, then reach the Exit Gate', 3.6);
  }

  /** Click-to-move: plot the shortest corridor route to a cell; any key press cancels it. */
  function setPathTo(cx, cy) {
    if (state.finished) return false;
    const path = findPath(state.maze, state.player.cellX, state.player.cellY, cx, cy);
    if (!path) return false;
    state.path = path;
    return true;
  }

  function completeLevel() {
    state.score += POINTS.level;
    events.push('level');
    burst(state.exit.x + 0.5, state.exit.y + 0.5, '#39e08a', 26);
    if (state.level >= LEVELS.length) {
      state.score += Math.floor(state.timeLeft) * POINTS.timeBonusPerSecond;
      state.finished = 'won';
      state.path = [];
      events.push('won');
      return;
    }
    const next = state.level + 1;
    startLevel(next);
    banner(
      next === 2 ? 'LEVEL 2 — THE SUNKEN GALLERIES' : 'LEVEL 3 — THE EMBER DEEP',
      'A bigger labyrinth. Find the next Ember Key',
      3.6,
    );
  }

  function collect() {
    const { cellX, cellY } = state.player;
    for (const coin of state.coins) {
      if (!coin.taken && coin.x === cellX && coin.y === cellY) {
        coin.taken = true;
        state.coinsGot += 1;
        state.score += POINTS.coin;
        burst(coin.x + 0.5, coin.y + 0.5, '#f6c945', 10);
        events.push('coin');
      }
    }
    if (!state.hasKey && state.key.x === cellX && state.key.y === cellY) {
      state.hasKey = true;
      state.score += POINTS.key;
      burst(state.key.x + 0.5, state.key.y + 0.5, '#ff9a3c', 22);
      banner('EMBER KEY FOUND!', 'The Exit Gate is unlocked — get out of the labyrinth', 4);
      events.push('key');
    }
    if (state.exit.x === cellX && state.exit.y === cellY) {
      if (state.hasKey) completeLevel();
      else if (state.lockWarnCooldown <= 0) {
        banner('THE GATE IS LOCKED', 'You need the Ember Key first', 2.4);
        state.lockWarnCooldown = 3;
        events.push('locked');
      }
    }
  }

  /**
   * Advance the world dt seconds. input is the held-key direction {x, y}; when it is zero the
   * keeper follows the click-to-move path instead.
   */
  function step(dt, input) {
    if (state.finished) return;
    state.elapsed += dt;
    state.timeLeft = Math.max(0, TIME_LIMIT - state.elapsed);
    if (state.banner) {
      state.banner.t -= dt;
      if (state.banner.t <= 0) state.banner = null;
    }
    state.lockWarnCooldown = Math.max(0, state.lockWarnCooldown - dt);
    for (const p of state.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 2.2 * dt;
    }
    state.particles = state.particles.filter((p) => p.age < 0.9);
    ageTrail(state.player, dt);

    if (state.timeLeft <= 0) {
      state.finished = 'lost';
      state.path = [];
      events.push('lost');
      return;
    }

    let move = input;
    if (input.x !== 0 || input.y !== 0) {
      state.path = [];
    } else if (state.path.length > 0) {
      const next = state.path[0];
      const dx = next.x + 0.5 - state.player.x;
      const dy = next.y + 0.5 - state.player.y;
      if (Math.hypot(dx, dy) < 0.09) {
        state.path.shift();
        move = { x: 0, y: 0 };
      } else {
        move = { x: dx, y: dy };
      }
    } else {
      move = { x: 0, y: 0 };
    }

    const entered = updatePlayer(state.player, state.maze, dt, move);
    if (entered) reveal(state.player.cellX, state.player.cellY);
    collect();
  }

  /** Share of corridor cells revealed on the minimap, 0..1. */
  function exploredRatio() {
    let seen = 0;
    for (const index of state.visited) {
      if (state.maze.cells[index] === 0) seen += 1;
    }
    return state.maze.floors === 0 ? 0 : seen / state.maze.floors;
  }

  reset();
  return {
    state,
    reset,
    step,
    setPathTo,
    exploredRatio,
    takeEvents() {
      const taken = events.slice();
      events.length = 0;
      return taken;
    },
  };
}
