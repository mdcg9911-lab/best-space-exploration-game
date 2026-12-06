// Starfall Frontier — boot, game loop and screens.
// Reads ?shot=<name>&seed=<n> for screenshot scenes; otherwise it is the
// game a player opens: title, play, map, charter complete, game over.
import { KEYS, VIEW } from './config.js';
import { createWorld, finalScore, nearestSite, stepWorld } from './world.js';
import { createInput, endFrame, justPressed, thrustFromKeys } from './input.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

let world = createWorld(seed);
let screen = SCREEN_TITLE;
let showMap = false;
let paused = false;
let thrusting = false;

// The canvas is fixed at 1280x720 logical pixels and scales to the window.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// A click's screen position becomes a sector position through the camera.
const cameraOf = () => {
  const ship = world.ship;
  return {
    x: Math.max(0, Math.min(4200 - VIEW.width, ship.x - VIEW.width / 2)),
    y: Math.max(0, Math.min(3600 - VIEW.height, ship.y - VIEW.height / 2)),
  };
};
const input = createInput(canvas, (sx, sy) => {
  const scale = canvas.width / canvas.getBoundingClientRect().width;
  const camera = cameraOf();
  return { x: camera.x + sx * scale, y: camera.y + sy * scale };
});

function startGame() {
  world = createWorld(seed);
  screen = SCREEN_PLAY;
  showMap = false;
  paused = false;
}

function announce(text) {
  status.textContent = text;
}

if (shotName) {
  // Screenshot mode: stage the scene, draw one frame, stop. No input, no loop.
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  if (screen === SCREEN_COMPLETE) world._score = finalScore(world);
  world._nearest = nearestSite(world);
  render(ctx, world, screen, { thrusting: false, showMap: false, paused: false });
  document.title = `Starfall Frontier — ${shotName}`;
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (justPressed(input, KEYS.start) && (screen === SCREEN_TITLE || screen === SCREEN_COMPLETE || screen === SCREEN_OVER)) {
      startGame();
    }
    if (justPressed(input, KEYS.restart) && screen !== SCREEN_TITLE) {
      startGame();
    }
    if (justPressed(input, KEYS.pause) && screen === SCREEN_PLAY) {
      paused = !paused;
    }
    if (justPressed(input, KEYS.map) && screen === SCREEN_PLAY) {
      showMap = !showMap;
    }

    if (screen === SCREEN_PLAY && !paused && !showMap) {
      const keys = thrustFromKeys(input);
      let thrustX = keys.x;
      let thrustY = keys.y;
      // Mouse click sets an autopilot destination; keys override it.
      if (input.click) {
        world.destination = input.click;
        announce(`Autopilot set. Flying to ${Math.round(input.click.x)}, ${Math.round(input.click.y)}.`);
      }
      if (world.destination && thrustX === 0 && thrustY === 0) {
        const dx = world.destination.x - world.ship.x;
        const dy = world.destination.y - world.ship.y;
        const dist = Math.hypot(dx, dy);
        const speed = Math.hypot(world.ship.vx, world.ship.vy);
        if (dist < 40) {
          world.destination = null;
        } else if (dist < (speed * speed) / 500 + 60 && speed > 40) {
          thrustX = 0;
          thrustY = 0;
        } else {
          thrustX = dx / dist;
          thrustY = dy / dist;
        }
      }
      const scanning = input.held.has(KEYS.scan[0]);
      const braking = input.held.has(KEYS.brake[0]);
      thrusting = thrustX !== 0 || thrustY !== 0;
      stepWorld(world, dt, { thrustX, thrustY, scan: scanning, brake: braking });
      if (world.complete) {
        world._score = finalScore(world);
        screen = SCREEN_COMPLETE;
        announce(`Survey Charter complete! Final score ${world._score}.`);
      } else if (world.stranded || world.wrecked) {
        screen = SCREEN_OVER;
        announce(world.stranded ? 'Out of fuel. The charter ends here.' : 'Hull failure. The ship is lost.');
      }
    } else {
      thrusting = false;
    }

    world._nearest = nearestSite(world);
    render(ctx, world, screen, { thrusting, showMap, paused });
    endFrame(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
