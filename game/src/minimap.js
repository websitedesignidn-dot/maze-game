// The fog-of-war minimap: only cells the lantern has revealed are drawn, so the map visibly
// fills in as the keeper explores. The keeper is always marked; the key and exit gate appear
// once discovered, which turns the minimap into a planning tool instead of a spoiler.
import { FONT, PALETTE } from './config.js';

export function drawMinimap(ctx, world, rect) {
  const { state } = world;
  const { maze } = state;
  ctx.save();
  ctx.fillStyle = '#0a0d16';
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.stroke();

  const cell = Math.min((rect.w - 20) / maze.cols, (rect.h - 20) / maze.rows);
  const ox = rect.x + (rect.w - cell * maze.cols) / 2;
  const oy = rect.y + (rect.h - cell * maze.rows) / 2;

  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (!state.visited.has(y * maze.cols + x)) continue;
      const wall = maze.cells[y * maze.cols + x] === 1;
      ctx.fillStyle = wall ? '#33477a' : '#c9a86a';
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }

  const marker = (cx, cy, colour, radius) => {
    ctx.fillStyle = colour;
    ctx.strokeStyle = '#0a0d16';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  if (state.exitDiscovered) marker(state.exit.x, state.exit.y, PALETTE.exit, Math.max(4, cell * 0.55));
  if (state.keyDiscovered && !state.hasKey) marker(state.key.x, state.key.y, PALETTE.ember, Math.max(4, cell * 0.55));
  marker(state.player.cellX, state.player.cellY, '#ffffff', Math.max(4.5, cell * 0.6));
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(
    ox + (state.player.cellX + 0.5) * cell,
    oy + (state.player.cellY + 0.5) * cell,
    Math.max(7, cell * 0.85),
    0,
    Math.PI * 2,
  );
  ctx.stroke();

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`EXPLORED ${Math.round(world.exploredRatio() * 100)}%`, rect.x + rect.w - 12, rect.y + 20);
  ctx.restore();
}
