// Maze generation and route-finding. A labyrinth is a grid of cells (1 = wall, 0 = corridor)
// carved by a seeded recursive backtracker, then "braided": a few extra walls are knocked down
// so the maze has loops and a wrong turn is a detour, not a dead end every time. Breadth-first
// search over corridors powers feature placement, click-to-move paths and the shot autopilot.
import { randInt, shuffle } from './random.js';

export const WALL = 1;
export const FLOOR = 0;

const DIRS = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export function isWall(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return true;
  return maze.cells[y * maze.cols + x] === WALL;
}

/** Carve a cols x rows labyrinth (both odd) with the given seeded generator. */
export function generateMaze(cols, rows, random) {
  const cells = new Uint8Array(cols * rows).fill(WALL);
  const at = (x, y) => y * cols + x;
  // Recursive backtracker over the odd-coordinate rooms, knocking down the wall between rooms.
  const stack = [{ x: 1, y: 1 }];
  cells[at(1, 1)] = FLOOR;
  while (stack.length > 0) {
    const room = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ x: room.x + d.x * 2, y: room.y + d.y * 2, wx: room.x + d.x, wy: room.y + d.y }))
      .filter((n) => n.x > 0 && n.y > 0 && n.x < cols - 1 && n.y < rows - 1 && cells[at(n.x, n.y)] === WALL);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = options[randInt(random, options.length)];
    cells[at(next.wx, next.wy)] = FLOOR;
    cells[at(next.x, next.y)] = FLOOR;
    stack.push({ x: next.x, y: next.y });
  }
  // Braid: open ~10% of interior walls that join two corridors, creating loops to explore.
  const braidWalls = [];
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      if (cells[at(x, y)] !== WALL) continue;
      const horizontal = cells[at(x - 1, y)] === FLOOR && cells[at(x + 1, y)] === FLOOR;
      const vertical = cells[at(x, y - 1)] === FLOOR && cells[at(x, y + 1)] === FLOOR;
      if (horizontal !== vertical) braidWalls.push({ x, y });
    }
  }
  shuffle(random, braidWalls);
  const openings = Math.floor(braidWalls.length * 0.1);
  for (let i = 0; i < openings; i += 1) cells[at(braidWalls[i].x, braidWalls[i].y)] = FLOOR;

  let floors = 0;
  for (let i = 0; i < cells.length; i += 1) if (cells[i] === FLOOR) floors += 1;
  return { cols, rows, cells, floors };
}

/** BFS distance (in cells) from a start cell to every corridor; -1 where unreachable. */
export function bfsDistances(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (const d of DIRS) {
      const nx = cell.x + d.x;
      const ny = cell.y + d.y;
      if (isWall(maze, nx, ny) || dist[ny * maze.cols + nx] !== -1) continue;
      dist[ny * maze.cols + nx] = dist[cell.y * maze.cols + cell.x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

/** Shortest corridor path from start to target (start excluded, target included), or null. */
export function findPath(maze, sx, sy, tx, ty) {
  if (isWall(maze, tx, ty)) return null;
  if (sx === tx && sy === ty) return [];
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [{ x: sx, y: sy }];
  prev[sy * maze.cols + sx] = -1;
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    if (cell.x === tx && cell.y === ty) break;
    for (const d of DIRS) {
      const nx = cell.x + d.x;
      const ny = cell.y + d.y;
      if (isWall(maze, nx, ny) || prev[ny * maze.cols + nx] !== -2) continue;
      prev[ny * maze.cols + nx] = cell.y * maze.cols + cell.x;
      queue.push({ x: nx, y: ny });
    }
  }
  if (prev[ty * maze.cols + tx] === -2) return null;
  const path = [];
  let cursor = ty * maze.cols + tx;
  while (cursor !== -1 && cursor !== sy * maze.cols + sx) {
    path.push({ x: cursor % maze.cols, y: Math.floor(cursor / maze.cols) });
    cursor = prev[cursor];
  }
  return path.reverse();
}

/**
 * Place the keeper, exit gate, ember key and coins. The exit is the corridor farthest from the
 * start; the key hides at a far dead end, so unlocking the gate is a real expedition; coins are
 * scattered away from the start to reward detours.
 */
export function placeFeatures(maze, random, coinCount) {
  const start = { x: 1, y: maze.rows - 2 };
  const dist = bfsDistances(maze, start.x, start.y);
  const corridors = [];
  for (let y = 1; y < maze.rows - 1; y += 1) {
    for (let x = 1; x < maze.cols - 1; x += 1) {
      if (!isWall(maze, x, y)) corridors.push({ x, y, d: dist[y * maze.cols + x] });
    }
  }
  const farthest = (list) => list.reduce((best, c) => (c.d > best.d ? c : best), list[0]);
  const exit = farthest(corridors);

  const deadEnds = corridors.filter((c) => {
    if (c.x === exit.x && c.y === exit.y) return false;
    const open = DIRS.filter((d) => !isWall(maze, c.x + d.x, c.y + d.y)).length;
    return open === 1 && c.d > 8;
  });
  const keyPool = deadEnds.length > 0 ? deadEnds : corridors.filter((c) => !(c.x === exit.x && c.y === exit.y));
  // Prefer a key that is far from both the start and the exit, so the route bends back on itself.
  const distFromExit = bfsDistances(maze, exit.x, exit.y);
  const key = keyPool.reduce((best, c) => {
    const score = c.d + distFromExit[c.y * maze.cols + c.x] * 0.6;
    return score > best.score ? { ...c, score } : best;
  }, { ...keyPool[0], score: -1 });

  const taken = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`, `${key.x},${key.y}`]);
  const coinPool = shuffle(random, corridors.filter((c) => c.d >= 6 && !taken.has(`${c.x},${c.y}`)));
  const coins = [];
  for (const c of coinPool) {
    if (coins.length >= coinCount) break;
    if (coins.some((o) => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 4)) continue;
    coins.push({ x: c.x, y: c.y, taken: false });
  }
  return {
    start,
    exit: { x: exit.x, y: exit.y },
    key: { x: key.x, y: key.y },
    coins,
  };
}
