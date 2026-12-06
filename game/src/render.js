// Starfall Frontier — everything the player sees, drawn on one canvas.
// The camera follows the ship; the HUD, the discovery log and the minimap
// are drawn in screen space on top. No images: every planet, ring and star
// is painted here, so the screenshots are renders of this code alone.
import { CHARTER, SCAN, SECTOR, SHIP, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_COMPLETE = 'complete';
export const SCREEN_OVER = 'over';

function clampCamera(world, width, height) {
  const ship = world.ship;
  const x = Math.max(0, Math.min(SECTOR.width - width, ship.x - width / 2));
  const y = Math.max(0, Math.min(SECTOR.height - height, ship.y - height / 2));
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, world, camera, width, height) {
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, width, height);
  for (const nebula of world.nebulae) {
    const sx = nebula.x - camera.x;
    const sy = nebula.y - camera.y;
    if (sx < -nebula.radius || sx > width + nebula.radius || sy < -nebula.radius || sy > height + nebula.radius) continue;
    const gradient = ctx.createRadialGradient(sx, sy, 0, sx, sy, nebula.radius);
    gradient.addColorStop(0, nebula.color + '55');
    gradient.addColorStop(1, nebula.color + '00');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(sx, sy, nebula.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const star of world.stars) {
    const sx = star.x - camera.x;
    const sy = star.y - camera.y;
    if (sx < 0 || sx > width || sy < 0 || sy > height) continue;
    const alpha = 0.45 + 0.35 * Math.sin(world.time * 1.5 + star.twinkle);
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.fillRect(sx, sy, star.size, star.size);
  }
}

function drawPlanet(ctx, planet, camera) {
  const x = planet.x - camera.x;
  const y = planet.y - camera.y;
  // Soft glow.
  const glow = ctx.createRadialGradient(x, y, planet.radius * 0.6, x, y, planet.radius * 1.7);
  glow.addColorStop(0, planet.color + '30');
  glow.addColorStop(1, planet.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, planet.radius * 1.7, 0, Math.PI * 2);
  ctx.fill();
  // Body: lit from the top-left.
  const body = ctx.createRadialGradient(x - planet.radius * 0.35, y - planet.radius * 0.35, planet.radius * 0.1, x, y, planet.radius);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.25, planet.color);
  body.addColorStop(1, '#0a0a14');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 5;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.ellipse(x, y + i * planet.radius * 0.36, planet.radius * 1.05, planet.radius * 0.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  if (planet.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(230,200,130,0.75)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.radius * 1.7, planet.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(230,200,130,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.radius * 1.95, planet.radius * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if (planet.kind === 'station') {
    // Helios Gate: a ring station, not a ball.
    ctx.strokeStyle = '#e8c96a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e8c96a';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * planet.radius * 0.72, y + Math.sin(a) * planet.radius * 0.72, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  // Label + scanned mark.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(planet.name, x, y - planet.radius - 14);
  if (planet.scanned) {
    ctx.fillStyle = '#7be495';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('✓ SCANNED', x, y - planet.radius + 18);
  } else if (planet.kind !== 'station') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('unscanned — press E in range', x, y - planet.radius + 18);
  } else {
    ctx.fillStyle = '#ffd970';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('HOME — refuel + sell ore', x, y - planet.radius + 18);
  }
}

function drawAnomaly(ctx, anomaly, camera, time) {
  const x = anomaly.x - camera.x;
  const y = anomaly.y - camera.y;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3 + anomaly.x);
  const radius = 22 + pulse * 6;
  ctx.strokeStyle = anomaly.scanned ? 'rgba(123,228,149,0.8)' : `rgba(190,140,255,${0.55 + pulse * 0.4})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, radius + 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = anomaly.scanned ? '#7be495' : '#be8cff';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-9, -9, 18, 18);
  ctx.restore();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(anomaly.name, x, y - radius - 16);
  ctx.fillStyle = anomaly.scanned ? '#7be495' : 'rgba(255,255,255,0.55)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(anomaly.scanned ? '✓ SCANNED' : 'anomaly — press E in range', x, y + radius + 20);
}

function drawAsteroid(ctx, rock, camera) {
  const x = rock.x - camera.x;
  const y = rock.y - camera.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rock.angle);
  ctx.fillStyle = rock.ore > 0 ? '#8a7f74' : '#4a4440';
  ctx.strokeStyle = '#b8a894';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const r = rock.radius * (0.78 + 0.22 * Math.sin(i * 2.7 + rock.angle));
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (rock.ore > 0) {
    ctx.fillStyle = '#ffd970';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⛏ ${rock.ore} ORE`, x, y - rock.radius - 8);
  }
}

function drawShip(ctx, world, camera, thrusting) {
  const ship = world.ship;
  const x = ship.x - camera.x;
  const y = ship.y - camera.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (thrusting) {
    const flame = 16 + Math.random() * 10;
    const gradient = ctx.createLinearGradient(-12, 0, -12 - flame, 0);
    gradient.addColorStop(0, '#ffd970');
    gradient.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-12 - flame, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dfe8ff';
  ctx.strokeStyle = '#5a6b8c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7be495';
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Scan / mine progress ring.
  if (world.action) {
    const progress = world.action.progress;
    ctx.strokeStyle = world.action.kind === 'scan' ? '#be8cff' : '#ffd970';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    const label = world.action.kind === 'scan' ? `SCANNING ${world.action.target.name}…` : 'MINING…';
    ctx.fillText(label, x, y - 38);
  }
  // Destination marker.
  if (world.destination) {
    const dx = world.destination.x - camera.x;
    const dy = world.destination.y - camera.y;
    ctx.strokeStyle = 'rgba(123,228,149,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dx, dy, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(dx - 16, dy);
    ctx.lineTo(dx + 16, dy);
    ctx.moveTo(dx, dy - 16);
    ctx.lineTo(dx, dy + 16);
    ctx.stroke();
  }
}

function bar(ctx, x, y, width, height, fraction, color, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, width, height, 4);
  ctx.fill();
  ctx.fillStyle = color;
  const inner = Math.max(0, Math.min(1, fraction)) * (width - 4);
  if (inner > 0) {
    roundRect(ctx, x + 2, y + 2, inner, height - 4, 3);
    ctx.fill();
  }
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${label} ${value}`, x + 6, y + height - 5);
}

function drawHud(ctx, world, width) {
  const ship = world.ship;
  const resources = world.resources;
  ctx.fillStyle = 'rgba(4,8,18,0.78)';
  ctx.fillRect(0, 0, width, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('★ STARFALL FRONTIER', 14, 26);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText('SS Kestrel — survey the sector, finish the Charter', 14, 45);
  bar(ctx, 330, 12, 150, 18, ship.fuel / SHIP.fuelMax, ship.fuel < 25 ? '#ff5a4a' : '#4aa8ff', 'FUEL', `${Math.round(ship.fuel)}`);
  bar(ctx, 330, 34, 150, 18, ship.hull / SHIP.hullMax, ship.hull < 35 ? '#ff5a4a' : '#7be495', 'HULL', `${Math.round(ship.hull)}`);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd970';
  ctx.fillText(`⛏ ORE ${resources.ore}`, 500, 26);
  ctx.fillStyle = '#be8cff';
  ctx.fillText(`◈ DATA ${resources.data}`, 500, 46);
  ctx.fillStyle = '#7be495';
  ctx.fillText(`⬡ CREDITS ${resources.credits} Cr`, 640, 26);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`CHARTER ${world.scannedPlanets}/${CHARTER.planetsToScan} worlds · ${world.mined}/${CHARTER.oreToCollect} ore · ${resources.data}/${CHARTER.dataToCollect} data`, 640, 46);
}

/** Shorten `text` with an ellipsis so it fits `maxWidth` at the current font. */
function fitLine(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let shortened = text;
  while (shortened.length > 4 && ctx.measureText(`${shortened}…`).width > maxWidth) {
    shortened = shortened.slice(0, -1);
  }
  return `${shortened}…`;
}

function drawLog(ctx, world, width, height) {
  const lines = world.log.slice(0, 6);
  const panelWidth = 430;
  const panelHeight = 24 + Math.max(lines.length, 1) * 19;
  const x = 12;
  const y = height - panelHeight - 12;
  ctx.fillStyle = 'rgba(4,8,18,0.78)';
  roundRect(ctx, x, y, panelWidth, panelHeight, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.stroke();
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd970';
  ctx.fillText('— DISCOVERY LOG —', x + 12, y + 17);
  ctx.font = '13px system-ui, sans-serif';
  lines.forEach((entry, i) => {
    ctx.fillStyle = i === 0 ? '#ffffff' : 'rgba(255,255,255,0.6)';
    ctx.fillText(fitLine(ctx, entry.text, panelWidth - 24), x + 12, y + 38 + i * 19);
  });
  if (lines.length === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('Nothing found yet. Fly to a planet and press E to scan.', x + 12, y + 38);
  }
}

function drawMinimap(ctx, world, width, height) {
  const mapWidth = 210;
  const mapHeight = Math.round((mapWidth * SECTOR.height) / SECTOR.width);
  const x = width - mapWidth - 12;
  const y = height - mapHeight - 12;
  ctx.fillStyle = 'rgba(4,8,18,0.78)';
  roundRect(ctx, x - 6, y - 6, mapWidth + 12, mapHeight + 12, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.strokeRect(x, y, mapWidth, mapHeight);
  const scaleX = mapWidth / SECTOR.width;
  const scaleY = mapHeight / SECTOR.height;
  for (const planet of world.planets) {
    ctx.fillStyle = planet.scanned ? '#7be495' : planet.color;
    ctx.beginPath();
    ctx.arc(x + planet.x * scaleX, y + planet.y * scaleY, planet.kind === 'station' ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const anomaly of world.anomalies) {
    ctx.fillStyle = anomaly.scanned ? '#7be495' : '#be8cff';
    ctx.fillRect(x + anomaly.x * scaleX - 3, y + anomaly.y * scaleY - 3, 6, 6);
  }
  for (const rock of world.asteroids) {
    if (rock.ore <= 0) continue;
    ctx.fillStyle = '#8a7f74';
    ctx.fillRect(x + rock.x * scaleX - 1.5, y + rock.y * scaleY - 1.5, 3, 3);
  }
  // Viewport box + ship.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(x, y, mapWidth, mapHeight);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + world.ship.x * scaleX, y + world.ship.y * scaleY, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('SECTOR MAP  (M)', x, y - 10);
}

function drawHint(ctx, world, width) {
  const nearest = world._nearest;
  let text = 'WASD / arrows to fly · click a spot to autopilot · E scan/mine · Space brake · M map';
  if (nearest && nearest.distance < SCAN.range) {
    text = nearest.kind === 'scan'
      ? `Hold E to scan ${nearest.target.name} — ${nearest.target.blurb}`
      : `Hold E to mine this asteroid — ${SCAN.orePerRock} ore`;
  } else if (world.ship.fuel < 25) {
    text = '⚠ LOW FUEL — fly back to Helios Gate (gold station) to refuel!';
  }
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  // Under the HUD, never over the log panel at the bottom.
  ctx.fillText(text, width / 2, 76);
}

function drawOverlay(ctx, world, width, height, screen) {
  ctx.fillStyle = 'rgba(3,5,12,0.72)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  if (screen === SCREEN_TITLE) {
    ctx.fillStyle = '#ffd970';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('★ STARFALL FRONTIER ★', width / 2, 190);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('You are the survey pilot of the SS Kestrel.', width / 2, 245);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Chart 8 worlds, mine 120 ore and gather 150 data to finish the Survey Charter.', width / 2, 280);
    ctx.fillText('Scan planets and anomalies, mine asteroids, sell ore at Helios Gate.', width / 2, 308);
    ctx.fillText('Watch your fuel — run dry far from home and the charter ends.', width / 2, 336);
    ctx.fillStyle = '#7be495';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to launch', width / 2, 400);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('WASD / arrows fly · mouse click sets autopilot · E scan / mine · Space brake · M map', width / 2, 440);
  } else if (screen === SCREEN_COMPLETE) {
    ctx.fillStyle = '#7be495';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText('SURVEY CHARTER COMPLETE!', width / 2, 200);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`${world.scannedPlanets} worlds scanned · ${world.scannedAnomalies} anomalies solved · ${world.mined} ore mined`, width / 2, 255);
    ctx.fillText(`${world.resources.data} data · ${world.resources.credits} credits earned`, width / 2, 290);
    ctx.fillStyle = '#ffd970';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`FINAL SCORE  ${world._score ?? 0}`, width / 2, 350);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`Finished in ${Math.round(world.elapsed / 60)}m ${Math.round(world.elapsed % 60)}s — press R to fly again`, width / 2, 400);
  } else {
    ctx.fillStyle = '#ff5a4a';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText(world.stranded ? 'ADRIFT IN THE DARK' : 'SHIP LOST', width / 2, 210);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(
      world.stranded
        ? 'Out of fuel, far from Helios Gate. The charter ends here.'
        : 'Hull failure among the asteroids. The Kestrel is gone.',
      width / 2, 260,
    );
    ctx.fillText(`${world.scannedPlanets}/${CHARTER.planetsToScan} worlds scanned · ${world.mined} ore · ${world.resources.data} data`, width / 2, 295);
    ctx.fillStyle = '#7be495';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press R to try again', width / 2, 350);
  }
}

function drawMapOverlay(ctx, world, width, height) {
  ctx.fillStyle = 'rgba(3,5,12,0.88)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('SECTOR MAP — the whole frontier', width / 2, 44);
  // Fit the whole sector inside the viewport: the map is as wide as fits
  // under the title and above the footer hint, never taller than the screen.
  const mapWidth = Math.min(width - 120, 900, Math.floor(((height - 140) * SECTOR.width) / SECTOR.height));
  const mapHeight = Math.round((mapWidth * SECTOR.height) / SECTOR.width);
  const x0 = (width - mapWidth) / 2;
  const y0 = 70;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(x0, y0, mapWidth, mapHeight);
  const sx = mapWidth / SECTOR.width;
  const sy = mapHeight / SECTOR.height;
  for (const planet of world.planets) {
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(x0 + planet.x * sx, y0 + planet.y * sy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = planet.scanned ? '#7be495' : '#ffffff';
    ctx.fillText(`${planet.name}${planet.scanned ? ' ✓' : ''}`, x0 + planet.x * sx + 12, y0 + planet.y * sy + 4);
  }
  for (const anomaly of world.anomalies) {
    ctx.fillStyle = anomaly.scanned ? '#7be495' : '#be8cff';
    ctx.fillRect(x0 + anomaly.x * sx - 5, y0 + anomaly.y * sy - 5, 10, 10);
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = anomaly.scanned ? '#7be495' : '#ffffff';
    ctx.fillText(`${anomaly.name}${anomaly.scanned ? ' ✓' : ''}`, x0 + anomaly.x * sx + 10, y0 + anomaly.y * sy + 4);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x0 + world.ship.x * sx, y0 + world.ship.y * sy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('YOU', x0 + world.ship.x * sx + 10, y0 + world.ship.y * sy + 4);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Click a planet to set the autopilot · press M or Esc to close', width / 2, y0 + mapHeight + 30);
}

/** Draw one frame. `screen` is one of the SCREEN_* constants; `state` carries transient UI flags. */
export function render(ctx, world, screen, state) {
  const width = VIEW.width;
  const height = VIEW.height;
  const camera = clampCamera(world, width, height);
  drawBackground(ctx, world, camera, width, height);
  for (const planet of world.planets) drawPlanet(ctx, planet, camera);
  for (const anomaly of world.anomalies) drawAnomaly(ctx, anomaly, camera, world.time);
  for (const rock of world.asteroids) drawAsteroid(ctx, rock, camera);
  drawShip(ctx, world, camera, state.thrusting);
  drawHud(ctx, world, width);
  drawLog(ctx, world, width, height);
  drawMinimap(ctx, world, width, height);
  drawHint(ctx, world, width, height);
  if (state.showMap) drawMapOverlay(ctx, world, width, height);
  if (screen === SCREEN_TITLE || screen === SCREEN_COMPLETE || screen === SCREEN_OVER) {
    drawOverlay(ctx, world, width, height, screen);
  }
  if (state.paused && screen === SCREEN_PLAY) {
    ctx.fillStyle = 'rgba(3,5,12,0.55)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', width / 2, height / 2);
  }
}
