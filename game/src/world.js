// Starfall Frontier — the world: one sector, one ship, and the rules that move them.
// Pure simulation, no drawing: step() advances physics, scanning, mining, fuel,
// hull and the Survey Charter, and writes what happened into the discovery log.
import { ASTEROID_COUNT, ASTEROID_FIELD, ANOMALIES, CHARTER, PLANETS, SCAN, SECTOR, SHIP } from './config.js';
import { makeRandom } from './random.js';

export const EVENT_SCAN_DONE = 1;
export const EVENT_MINE_DONE = 2;
export const EVENT_COMPLETE = 4;
export const EVENT_STRANDED = 8;
export const EVENT_WRECKED = 16;

/** A fresh, untouched sector for `seed`. Everything the game shows comes from here. */
export function createWorld(seed) {
  const random = makeRandom(seed);
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: random() * SECTOR.width,
      y: random() * SECTOR.height,
      size: 0.6 + random() * 1.7,
      twinkle: random() * Math.PI * 2,
    });
  }
  const nebulae = [];
  const nebulaColors = ['#2a1a5e', '#0e3a4a', '#4a1a3a', '#123a2a'];
  for (let i = 0; i < 9; i += 1) {
    nebulae.push({
      x: random() * SECTOR.width,
      y: random() * SECTOR.height,
      radius: 320 + random() * 420,
      color: nebulaColors[i % nebulaColors.length],
    });
  }
  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i += 1) {
    asteroids.push({
      x: ASTEROID_FIELD.x + (random() - 0.5) * ASTEROID_FIELD.spreadX,
      y: ASTEROID_FIELD.y + (random() - 0.5) * ASTEROID_FIELD.spreadY,
      radius: 16 + random() * 16,
      ore: SCAN.orePerRock,
      angle: random() * Math.PI * 2,
      spin: (random() - 0.5) * 0.4,
    });
  }
  return {
    seed,
    time: 0,
    stars,
    nebulae,
    planets: PLANETS.map((p) => ({ ...p, scanned: false })),
    anomalies: ANOMALIES.map((a) => ({ ...a, scanned: false })),
    asteroids,
    ship: {
      x: PLANETS[0].x + 130,
      y: PLANETS[0].y + 60,
      vx: 0,
      vy: 0,
      angle: -0.6,
      fuel: SHIP.fuelMax,
      hull: SHIP.hullMax,
    },
    resources: { ore: 0, data: 0, credits: 0 },
    scannedPlanets: 0,
    scannedAnomalies: 0,
    mined: 0,
    log: [],
    action: null, // { kind: 'scan'|'mine', target, progress } while E is held
    destination: null, // { x, y } set by a mouse click; autopilot steers there
    complete: false,
    stranded: false,
    wrecked: false,
    elapsed: 0,
  };
}

function addLog(world, text) {
  world.log.unshift({ text, time: world.time });
  if (world.log.length > 40) world.log.length = 40;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Nearest unscanned planet or anomaly within scan range, else nearest mineable rock. */
export function nearestSite(world) {
  const ship = world.ship;
  let best = null;
  let bestDistance = Infinity;
  const consider = (target, kind, siteKind, radius) => {
    const d = distance(ship.x, ship.y, target.x, target.y) - radius;
    if (d < bestDistance) {
      bestDistance = d;
      best = { target, kind, siteKind, distance: d };
    }
  };
  for (const planet of world.planets) {
    if (!planet.scanned && planet.kind !== 'station') consider(planet, 'scan', 'planet', planet.radius);
  }
  for (const anomaly of world.anomalies) {
    if (!anomaly.scanned) consider(anomaly, 'scan', 'anomaly', 26);
  }
  for (const rock of world.asteroids) {
    if (rock.ore > 0) consider(rock, 'mine', 'rock', rock.radius);
  }
  return best;
}

/** Nearest site of any kind, scanned or not, for the autopilot to fly toward. */
export function nearestUnfinished(world) {
  const ship = world.ship;
  let best = null;
  let bestDistance = Infinity;
  const consider = (x, y) => {
    const d = distance(ship.x, ship.y, x, y);
    if (d < bestDistance) {
      bestDistance = d;
      best = { x, y };
    }
  };
  for (const planet of world.planets) {
    if (!planet.scanned && planet.kind !== 'station') consider(planet.x, planet.y);
  }
  for (const anomaly of world.anomalies) {
    if (!anomaly.scanned) consider(anomaly.x, anomaly.y);
  }
  for (const rock of world.asteroids) {
    if (rock.ore > 0) consider(rock.x, rock.y);
  }
  return best;
}

function finishScan(world, target, kind) {
  if (kind === 'planet') {
    target.scanned = true;
    world.scannedPlanets += 1;
    world.resources.data += SCAN.dataPerPlanet;
    world.resources.credits += SCAN.creditsPerScan;
    addLog(world, `Scanned ${target.name} — ${target.blurb} (+${SCAN.dataPerPlanet} Data, +${SCAN.creditsPerScan} Cr)`);
  } else {
    target.scanned = true;
    world.scannedAnomalies += 1;
    world.resources.data += SCAN.dataPerAnomaly;
    world.resources.credits += SCAN.creditsPerScan;
    addLog(world, `Scanned ${target.name} — ${target.blurb} (+${SCAN.dataPerAnomaly} Data, +${SCAN.creditsPerScan} Cr)`);
  }
  return EVENT_SCAN_DONE;
}

function finishMine(world, rock) {
  const taken = rock.ore;
  rock.ore = 0;
  world.resources.ore += taken;
  world.mined += taken;
  addLog(world, `Mined ${taken} Ore from an asteroid (+${taken} Ore)`);
  return EVENT_MINE_DONE;
}

/**
 * Advance the world by `dt` seconds. `input` is { thrustX, thrustY, scan, brake }.
 * Returns a bitmask of EVENT_* for what finished this step.
 */
export function stepWorld(world, dt, input) {
  if (world.complete || world.stranded || world.wrecked) return 0;
  world.time += dt;
  world.elapsed += dt;
  const ship = world.ship;
  let events = 0;

  // --- thrust and movement -------------------------------------------------
  const thrusting = (input.thrustX !== 0 || input.thrustY !== 0) && ship.fuel > 0;
  if (thrusting) {
    const length = Math.hypot(input.thrustX, input.thrustY);
    ship.vx += (input.thrustX / length) * SHIP.thrust * dt;
    ship.vy += (input.thrustY / length) * SHIP.thrust * dt;
    ship.angle = Math.atan2(input.thrustY, input.thrustX);
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerSecond * dt);
  }
  if (input.brake) {
    const damp = Math.max(0, 1 - SHIP.brake * dt);
    ship.vx *= damp;
    ship.vy *= damp;
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(40, Math.min(SECTOR.width - 40, ship.x));
  ship.y = Math.max(40, Math.min(SECTOR.height - 40, ship.y));

  // --- home station refuels -------------------------------------------------
  const home = world.planets[0];
  if (distance(ship.x, ship.y, home.x, home.y) < home.radius + 90) {
    if (ship.fuel < SHIP.fuelMax) {
      // Only worth a log line when the tank was properly low, not for a
      // top-up after a short hop past the Gate.
      if (ship.fuel < SHIP.fuelMax * 0.9) world._refuelNeeded = true;
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 40 * dt);
      if (ship.fuel >= SHIP.fuelMax - 0.01 && world._refuelNeeded) {
        world._refuelNeeded = false;
        addLog(world, `Docked at Helios Gate — tanks refuelled (Fuel ${SHIP.fuelMax}).`);
      }
    }
    // Sell ore at the Gate for credits.
    if (world.resources.ore > 0) {
      const earned = world.resources.ore * 2;
      world.resources.credits += earned;
      addLog(world, `Sold ${world.resources.ore} Ore at Helios Gate (+${earned} Cr).`);
      world.resources.ore = 0;
    }
  } else {
    world._refuelNeeded = false;
  }

  // --- asteroid collisions --------------------------------------------------
  for (const rock of world.asteroids) {
    rock.angle += rock.spin * dt;
    if (rock.ore <= 0) continue;
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + SHIP.radius) {
      const push = (rock.radius + SHIP.radius - d) || 1;
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      ship.x += nx * push;
      ship.y += ny * push;
      if (speed > 90) {
        ship.hull = Math.max(0, ship.hull - 12);
        ship.vx = nx * 120;
        ship.vy = ny * 120;
        addLog(world, `Hull hit on an asteroid! Hull ${Math.round(ship.hull)}. Slow down near rocks.`);
      }
    }
  }
  // Planet collisions: bounce off softly, no damage, just a nudge.
  for (const planet of world.planets) {
    const d = distance(ship.x, ship.y, planet.x, planet.y);
    if (d < planet.radius + SHIP.radius) {
      const nx = (ship.x - planet.x) / (d || 1);
      const ny = (ship.y - planet.y) / (d || 1);
      ship.x = planet.x + nx * (planet.radius + SHIP.radius + 1);
      ship.y = planet.y + ny * (planet.radius + SHIP.radius + 1);
      ship.vx = nx * 60;
      ship.vy = ny * 60;
    }
  }

  // --- scan / mine while E is held ------------------------------------------
  const site = nearestSite(world);
  if (input.scan && site && site.distance < SCAN.range) {
    if (!world.action || world.action.target !== site.target || world.action.kind !== site.kind) {
      world.action = { kind: site.kind, siteKind: site.siteKind, target: site.target, progress: 0 };
    }
    const need = site.kind === 'scan' ? SCAN.seconds : SCAN.mineSeconds;
    world.action.progress += dt / need;
    if (world.action.progress >= 1) {
      const target = world.action.target;
      const siteKind = world.action.siteKind;
      world.action = null;
      if (site.kind === 'scan') {
        events |= finishScan(world, target, siteKind);
      } else {
        events |= finishMine(world, target);
      }
    }
  } else {
    world.action = null;
  }

  // --- charter, stranded, wrecked -------------------------------------------
  if (
    world.scannedPlanets >= CHARTER.planetsToScan &&
    world.mined >= CHARTER.oreToCollect &&
    world.resources.data >= CHARTER.dataToCollect
  ) {
    world.complete = true;
    events |= EVENT_COMPLETE;
    addLog(world, `Survey Charter complete! ${world.scannedPlanets} worlds scanned, ${world.mined} ore mined, ${world.resources.data} data.`);
  }
  if (ship.fuel <= 0 && speed < 5) {
    const nearHome = distance(ship.x, ship.y, home.x, home.y) < home.radius + 90;
    if (!nearHome) {
      world.stranded = true;
      events |= EVENT_STRANDED;
      addLog(world, 'Out of fuel, adrift in the dark. The charter ends here.');
    }
  }
  if (ship.hull <= 0) {
    world.wrecked = true;
    events |= EVENT_WRECKED;
    addLog(world, 'Hull failure. The Kestrel breaks apart among the stars.');
  }
  return events;
}

/** Final score once the charter is done: credits, data and ore, with a time bonus. */
export function finalScore(world) {
  const timeBonus = Math.max(0, 3600 - Math.round(world.elapsed)) ;
  return world.resources.credits + world.resources.data * 2 + world.mined * 3 + Math.round(timeBonus / 10);
}
