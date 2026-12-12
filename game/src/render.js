// All drawing: the labyrinth with lantern-lit explored corridors, the keeper and its trail,
// coins, the ember key, the exit gate, the HUD strip, the side panel (minimap, objective,
// legend, controls), banners, and the title / pause / end screens. Explored cells burn warm;
// unexplored walls stay dim blue but readable, so the maze shape is always legible at a glance
// while the minimap carries the fog-of-war story.
import { FIELD, FONT, LAYOUT, LEVELS, PALETTE } from './config.js';
import { drawMinimap } from './minimap.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Pixel geometry of the maze on screen; also used to turn clicks into cells. */
export function mazeGeometry(maze) {
  const rect = LAYOUT.maze;
  const cell = Math.floor(Math.min(rect.w / maze.cols, rect.h / maze.rows));
  return {
    cell,
    ox: rect.x + (rect.w - cell * maze.cols) / 2,
    oy: rect.y + (rect.h - cell * maze.rows) / 2,
  };
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function panelBox(ctx, rect) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.stroke();
}

function drawHud(ctx, state, muted) {
  ctx.fillStyle = PALETTE.hud;
  ctx.fillRect(0, 0, FIELD.width, LAYOUT.hud.h);
  ctx.fillStyle = PALETTE.ember;
  ctx.fillRect(0, LAYOUT.hud.h - 3, FIELD.width, 3);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 25px ${FONT}`;
  ctx.fillText('EMBER LANTERN LABYRINTH', 20, 34);

  const stats = [
    ['SCORE', String(state.score), PALETTE.gold],
    ['TIME LEFT', formatTime(state.timeLeft), state.timeLeft < 45 ? PALETTE.locked : PALETTE.text],
    ['LEVEL', `${state.level} / ${LEVELS.length}`, PALETTE.teal],
    ['STEPS', String(state.player.steps), PALETTE.text],
    ['COINS', `${state.coinsGot} / ${state.coinsTotal}`, PALETTE.gold],
    ['KEY', state.hasKey ? 'YES' : 'NO', state.hasKey ? PALETTE.ember : PALETTE.muted],
  ];
  let x = 452;
  for (const [label, value, colour] of stats) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(label, x, 18);
    ctx.fillStyle = colour;
    ctx.font = `800 27px ${FONT}`;
    ctx.fillText(value, x, 44);
    x += label === 'TIME LEFT' ? 128 : 112;
  }
  if (muted) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('MUTED (M)', FIELD.width - 16, 18);
  }
  ctx.textBaseline = 'alphabetic';
}

function drawMaze(ctx, world, now) {
  const { state } = world;
  const { maze } = state;
  const geo = mazeGeometry(maze);
  const { cell, ox, oy } = geo;

  ctx.fillStyle = '#0d1120';
  ctx.beginPath();
  ctx.roundRect(LAYOUT.maze.x - 6, LAYOUT.maze.y - 6, LAYOUT.maze.w + 12, LAYOUT.maze.h + 12, 14);
  ctx.fill();

  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const px = ox + x * cell;
      const py = oy + y * cell;
      const seen = state.visited.has(y * maze.cols + x);
      if (maze.cells[y * maze.cols + x] === 1) {
        ctx.fillStyle = seen ? PALETTE.wall : PALETTE.wallDim;
        ctx.fillRect(px, py, cell, cell);
        ctx.fillStyle = seen ? PALETTE.wallTop : PALETTE.wallDimTop;
        ctx.fillRect(px, py, cell, Math.max(3, cell * 0.18));
      } else {
        ctx.fillStyle = seen ? PALETTE.floorLit : PALETTE.floorDim;
        ctx.fillRect(px, py, cell, cell);
        ctx.strokeStyle = seen ? PALETTE.floorEdge : '#10141f';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
      }
    }
  }

  // Wall torches: a deterministic sprinkle of flames on walls beside explored corridors.
  for (let y = 1; y < maze.rows - 1; y += 1) {
    for (let x = 1; x < maze.cols - 1; x += 1) {
      if (maze.cells[y * maze.cols + x] !== 1) continue;
      if ((x * 31 + y * 17) % 23 !== 0) continue;
      if (!state.visited.has(y * maze.cols + x)) continue;
      const flicker = 0.75 + 0.25 * Math.sin(now * 9 + x * 1.7 + y);
      const tx = ox + (x + 0.5) * cell;
      const ty = oy + (y + 0.5) * cell;
      const glow = ctx.createRadialGradient(tx, ty, 1, tx, ty, cell * 1.5);
      glow.addColorStop(0, `rgba(255,154,60,${0.5 * flicker})`);
      glow.addColorStop(1, 'rgba(255,154,60,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(tx - cell * 1.5, ty - cell * 1.5, cell * 3, cell * 3);
      ctx.fillStyle = PALETTE.ember;
      ctx.beginPath();
      ctx.arc(tx, ty, Math.max(2.5, cell * 0.13 * flicker), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Click-to-move route dots.
  ctx.fillStyle = 'rgba(46,230,200,0.75)';
  for (const stepCell of state.path) {
    ctx.beginPath();
    ctx.arc(ox + (stepCell.x + 0.5) * cell, oy + (stepCell.y + 0.5) * cell, Math.max(2, cell * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }

  // Footprint trail.
  for (const mark of state.player.trail) {
    const alpha = Math.max(0, 0.55 * (1 - mark.age / 14));
    ctx.fillStyle = `rgba(246,201,69,${alpha})`;
    ctx.beginPath();
    ctx.arc(ox + mark.x * cell, oy + mark.y * cell, Math.max(1.8, cell * 0.08), 0, Math.PI * 2);
    ctx.fill();
  }

  // Coins.
  for (const coin of state.coins) {
    if (coin.taken) continue;
    const cx = ox + (coin.x + 0.5) * cell;
    const cy = oy + (coin.y + 0.5) * cell + Math.sin(now * 3 + coin.x) * cell * 0.05;
    ctx.fillStyle = PALETTE.gold;
    ctx.strokeStyle = PALETTE.goldDeep;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(cx - cell * 0.08, cy - cell * 0.08, cell * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }

  // The ember key, labelled so its purpose is obvious at thumbnail size.
  if (!state.hasKey) {
    const cx = ox + (state.key.x + 0.5) * cell;
    const cy = oy + (state.key.y + 0.5) * cell;
    const pulse = 0.5 + 0.5 * Math.sin(now * 4);
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, cell * 1.6);
    glow.addColorStop(0, `rgba(255,154,60,${0.55 + 0.3 * pulse})`);
    glow.addColorStop(1, 'rgba(255,154,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - cell * 1.6, cy - cell * 1.6, cell * 3.2, cell * 3.2);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = Math.max(3, cell * 0.14);
    ctx.beginPath();
    ctx.arc(cx - cell * 0.16, cy - cell * 0.1, cell * 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - cell * 0.02, cy + cell * 0.04);
    ctx.lineTo(cx + cell * 0.34, cy + cell * 0.34);
    ctx.moveTo(cx + cell * 0.2, cy + cell * 0.2);
    ctx.lineTo(cx + cell * 0.34, cy + cell * 0.12);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 ${Math.max(11, cell * 0.42)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('KEY', cx, cy - cell * 0.62);
  }

  // The exit gate: a glowing portal arch, chained red while locked, open green once unlocked.
  {
    const cx = ox + (state.exit.x + 0.5) * cell;
    const cy = oy + (state.exit.y + 0.5) * cell;
    const open = state.hasKey;
    const colour = open ? PALETTE.exit : PALETTE.locked;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, cell * 2);
    glow.addColorStop(0, open ? 'rgba(57,224,138,0.65)' : 'rgba(229,83,75,0.5)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - cell * 2, cy - cell * 2, cell * 4, cell * 4);
    ctx.fillStyle = open ? '#0e3d27' : '#3d1414';
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(3, cell * 0.13);
    ctx.beginPath();
    ctx.moveTo(cx - cell * 0.42, cy + cell * 0.48);
    ctx.lineTo(cx - cell * 0.42, cy - cell * 0.1);
    ctx.quadraticCurveTo(cx, cy - cell * 0.72, cx + cell * 0.42, cy - cell * 0.1);
    ctx.lineTo(cx + cell * 0.42, cy + cell * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (open) {
      ctx.fillStyle = PALETTE.exit;
      ctx.beginPath();
      ctx.moveTo(cx - cell * 0.14, cy - cell * 0.22);
      ctx.lineTo(cx + cell * 0.2, cy + cell * 0.08);
      ctx.lineTo(cx - cell * 0.14, cy + cell * 0.38);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = Math.max(2.5, cell * 0.1);
      ctx.strokeRect(cx - cell * 0.18, cy - cell * 0.02, cell * 0.36, cell * 0.32);
      ctx.beginPath();
      ctx.arc(cx, cy - cell * 0.02, cell * 0.14, Math.PI, 0);
      ctx.stroke();
    }
    ctx.fillStyle = colour;
    ctx.font = `800 ${Math.max(11, cell * 0.42)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(open ? 'EXIT OPEN' : 'EXIT', cx, cy - cell * 0.85);
  }

  // Start marker.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 ${Math.max(10, cell * 0.36)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('START', ox + (state.start.x + 0.5) * cell, oy + (state.start.y + 0.5) * cell - cell * 0.58);

  // Particles (coin/key/level bursts).
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / 0.9);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(ox + p.x * cell, oy + p.y * cell, Math.max(2, cell * 0.1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The keeper and its lantern.
  const px = ox + state.player.x * cell;
  const py = oy + state.player.y * cell;
  const lantern = ctx.createRadialGradient(px, py, 2, px, py, cell * 3.4);
  lantern.addColorStop(0, 'rgba(255,190,90,0.5)');
  lantern.addColorStop(0.55, 'rgba(255,154,60,0.18)');
  lantern.addColorStop(1, 'rgba(255,154,60,0)');
  ctx.fillStyle = lantern;
  ctx.fillRect(px - cell * 3.4, py - cell * 3.4, cell * 6.8, cell * 6.8);

  const bob = state.player.moving ? Math.sin(now * 14) * cell * 0.04 : 0;
  ctx.fillStyle = PALETTE.cloak;
  ctx.strokeStyle = '#0a2e2a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, py - cell * 0.42 + bob);
  ctx.quadraticCurveTo(px + cell * 0.4, py - cell * 0.05 + bob, px + cell * 0.34, py + cell * 0.46);
  ctx.lineTo(px - cell * 0.34, py + cell * 0.46);
  ctx.quadraticCurveTo(px - cell * 0.4, py - cell * 0.05 + bob, px, py - cell * 0.42 + bob);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f2d5b8';
  ctx.beginPath();
  ctx.arc(px, py - cell * 0.22 + bob, cell * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.keeper;
  ctx.beginPath();
  ctx.arc(px, py - cell * 0.3 + bob, cell * 0.21, Math.PI, 0);
  ctx.fill();
  // Lantern held toward the facing direction.
  const lx = px + state.player.facing.x * cell * 0.48;
  const ly = py + state.player.facing.y * cell * 0.48 + bob;
  ctx.fillStyle = PALETTE.gold;
  ctx.strokeStyle = PALETTE.goldDeep;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(lx - cell * 0.13, ly - cell * 0.16, cell * 0.26, cell * 0.34, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff7d6';
  ctx.beginPath();
  ctx.arc(lx, ly, cell * 0.09, 0, Math.PI * 2);
  ctx.fill();
  // "YOU" label so the player is unmistakable in a thumbnail.
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.max(11, cell * 0.4)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('YOU', px, py - cell * 0.62);
}

function drawPanel(ctx, world) {
  const { state } = world;
  const rect = LAYOUT.panel;
  panelBox(ctx, rect);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 21px ${FONT}`;
  ctx.fillText('MINIMAP — FOG OF WAR', rect.x + 18, rect.y + 32);
  drawMinimap(ctx, world, { x: rect.x + 16, y: rect.y + 44, w: rect.w - 32, h: 252 });

  // Objective box.
  const objY = rect.y + 312;
  ctx.fillStyle = '#1a1430';
  ctx.strokeStyle = PALETTE.ember;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(rect.x + 16, objY, rect.w - 32, 86, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.ember;
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText('OBJECTIVE', rect.x + 32, objY + 26);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 24px ${FONT}`;
  const objective = state.finished === 'won'
    ? 'You escaped the labyrinth!'
    : state.finished === 'lost'
      ? 'The lantern went out…'
      : state.hasKey
        ? 'Reach the EXIT GATE!'
        : 'Find the EMBER KEY';
  ctx.fillText(objective, rect.x + 32, objY + 58);

  // Legend.
  const legend = [
    ['#ffffff', 'You, the lantern keeper'],
    [PALETTE.ember, 'Ember Key — unlocks the gate'],
    [PALETTE.exit, 'Exit Gate — escape here'],
    [PALETTE.gold, 'Coin — +50 points'],
  ];
  let ly = objY + 128;
  ctx.font = `600 17px ${FONT}`;
  for (const [colour, label] of legend) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(rect.x + 34, ly - 6, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(label, rect.x + 52, ly);
    ly += 30;
  }

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 16px ${FONT}`;
  ctx.fillText('Arrows / WASD — move    Click — walk there', rect.x + 18, rect.y + rect.h - 42);
  ctx.fillText('P — pause    R — restart    M — mute', rect.x + 18, rect.y + rect.h - 16);
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const w = 640;
  const x = (LAYOUT.maze.x + LAYOUT.maze.w / 2) - w / 2;
  const y = LAYOUT.maze.y + 18;
  ctx.fillStyle = 'rgba(16,12,28,0.92)';
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 78, 14);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 32px ${FONT}`;
  ctx.fillText(state.banner.title, x + w / 2, y + 38);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText(state.banner.sub, x + w / 2, y + 64);
}

function overlay(ctx) {
  ctx.fillStyle = 'rgba(5,7,14,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

function drawTitle(ctx, best) {
  overlay(ctx);
  const cx = FIELD.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ember;
  ctx.font = `800 74px ${FONT}`;
  ctx.fillText('EMBER LANTERN', cx, 190);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 74px ${FONT}`;
  ctx.fillText('LABYRINTH', cx, 268);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 23px ${FONT}`;
  ctx.fillText('Three sunken labyrinths. One lantern. Six minutes of light.', cx, 316);

  const lines = [
    'Explore the maze — your minimap fills in as the lantern reveals it.',
    'Find the EMBER KEY to unlock the EXIT GATE, grab coins on the way,',
    'and escape all 3 levels before the timer runs out.',
    '',
    'Move: Arrow keys / WASD, or click a corridor to walk there',
    'P pause · R restart · M mute',
  ];
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 22px ${FONT}`;
  lines.forEach((line, i) => ctx.fillText(line, cx, 376 + i * 34));

  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText('PRESS ENTER OR CLICK TO START', cx, 628);
  if (best > 0) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText(`Best score: ${best}`, cx, 666);
  }
}

function drawEnd(ctx, state, best) {
  overlay(ctx);
  const cx = FIELD.width / 2;
  const won = state.finished === 'won';
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? PALETTE.exit : PALETTE.locked;
  ctx.font = `800 68px ${FONT}`;
  ctx.fillText(won ? 'MAZE COMPLETE!' : 'GAME OVER', cx, 176);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText(
    won ? 'The keeper escapes with the lantern still burning.' : 'The light ran out inside the labyrinth.',
    cx,
    220,
  );

  const stats = [
    ['FINAL SCORE', String(state.score)],
    ['TIME', formatTime(state.elapsed)],
    ['STEPS', String(state.player.steps)],
    ['COINS', `${state.coinsGot} / ${state.coinsTotal}`],
    ['LEVEL REACHED', `${state.level} / ${LEVELS.length}`],
    ['BEST SCORE', String(Math.max(best, state.score))],
  ];
  const boxW = 460;
  const boxX = cx - boxW / 2;
  const boxY = 256;
  ctx.fillStyle = 'rgba(20,26,42,0.95)';
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, stats.length * 46 + 28, 14);
  ctx.fill();
  ctx.stroke();
  stats.forEach(([label, value], i) => {
    const y = boxY + 44 + i * 46;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 19px ${FONT}`;
    ctx.fillText(label, boxX + 36, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(value, boxX + boxW - 36, y);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `800 28px ${FONT}`;
  ctx.fillText('PRESS ENTER OR CLICK TO PLAY AGAIN', cx, boxY + stats.length * 46 + 84);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(world, screen, best, now, muted) {
      const { state } = world;
      ctx.fillStyle = PALETTE.backdrop;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      drawHud(ctx, state, muted);
      drawMaze(ctx, world, now);
      drawPanel(ctx, world);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawBanner(ctx, state);
      if (screen === SCREEN_TITLE) drawTitle(ctx, best);
      else if (screen === SCREEN_PAUSED) {
        overlay(ctx);
        ctx.textAlign = 'center';
        ctx.fillStyle = PALETTE.text;
        ctx.font = `800 56px ${FONT}`;
        ctx.fillText('PAUSED', FIELD.width / 2, 350);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `600 22px ${FONT}`;
        ctx.fillText('Press P or Esc to keep exploring', FIELD.width / 2, 396);
      } else if (screen === SCREEN_OVER) drawEnd(ctx, state, best);
    },
  };
}
