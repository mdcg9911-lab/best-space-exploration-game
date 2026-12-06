# Starfall Frontier

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mdcg9911-lab/best-space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mdcg9911-lab/best-space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)


A complete, original 2D space exploration game that plays offline in a desktop
browser from its own files — no network, no libraries, just canvas and vanilla
JavaScript.

You are the survey pilot of the **SS Kestrel**. Fly a procedurally generated
star sector, chart its worlds, mine its asteroids, and finish the
**Survey Charter** before your fuel runs out.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open
http://localhost:8080), then press **Enter** to launch.

| Control | What it does |
| --- | --- |
| W / A / S / D or arrow keys | Thrust |
| Mouse click | Set an autopilot destination |
| E (hold) | Scan a planet / anomaly, or mine an asteroid, when in range |
| Space | Brake |
| M | Sector map overlay |
| P | Pause |
| R | Restart |

## The game

- **8 worlds to chart** — from the ocean world Verdant Prime to the ringed gas
  giant Zephyr Reach — plus 3 anomalies (a ghost signal, a derelict ark, an
  ion storm) and a 14-rock asteroid belt.
- **Resources** — Fuel (free refills at Helios Gate, your home station),
  Hull, Ore (mined, sold at the Gate for credits), Data (from scans) and
  Credits. All four figures sit in the HUD's top bar.
- **Discovery log** — every scan, mine, sale, refuel and hull hit is written
  into the log panel at the bottom-left, with the running totals.
- **The Survey Charter** — scan all 8 worlds, mine 120 ore and gather 150
  data. Finish it for a final score; run dry far from home, or smash your
  hull to zero, and the charter ends.
- **Hazards** — asteroids damage the hull at speed, and fuel burns while you
  thrust, so every leg of the journey is a small route-planning puzzle.

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.
- `game/` — the playable game: `index.html` plus `src/` modules
  (`config.js` tuning and world names, `random.js` seeded RNG, `world.js`
  simulation rules, `input.js` keyboard/mouse, `render.js` all drawing,
  `shots.js` screenshot scenes, `main.js` boot and loop).
- `screenshots/` — 4 real renders of the game's own code, taken in a
  headless browser: title, exploration, scanning, and charter complete.
- `shots.json` — the `?shot=` scenes each screenshot was taken from.
- `serve.ts` — a tiny static server for local play-testing.

## Screenshots

1. `1-title.jpg` — title screen over the sector.
2. `2-explore.jpg` — mid-flight near a planet, HUD resources and log visible.
3. `3-scan.jpg` — scanning a world with the log filling up.
4. `4-complete.jpg` — the Survey Charter complete, with final score.

## License

MIT — see `LICENSE`.
