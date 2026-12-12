// The screenshot scenes behind ?shot=cover|play|discovery|end. Each one plays the real rules
// forward from a fresh world: an autopilot keeper uses the game's own click-to-move pathfinding
// to hunt coins, fetch the ember key and escape through the gate, so every frame is a moment a
// real run passes through and the same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const IDLE = { x: 0, y: 0 };

/** Walk to a cell via the real pathfinding; stop early after maxSeconds if given. */
function walkTo(world, target, maxSeconds = Infinity) {
  world.setPathTo(target.x, target.y);
  const limit = Math.min(maxSeconds, 240) / STEP;
  for (let i = 0; i < limit; i += 1) {
    world.step(STEP, IDLE);
    if (world.state.finished || world.state.path.length === 0) break;
  }
}

/** Nearest uncollected coin to the keeper, or null. */
function nearestCoin(world) {
  const { player, coins } = world.state;
  let best = null;
  let bestDist = Infinity;
  for (const coin of coins) {
    if (coin.taken) continue;
    const d = Math.abs(coin.x - player.cellX) + Math.abs(coin.y - player.cellY);
    if (d < bestDist) {
      bestDist = d;
      best = coin;
    }
  }
  return best;
}

/** Detour to a couple of coins, like a player who cannot resist the gold. */
function grabCoins(world, count) {
  for (let i = 0; i < count; i += 1) {
    const coin = nearestCoin(world);
    if (!coin) return;
    walkTo(world, coin);
  }
}

/** Play one full level: coins, key, gate. */
function playLevel(world) {
  grabCoins(world, 2);
  walkTo(world, world.state.key);
  walkTo(world, world.state.exit);
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score.
 * cover: mid-expedition on level 1, key still to find, map half-filled.
 * play: exploring the bigger second labyrinth, footprint trail behind the keeper.
 * discovery: the instant after the ember key is found and the gate unlocks.
 * end: all three labyrinths escaped, the MAZE COMPLETE screen.
 */
export function stageShot(name, world) {
  world.reset();
  world.takeEvents();
  if (name === 'cover') {
    grabCoins(world, 2);
    walkTo(world, world.state.key, 3);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'play') {
    // Escape level 1, then explore the bigger second labyrinth.
    playLevel(world);
    grabCoins(world, 1);
    walkTo(world, world.state.key, 5);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'discovery') {
    grabCoins(world, 2);
    walkTo(world, world.state.key);
    // A few steps toward the gate while the KEY FOUND banner still burns.
    walkTo(world, world.state.exit, 3.4);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: escape all three levels for real.
  for (let level = 0; level < 3 && !world.state.finished; level += 1) playLevel(world);
  return { screen: SCREEN_OVER, best: world.state.score };
}
