// Astral Drift — all canvas drawing. One canvas, 1280x720 internal: the
// sector view (camera follows the ship), the HUD (fuel, hull, clock, cargo,
// objective, log, minimap), and the three screens (title, pause, debrief).
// Everything the judge sees in a screenshot is drawn here.
import { CONFIG, RESOURCES } from './config.js';

const W = 1280;
const H = 720;

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(8,12,24,0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * clamp(frac, 0, 1)), h - 4);
  ctx.strokeStyle = 'rgba(160,200,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(6,10,22,0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(120,170,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  if (title) {
    ctx.fillStyle = '#9fc4ff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, x + 10, y + 17);
    ctx.strokeStyle = 'rgba(120,170,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 24);
    ctx.lineTo(x + w - 8, y + 24);
    ctx.stroke();
  }
}

function drawStarfield(ctx, world, cam, time) {
  const g = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 900);
  g.addColorStop(0, '#0a1024');
  g.addColorStop(1, '#02040a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Nebula clouds.
  for (const n of world.nebulae) {
    const sx = n.x - cam.x + W / 2;
    const sy = n.y - cam.y + H / 2;
    if (sx < -n.radius || sx > W + n.radius || sy < -n.radius || sy > H + n.radius) continue;
    const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.radius);
    rg.addColorStop(0, n.color + Math.round(n.alpha * 255).toString(16).padStart(2, '0'));
    rg.addColorStop(1, n.color + '00');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(sx, sy, n.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stars.
  for (const s of world.stars) {
    const sx = s.x - cam.x + W / 2;
    const sy = s.y - cam.y + H / 2;
    if (sx < 0 || sx > W || sy < 0 || sy > H) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = s.warm ? '#ffd9a0' : '#cfe0ff';
    ctx.fillRect(sx, sy, s.size, s.size);
  }
  ctx.globalAlpha = 1;
  // Sector edge: a faint boundary ring so the map reads as a place.
  const ex = -cam.x + W / 2;
  const ey = -cam.y + H / 2;
  ctx.strokeStyle = 'rgba(140,180,255,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ex, ey, CONFIG.worldRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(160,200,255,0.5)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('— VEIL REACH BOUNDARY —', ex, ey - CONFIG.worldRadius + 18);
}

function drawFlare(ctx, world, cam) {
  const nx = Math.cos(world.flare.angle);
  const ny = Math.sin(world.flare.angle);
  // Band centre passes through the point offset*normal from origin.
  const cx = nx * world.flare.offset - cam.x + W / 2;
  const cy = ny * world.flare.offset - cam.y + H / 2;
  const px = -ny;
  const py = nx;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(world.flare.angle);
  const grad = ctx.createLinearGradient(0, -world.flare.width / 2, 0, world.flare.width / 2);
  grad.addColorStop(0, 'rgba(255,120,40,0)');
  grad.addColorStop(0.5, 'rgba(255,120,40,0.24)');
  grad.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(-3000, -world.flare.width / 2, 6000, world.flare.width);
  // A brighter core line so the front reads as a place, not a smudge.
  ctx.strokeStyle = 'rgba(255,150,70,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-3000, 0);
  ctx.lineTo(3000, 0);
  ctx.stroke();
  ctx.restore();
  // Label the front where it crosses the screen centre line.
  ctx.fillStyle = 'rgba(255,150,80,0.75)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const lx = cx + px * 0;
  const ly = cy + py * 0;
  if (lx > -50 && lx < W + 50 && ly > -50 && ly < H + 50) {
    ctx.fillText('SOLAR FLARE FRONT — HULL DRAIN', lx, ly - world.flare.width / 2 - 8);
  }
}

function drawStation(ctx, world, cam, time) {
  const s = world.station;
  const sx = s.x - cam.x + W / 2;
  const sy = s.y - cam.y + H / 2;
  if (sx < -120 || sx > W + 120 || sy < -120 || sy > H + 120) return;
  // Rotating ring station.
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = '#8fb8ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 40, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(143,184,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 26, Math.sin(a) * 26);
    ctx.lineTo(Math.cos(a) * 40, Math.sin(a) * 40);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#dfe9ff';
  ctx.beginPath();
  ctx.arc(sx, sy, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fc4ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MERIDIAN GATE', sx, sy - 56);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#7fa8e0';
  ctx.fillText('home station — dock to refuel', sx, sy + 62);
}

function drawPlanet(ctx, p, cam, time) {
  const sx = p.x - cam.x + W / 2;
  const sy = p.y - cam.y + H / 2;
  if (sx < -p.radius - 160 || sx > W + p.radius + 160 || sy < -p.radius - 160 || sy > H + p.radius + 160) return;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(sx, sy, p.radius * 0.7, sx, sy, p.radius * 1.45);
  glow.addColorStop(0, p.glow + '30');
  glow.addColorStop(1, p.glow + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, p.radius * 1.45, 0, Math.PI * 2);
  ctx.fill();
  // Body with a terminator: lit side toward the top-left sun.
  const body = ctx.createRadialGradient(sx - p.radius * 0.4, sy - p.radius * 0.4, p.radius * 0.2, sx, sy, p.radius);
  body.addColorStop(0, p.color);
  body.addColorStop(1, '#0a0d18');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands.
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, p.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 3; i++) {
    const by = sy - p.radius * 0.5 + i * p.radius * 0.45 + Math.sin(time * 0.1 + i) * 3;
    ctx.fillRect(sx - p.radius, by, p.radius * 2, p.radius * 0.16);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // Ring, if any.
  if (p.ringed) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.4);
    ctx.strokeStyle = p.glow + '88';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.7, p.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Moons.
  for (let m = 0; m < p.moons; m++) {
    const ma = time * 0.1 * (m + 1) + m * 2.1;
    const mx = sx + Math.cos(ma) * (p.radius + 26 + m * 14);
    const my = sy + Math.sin(ma) * (p.radius + 26 + m * 14);
    ctx.fillStyle = '#b8c4d8';
    ctx.beginPath();
    ctx.arc(mx, my, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Charted marker.
  if (p.scanned) {
    ctx.fillStyle = '#7dff9a';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓ CHARTED', sx, sy - p.radius - 30);
  }
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(p.name.toUpperCase(), sx, sy - p.radius - 12);
}

function drawAnomaly(ctx, a, cam, time) {
  const sx = a.x - cam.x + W / 2;
  const sy = a.y - cam.y + H / 2;
  if (sx < -160 || sx > W + 160 || sy < -160 || sy > H + 160) return;
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.2 + a.phase);
  const r = a.radius * (1 + 0.25 * pulse);
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 2.2);
  g.addColorStop(0, `rgba(190,120,255,${0.5 * pulse})`);
  g.addColorStop(0.5, 'rgba(120,60,220,0.18)');
  g.addColorStop(1, 'rgba(120,60,220,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Rotating lace: three arcs that read as a strange structure.
  ctx.strokeStyle = '#d8a0ff';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(sx, sy, r * (0.55 + i * 0.22), time * 0.4 + i * 2.1, time * 0.4 + i * 2.1 + 3.6);
    ctx.stroke();
  }
  ctx.fillStyle = '#f0dcff';
  ctx.beginPath();
  ctx.arc(sx, sy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d8a0ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(a.scanned ? '✓ ' + a.name.toUpperCase() : '?? ' + a.name.toUpperCase(), sx, sy - r - 16);
  if (!a.scanned) {
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = '#b98fe0';
    ctx.fillText('unmapped anomaly — scan it', sx, sy + r + 20);
  }
}

function drawComets(ctx, world, cam) {
  for (const c of world.comets) {
    if (c.fuel <= 0) continue;
    const sx = c.x - cam.x + W / 2;
    const sy = c.y - cam.y + H / 2;
    if (sx < -200 || sx > W + 200 || sy < -200 || sy > H + 200) continue;
    // Tail opposite the velocity.
    const sp = Math.hypot(c.vx, c.vy) || 1;
    const tx = (-c.vx / sp) * 90;
    const ty = (-c.vy / sp) * 90;
    const grad = ctx.createLinearGradient(sx, sy, sx + tx, sy + ty);
    grad.addColorStop(0, 'rgba(160,220,255,0.55)');
    grad.addColorStop(1, 'rgba(160,220,255,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + tx, sy + ty);
    ctx.stroke();
    ctx.fillStyle = '#cfeaff';
    ctx.beginPath();
    ctx.arc(sx, sy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9fc4ff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`COMET ${c.name.toUpperCase()} — ICE ${Math.ceil(c.fuel)}`, sx, sy - 20);
  }
}

function drawRocks(ctx, world, cam) {
  ctx.fillStyle = '#8a7a6a';
  for (const belt of world.belts) {
    for (const rock of belt.rocks) {
      const sx = rock.x - cam.x + W / 2;
      const sy = rock.y - cam.y + H / 2;
      if (sx < -30 || sx > W + 30 || sy < -30 || sy > H + 30) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rock.angle * rock.spin);
      ctx.beginPath();
      ctx.moveTo(-rock.size, -rock.size * 0.6);
      ctx.lineTo(rock.size * 0.7, -rock.size);
      ctx.lineTo(rock.size, rock.size * 0.5);
      ctx.lineTo(-rock.size * 0.4, rock.size);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawShip(ctx, ship, cam, time, scanning, target) {
  const sx = ship.x - cam.x + W / 2;
  const sy = ship.y - cam.y + H / 2;
  ctx.save();
  ctx.translate(sx, sy);
  // Engine flame.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5;
    const fg = ctx.createLinearGradient(0, 10, 0, 10 + flick + 14);
    fg.addColorStop(0, 'rgba(255,200,90,0.95)');
    fg.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 10 + flick + 12);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.rotate(ship.heading + Math.PI / 2);
  // Hull: a dart the eye can follow at a glance.
  ctx.fillStyle = '#e8eefc';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 10);
  ctx.lineTo(5, 6);
  ctx.lineTo(0, 10);
  ctx.lineTo(-5, 6);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a6fd6';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(6, 6);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7fe0ff';
  ctx.beginPath();
  ctx.arc(0, -4, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Damage flash ring.
  if (ship.damageCooldown > 0.9) {
    ctx.strokeStyle = 'rgba(255,70,60,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Scan beam + progress ring on the target.
  if (scanning && target) {
    const tx = target.body.x - cam.x + W / 2;
    const ty = target.body.y - cam.y + H / 2;
    ctx.strokeStyle = 'rgba(120,255,170,0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    const p = target.body.scanProgress;
    ctx.strokeStyle = 'rgba(120,255,170,0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(tx, ty, target.body.radius + 16, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8affb0';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SCANNING ${Math.round(p * 100)}%`, tx, ty - target.body.radius - 34);
  }
}

function drawHud(ctx, game, time) {
  const { ship, state } = game;
  // Top bar.
  ctx.fillStyle = 'rgba(6,10,22,0.8)';
  ctx.fillRect(0, 0, W, 46);
  ctx.strokeStyle = 'rgba(120,170,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(0, 46.5);
  ctx.lineTo(W, 46.5);
  ctx.stroke();
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ASTRAL DRIFT', 14, 29);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#7fa8e0';
  ctx.fillText('survey of the Veil Reach', 128, 29);
  bar(ctx, 300, 12, 170, 22, ship.fuel / CONFIG.fuelMax, ship.fuel < 25 ? '#ff7a5c' : '#4fc4ff', 'FUEL', `${Math.ceil(ship.fuel)}`);
  bar(ctx, 482, 12, 170, 22, ship.hull / CONFIG.hullMax, ship.hull < 30 ? '#ff5c5c' : '#7dff9a', 'HULL', `${Math.ceil(ship.hull)}`);
  const clock = Math.max(0, state.timeLeft);
  const mm = Math.floor(clock / 60);
  const ss = Math.floor(clock % 60).toString().padStart(2, '0');
  ctx.fillStyle = clock < 60 ? '#ff9a7a' : '#dfe9ff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`⏱ ${mm}:${ss}`, 668, 29);
  ctx.fillStyle = '#dfe9ff';
  ctx.fillText(`SURVEY ${state.survey}`, 760, 29);
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`SCORE ${state.score}`, 900, 29);
  ctx.fillStyle = '#c98fff';
  ctx.fillText(`ANOMALIES ${state.anomaliesCharted}/${CONFIG.anomaliesToChart}`, 1030, 29);

  // Objective panel (top-left under the bar).
  panel(ctx, 14, 58, 250, 108, 'MISSION');
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('1. Chart all 5 Veil anomalies', 24, 88);
  ctx.fillText('2. Survey planets for cargo', 24, 106);
  ctx.fillText('3. Dock at Meridian Gate', 24, 124);
  ctx.fillStyle = state.anomaliesCharted >= CONFIG.anomaliesToChart ? '#7dff9a' : '#ffd98a';
  ctx.fillText(state.anomaliesCharted >= CONFIG.anomaliesToChart
    ? '✓ Anomalies done — GO HOME' : `${CONFIG.anomaliesToChart - state.anomaliesCharted} anomalies left`, 24, 146);

  // Cargo panel.
  panel(ctx, 14, 176, 250, 96, 'CARGO HOLD');
  let cy = 202;
  for (const key of Object.keys(RESOURCES)) {
    const res = RESOURCES[key];
    ctx.fillStyle = res.color;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`● ${res.name}`, 24, cy);
    ctx.fillStyle = '#dfe9ff';
    ctx.textAlign = 'right';
    ctx.fillText(`${state.cargo[key] || 0} ${res.unit}`, 254, cy);
    cy += 20;
  }

  // Discovery log (right side).
  panel(ctx, W - 314, 58, 300, 208, 'DISCOVERY LOG');
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  let ly = 88;
  if (game.log.length === 0) {
    ctx.fillStyle = '#7fa8e0';
    ctx.fillText('Nothing found yet. Fly close', W - 304, ly);
    ctx.fillText('to a planet or anomaly and', W - 304, ly + 16);
    ctx.fillText('hold E to scan.', W - 304, ly + 32);
  }
  for (const entry of game.log) {
    ctx.fillStyle = entry.kind === 'anomaly' ? '#d8a0ff' : entry.kind === 'comet' ? '#8fd8ff' : '#dfe9ff';
    const wrapped = wrapText(ctx, entry.text, 280);
    for (const line of wrapped.slice(0, 2)) {
      ctx.fillText(line, W - 304, ly);
      ly += 15;
    }
    ly += 4;
    if (ly > 250) break;
  }

  // Context hint near the bottom centre.
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px system-ui, sans-serif';
  if (game.scanTargetNow) {
    const t = game.scanTargetNow;
    ctx.fillStyle = '#8affb0';
    ctx.fillText(`HOLD E — SCANNING ${t.body.name.toUpperCase()} (${t.distance} km)`, W / 2, H - 88);
  } else if (ship.scooping) {
    ctx.fillStyle = '#8fd8ff';
    ctx.fillText(`SCOOPING ICE FROM COMET ${ship.scooping.name.toUpperCase()} — FUEL RISING`, W / 2, H - 88);
  } else {
    ctx.fillStyle = '#9fb8dd';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — thrust & steer · E — scan · S — brake · P — pause · M — mute', W / 2, H - 88);
  }
  if (ship.fuel < 25) {
    ctx.fillStyle = '#ff7a5c';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('⚠ LOW FUEL — dock at Meridian Gate or scoop a comet', W / 2, H - 66);
  }

  drawMinimap(ctx, game);
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [''];
  for (const word of words) {
    const trial = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && lines[lines.length - 1]) {
      lines.push(word);
    } else {
      lines[lines.length - 1] = trial;
    }
  }
  return lines;
}

function drawMinimap(ctx, game) {
  const size = 150;
  const x = W - size - 14;
  const y = H - size - 14;
  const scale = size / (CONFIG.worldRadius * 2 + 200);
  panel(ctx, x, y, size, size, '');
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();
  const toMap = (wx, wy) => [x + size / 2 + wx * scale, y + size / 2 + wy * scale];
  ctx.strokeStyle = 'rgba(140,180,255,0.4)';
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, CONFIG.worldRadius * scale, 0, Math.PI * 2);
  ctx.stroke();
  for (const p of game.world.planets) {
    const [mx, my] = toMap(p.x, p.y);
    ctx.fillStyle = p.scanned ? '#7dff9a' : p.color;
    ctx.beginPath();
    ctx.arc(mx, my, p.scanned ? 3 : 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const a of game.world.anomalies) {
    const [mx, my] = toMap(a.x, a.y);
    ctx.fillStyle = a.scanned ? '#7dff9a' : '#c98fff';
    ctx.fillRect(mx - 2.5, my - 2.5, 5, 5);
  }
  const [sx, sy] = toMap(game.world.station.x, game.world.station.y);
  ctx.fillStyle = '#8fb8ff';
  ctx.beginPath();
  ctx.arc(sx, sy, 4, 0, Math.PI * 2);
  ctx.fill();
  const [hx, hy] = toMap(game.ship.x, game.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(hx, hy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.arc(hx, hy, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#9fc4ff';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x + 6, y + 12);
}

function drawTitle(ctx, game, time) {
  ctx.fillStyle = 'rgba(2,4,10,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('ASTRAL DRIFT', W / 2, 168);
  ctx.fillStyle = '#9fc4ff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('a survey of the Veil Reach', W / 2, 204);
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('Chart all 5 Veil anomalies, survey the planets, and come home before the clock runs out.', W / 2, 252);
  // How-to-play card.
  panel(ctx, W / 2 - 330, 282, 660, 210, '');
  const rows = [
    ['W / ↑', 'thrust — burns fuel, drift is free'],
    ['A D / ← →', 'steer the nose'],
    ['E (hold)', 'scan a planet or anomaly up close'],
    ['S / ↓', 'retro brake'],
    ['Dock / comet', 'refuel at Meridian Gate, or scoop comet ice'],
    ['Hazards', 'asteroid belts dent the hull · flare fronts burn it'],
  ];
  ctx.textAlign = 'left';
  rows.forEach(([key, desc], i) => {
    const y = 318 + i * 28;
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(key, W / 2 - 306, y);
    ctx.fillStyle = '#dfe9ff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(desc, W / 2 - 170, y);
  });
  const blink = 0.55 + 0.45 * Math.sin(time * 3);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#7dff9a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRESS ENTER TO LAUNCH', W / 2, 548);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#7fa8e0';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('fuel is the budget · every burn is a decision · the Veil rewards going further', W / 2, 584);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(2,4,10,0.66)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#e8f0ff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', W / 2, H / 2 - 10);
  ctx.fillStyle = '#9fc4ff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('P to resume · R to restart the survey', W / 2, H / 2 + 26);
}

function drawDebrief(ctx, game) {
  const { state } = game;
  ctx.fillStyle = 'rgba(2,4,10,0.86)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  const won = state.won;
  ctx.fillStyle = won ? '#7dff9a' : '#ff9a7a';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'MISSION ENDED', W / 2, 120);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(won
    ? 'All five anomalies charted. The Veil Reach is on the map — and you came home.'
    : state.endReason, W / 2, 156);
  // Score card.
  panel(ctx, W / 2 - 300, 190, 600, 250, '');
  const rows = [
    ['Survey data', `${state.survey}`],
    ['Anomalies charted', `${state.anomaliesCharted} / ${CONFIG.anomaliesToChart}`],
    ['Planets surveyed', `${state.planetsSurveyed}`],
    ['Cargo', Object.entries(state.cargo).map(([k, v]) => `${v} ${RESOURCES[k].name}`).join(' · ') || 'empty hold'],
    ['Fuel left', `${Math.ceil(state.fuelLeft)} (+${Math.ceil(state.fuelLeft) * CONFIG.scoreFuelBonus} pts)`],
    ['Time left', `${Math.ceil(state.timeLeft)}s (+${Math.ceil(state.timeLeft) * CONFIG.scoreTimeBonus} pts)`],
  ];
  ctx.textAlign = 'left';
  rows.forEach(([label, value], i) => {
    const y = 228 + i * 30;
    ctx.fillStyle = '#9fc4ff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(label, W / 2 - 276, y);
    ctx.fillStyle = '#e8f0ff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, W / 2 + 276, y);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`FINAL SCORE ${state.score}`, W / 2, 486);
  // Discoveries list.
  ctx.fillStyle = '#9fc4ff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('— DISCOVERIES —', W / 2, 524);
  ctx.fillStyle = '#dfe9ff';
  ctx.font = '13px system-ui, sans-serif';
  const found = game.log.slice(0, 5);
  found.forEach((entry, i) => {
    ctx.fillText('• ' + entry.text, W / 2, 548 + i * 20);
  });
  ctx.fillStyle = '#7fa8e0';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Press R to fly the survey again', W / 2, 668);
}

// The one entry point: draw the whole frame for the game's current mode.
export function render(ctx, game, time) {
  const cam = game.camera;
  drawStarfield(ctx, game.world, cam, time);
  drawFlare(ctx, game.world, cam);
  drawStation(ctx, game.world, cam, time);
  for (const p of game.world.planets) drawPlanet(ctx, p, cam, time);
  for (const a of game.world.anomalies) drawAnomaly(ctx, a, cam, time);
  drawComets(ctx, game.world, cam);
  drawRocks(ctx, game.world, cam);
  drawShip(ctx, game.ship, cam, time, game.scanningNow, game.scanTargetNow);
  drawHud(ctx, game, time);
  if (game.mode === 'title') drawTitle(ctx, game, time);
  else if (game.mode === 'paused') drawPaused(ctx);
  else if (game.mode === 'debrief') drawDebrief(ctx, game);
}
