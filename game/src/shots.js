// The screenshot scenes behind ?shot=title|explore|scan|complete.
// Each one plays the real rules forward from a fresh world, steered by a
// simple autopilot (fly to the nearest unfinished site, hold E in range,
// refuel at the Gate when low), so every frame is what a real game looks
// like and the same seed always gives the same frame.
import { SCAN, SHIP } from './config.js';
import { nearestSite, nearestUnfinished, stepWorld } from './world.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;
const EXPLORE_LIMIT_SECONDS = 150;
const EXPLORE_MIN_SECONDS = 20;
const SCAN_LIMIT_SECONDS = 400;
const COMPLETE_LIMIT_SECONDS = 2400;

/** Steer toward `target` with a simple arrive-and-slow autopilot.
 * Two guards keep it from stalling against a world:
 * - too close to a planet that is not the target: back straight away first;
 * - the straight line clips a planet: aim at a waypoint around it, and
 *   remember which side was chosen (world._avoid) so the choice cannot
 *   flip every step while the ship sits almost on the line. */
function steer(world, target) {
  const ship = world.ship;
  for (const planet of world.planets) {
    if (Math.hypot(planet.x - target.x, planet.y - target.y) < planet.radius + 10) continue;
    const d = Math.hypot(ship.x - planet.x, ship.y - planet.y);
    if (d < planet.radius + 50) {
      world._avoid = null;
      return { thrustX: (ship.x - planet.x) / (d || 1), thrustY: (ship.y - planet.y) / (d || 1), scan: false, brake: false };
    }
  }
  let tx = target.x;
  let ty = target.y;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const length = Math.hypot(dx, dy) || 1;
  let blocked = null;
  for (const planet of world.planets) {
    if (Math.hypot(planet.x - target.x, planet.y - target.y) < planet.radius + 10) continue;
    const t = Math.max(0, Math.min(1, ((planet.x - ship.x) * dx + (planet.y - ship.y) * dy) / (length * length)));
    const cx = ship.x + dx * t;
    const cy = ship.y + dy * t;
    if (Math.hypot(planet.x - cx, planet.y - cy) < planet.radius + 100) {
      blocked = planet;
      break;
    }
  }
  if (blocked) {
    const px = -dy / length;
    const py = dx / length;
    let side;
    if (world._avoid && world._avoid.id === blocked.id) {
      side = world._avoid.side;
    } else {
      side = Math.sign((blocked.x - ship.x) * px + (blocked.y - ship.y) * py) || 1;
      world._avoid = { id: blocked.id, side };
    }
    tx = blocked.x + px * side * (blocked.radius + 160);
    ty = blocked.y + py * side * (blocked.radius + 160);
  } else {
    world._avoid = null;
  }
  const ax = tx - ship.x;
  const ay = ty - ship.y;
  const dist = Math.hypot(ax, ay);
  if (dist < 30) return { thrustX: 0, thrustY: 0, scan: false, brake: true };
  const speed = Math.hypot(ship.vx, ship.vy);
  const stopDistance = (speed * speed) / (2 * SHIP.thrust * 0.55);
  if (dist < stopDistance + 40 && speed > 40) return { thrustX: 0, thrustY: 0, scan: false, brake: true };
  return { thrustX: ax / dist, thrustY: ay / dist, scan: false, brake: false };
}

/** One autopilot step: go to the nearest unfinished site, work it, refuel when low.
 * The refuel call is a round-trip estimate: if the tank cannot cover the leg
 * out to the next site and the leg back to the Gate, fly home first. The
 * docking point sits well inside the Gate's refuel radius. */
function autopilotStep(world) {
  const ship = world.ship;
  const home = world.planets[0];
  const dock = { x: home.x + 60, y: home.y };
  const homeDistance = Math.hypot(ship.x - home.x, ship.y - home.y);
  const target = nearestUnfinished(world);
  if (target) {
    const legOut = Math.hypot(target.x - ship.x, target.y - ship.y);
    const legBack = Math.hypot(target.x - home.x, target.y - home.y);
    const needed = ((legOut + legBack) / SHIP.maxSpeed) * SHIP.fuelPerSecond * 1.6 + 10;
    if (ship.fuel < needed && homeDistance > home.radius + 90) {
      return steer(world, dock);
    }
  } else if (ship.fuel < 40 && homeDistance > home.radius + 90) {
    return steer(world, dock);
  }
  const site = nearestSite(world);
  if (site && site.distance < SCAN.range) {
    // Park close and hold E; brake so the scan is not interrupted by drifting.
    return { thrustX: 0, thrustY: 0, scan: true, brake: true };
  }
  if (target) return steer(world, target);
  return { thrustX: 0, thrustY: 0, scan: false, brake: true };
}

/** Run the autopilot for `seconds`, or until the world ends. */
function runFor(world, seconds) {
  for (let t = 0; t < seconds; t += STEP) {
    stepWorld(world, STEP, autopilotStep(world));
    if (world.complete || world.stranded || world.wrecked) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * The title scene is a fresh world — nothing scanned yet, log empty.
 * The scan scene stops mid-scan, so the progress ring and SCANNING label show.
 * Unknown names are the title scene.
 */
export function stageShot(name, world) {
  if (name === 'explore') {
    // Stop once the ship is closing on a world (one in frame, log already
    // filling up), so the shot shows a planet, not empty space.
    for (let t = 0; t < EXPLORE_LIMIT_SECONDS; t += STEP) {
      stepWorld(world, STEP, autopilotStep(world));
      if (world.complete || world.stranded || world.wrecked) break;
      if (t < EXPLORE_MIN_SECONDS) continue;
      // A world well inside the frame, and at least one scan already in the log.
      const nearPlanet = world.planets.some(
        (planet) => Math.hypot(planet.x - world.ship.x, planet.y - world.ship.y) < 380,
      );
      if (nearPlanet && world.scannedPlanets >= 1) break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'scan') {
    for (let t = 0; t < SCAN_LIMIT_SECONDS; t += STEP) {
      stepWorld(world, STEP, autopilotStep(world));
      if (world.action && world.action.kind === 'scan' && world.action.progress > 0.25) break;
      if (world.complete || world.stranded || world.wrecked) break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'complete') {
    runFor(world, COMPLETE_LIMIT_SECONDS);
    if (world.complete) return { screen: SCREEN_COMPLETE };
    return { screen: world.stranded || world.wrecked ? SCREEN_OVER : SCREEN_PLAY };
  }
  // Title: a fresh world, ship parked off Zephyr Reach so the ringed giant
  // sits to the right of the title text instead of behind it.
  const zephyr = world.planets.find((planet) => planet.id === 'zephyr');
  if (zephyr) {
    world.ship.x = zephyr.x - 480;
    world.ship.y = zephyr.y;
    world.ship.vx = 0;
    world.ship.vy = 0;
    world.ship.angle = 0;
  }
  return { screen: SCREEN_TITLE };
}
