// The lantern keeper: smooth gliding movement in cell coordinates with circle-versus-wall
// collision (axis-separated, so sliding along a wall feels natural), a fading footprint trail,
// and a step counter that ticks once per new cell entered.
import { PLAYER_RADIUS, PLAYER_SPEED } from './config.js';
import { isWall } from './maze.js';

export function createPlayer(start) {
  return {
    x: start.x + 0.5,
    y: start.y + 0.5,
    cellX: start.x,
    cellY: start.y,
    facing: { x: 1, y: 0 },
    moving: false,
    steps: 0,
    trail: [],
    trailMark: { x: start.x + 0.5, y: start.y + 0.5 },
  };
}

function collides(maze, x, y) {
  const r = PLAYER_RADIUS;
  const corners = [
    [x - r, y - r],
    [x + r, y - r],
    [x - r, y + r],
    [x + r, y + r],
  ];
  return corners.some(([cx, cy]) => isWall(maze, Math.floor(cx), Math.floor(cy)));
}

/**
 * Advance the keeper by dt seconds toward move ({x, y} in -1..1, need not be normalised).
 * Returns true when a new cell was entered this step.
 */
export function updatePlayer(player, maze, dt, move) {
  const length = Math.hypot(move.x, move.y);
  player.moving = length > 0.01;
  if (!player.moving) return false;
  const vx = (move.x / length) * PLAYER_SPEED * dt;
  const vy = (move.y / length) * PLAYER_SPEED * dt;
  player.facing = { x: move.x / length, y: move.y / length };
  if (!collides(maze, player.x + vx, player.y)) player.x += vx;
  if (!collides(maze, player.x, player.y + vy)) player.y += vy;

  // Footprints: drop a fading mark every third of a cell travelled.
  const sinceMark = Math.hypot(player.x - player.trailMark.x, player.y - player.trailMark.y);
  if (sinceMark > 0.34) {
    player.trail.push({ x: player.x, y: player.y, age: 0 });
    if (player.trail.length > 110) player.trail.shift();
    player.trailMark = { x: player.x, y: player.y };
  }
  const cellX = Math.floor(player.x);
  const cellY = Math.floor(player.y);
  if (cellX !== player.cellX || cellY !== player.cellY) {
    player.cellX = cellX;
    player.cellY = cellY;
    player.steps += 1;
    return true;
  }
  return false;
}

/** Age the footprint trail; marks older than ~14 seconds are gone. */
export function ageTrail(player, dt) {
  for (const mark of player.trail) mark.age += dt;
  while (player.trail.length > 0 && player.trail[0].age > 14) player.trail.shift();
}
