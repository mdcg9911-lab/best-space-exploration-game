// Starfall Frontier — tuning constants and the sector's named worlds.
// One clear job: every number and name the rest of the game shares lives here,
// so balancing the game means editing this file, not hunting through logic.
export const VIEW = { width: 1280, height: 720 };
export const SECTOR = { width: 4200, height: 3600 };

export const SHIP = {
  radius: 14,
  thrust: 420, // acceleration, units per second squared
  maxSpeed: 320,
  brake: 3.2, // damping per second while braking
  drag: 0.12, // gentle space drag so the ship settles
  fuelPerSecond: 1.2, // fuel burned while thrusting
  fuelMax: 160,
  hullMax: 100,
};

export const SCAN = {
  range: 170, // how close the ship must be to scan or mine
  seconds: 2.2, // how long a scan takes while E is held
  mineSeconds: 1.6,
  dataPerPlanet: 25,
  dataPerAnomaly: 40,
  creditsPerScan: 30,
  orePerRock: 18,
};

export const CHARTER = {
  planetsToScan: 8,
  oreToCollect: 120,
  dataToCollect: 150,
  label: 'Survey Charter',
};

// Every site worth reaching, with its own look and its own story in the log.
// x/y are sector coordinates; the home station is where fuel is free.
export const PLANETS = [
  { id: 'helios', name: 'Helios Gate', kind: 'station', x: 600, y: 1800, radius: 46, color: '#e8c96a', ring: false, blurb: 'Home station. Refuel here — fuel is free at the Gate.' },
  { id: 'verdant', name: 'Verdant Prime', kind: 'planet', x: 1250, y: 700, radius: 62, color: '#3fae6a', ring: false, blurb: 'Ocean world, teal seas under green cloud bands.' },
  { id: 'rust', name: 'Rust Hollow', kind: 'planet', x: 2100, y: 520, radius: 54, color: '#c96a3f', ring: false, blurb: 'Desert world, rust-red dunes and old riverbeds.' },
  { id: 'glaciem', name: 'Glaciem', kind: 'planet', x: 3050, y: 900, radius: 58, color: '#bfe3f2', ring: false, blurb: 'Ice world, frozen oceans cracked in blue light.' },
  { id: 'aurora', name: 'Aurora Veil', kind: 'planet', x: 3750, y: 750, radius: 52, color: '#9a6ee8', ring: false, blurb: 'Aurora world, violet skies that never go dark.' },
  { id: 'zephyr', name: 'Zephyr Reach', kind: 'planet', x: 3550, y: 1950, radius: 96, color: '#d9a05b', ring: true, blurb: 'Ringed gas giant, storms wider than moons.' },
  { id: 'ember', name: 'Ember Forge', kind: 'planet', x: 2900, y: 2950, radius: 50, color: '#e04a2f', ring: false, blurb: 'Volcanic world, lava rivers glowing through ash.' },
  { id: 'thornwood', name: 'Thornwood', kind: 'planet', x: 1750, y: 3050, radius: 66, color: '#5da83f', ring: false, blurb: 'Jungle world, one green continent under storm cloud.' },
  { id: 'pale', name: 'The Pale', kind: 'moon', x: 900, y: 2900, radius: 38, color: '#c9c9c9', ring: false, blurb: 'Barren moon, grey dust and a sky full of stars.' },
];

export const ANOMALIES = [
  { id: 'signal', name: 'Ghost Signal', x: 2650, y: 1650, blurb: 'A repeating signal from empty space. No source found.' },
  { id: 'wreck', name: 'Derelict Ark', x: 1500, y: 1500, blurb: 'A generation ship, dark for a century. Its logs are intact.' },
  { id: 'storm', name: 'Ion Storm', x: 3400, y: 2600, blurb: 'Charged clouds that sing on every band.' },
];

export const ASTEROID_COUNT = 14;
export const ASTEROID_FIELD = { x: 2200, y: 2100, spreadX: 900, spreadY: 700 };

export const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  scan: ['KeyE'],
  brake: ['Space'],
  map: ['KeyM'],
  pause: ['KeyP'],
  restart: ['KeyR'],
  start: ['Enter'],
};
