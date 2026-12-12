// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and the end screen.
//
// ?seed=N fixes the labyrinth (a fixed default seed otherwise). ?shot=cover|play|discovery|end
// (with &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. window.__game exposes the live world for playtesting.
import { BEST_KEY, DEFAULT_SEED, FIELD, STEP } from './config.js';
import {
  ACTION_CONFIRM,
  ACTION_MUTE,
  ACTION_PAUSE,
  ACTION_RESTART,
  createInput,
} from './input.js';
import {
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  createRenderer,
  mazeGeometry,
} from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';
import { createWorld } from './world.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : DEFAULT_SEED;

const canvas = document.getElementById('game');
canvas.width = FIELD.width;
canvas.height = FIELD.height;
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const sound = createSound();

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

if (shot) {
  const scene = stageShot(shot, world);
  let painted = 0;
  const paint = () => {
    renderer.draw(world, scene.screen, scene.best, 12.5, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  const input = createInput(canvas, FIELD);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    world.takeEvents();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Find the Ember Key, then reach the Exit Gate.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(
      world.state.finished === 'won'
        ? `Maze complete. Score ${world.state.score}.`
        : `Game over. Score ${world.state.score}.`,
    );
  }

  input.onPointer((x, y) => {
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const geo = mazeGeometry(world.state.maze);
    const cx = Math.floor((x - geo.ox) / geo.cell);
    const cy = Math.floor((y - geo.oy) / geo.cell);
    world.setPathTo(cx, cy);
  });

  function frame(nowMs) {
    requestAnimationFrame(frame);
    const now = nowMs / 1000;
    let frameTime = Math.min(MAX_FRAME, (nowMs - last) / 1000);
    last = nowMs;

    const actions = input.takeActions();
    if (actions & ACTION_MUTE) sound.toggleMute();
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }

    if (screen === SCREEN_PLAY) {
      accumulator += frameTime;
      const direction = input.direction();
      while (accumulator >= STEP) {
        world.step(STEP, direction);
        accumulator -= STEP;
        if (world.state.finished) break;
      }
      for (const event of world.takeEvents()) {
        sound.play(event);
        if (event === 'key') announce('Ember Key found. The Exit Gate is unlocked.');
        else if (event === 'locked') announce('The gate is locked. Find the Ember Key.');
        else if (event === 'level') announce(`Level ${world.state.level}. Find the next Ember Key.`);
      }
      if (world.state.finished) endGame();
    }
    renderer.draw(world, screen, best, now, sound.muted);
  }
  requestAnimationFrame(frame);

  // Playtest/debug hook: the live world plus screen control, nothing a player cannot do.
  window.__game = {
    world,
    start: startGame,
    screen: () => screen,
    geometry: () => mazeGeometry(world.state.maze),
  };
}
