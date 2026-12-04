// Astral Drift — the sector. Builds every body of the Veil Reach from one
// seed: the home station, nine planets, five anomalies, three ice comets,
// two asteroid belts and a drifting solar-flare front. Nothing here moves
// except the flare front and the comets, which drift on fixed orbits.
import { CONFIG, PLANET_NAMES, PLANET_KINDS, ANOMALY_NAMES, COMET_NAMES } from './config.js';
import { makeRng } from './random.js';

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const R = CONFIG.worldRadius;

  const station = { x: 0, y: 0, radius: 46, name: 'Meridian Gate', kind: 'station' };

  const planets = PLANET_NAMES.map((name, i) => {
    const angle = (i / PLANET_NAMES.length) * Math.PI * 2 + rng.range(-0.18, 0.18);
    const dist = 950 + (i % 3) * 1150 + rng.range(-160, 160);
    const kind = PLANET_KINDS[i % PLANET_KINDS.length];
    return {
      name,
      kind: kind.kind,
      color: kind.color,
      glow: kind.glow,
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      radius: rng.range(58, 104),
      // What a full scan of this planet yields.
      resource: ['helium', 'xeno', 'ferrite'][i % 3],
      resourceAmount: rng.int(2, 5),
      ringed: rng.next() < 0.35,
      moons: rng.int(0, 2),
      scanned: false,
      scanProgress: 0,
    };
  });

  const anomalies = ANOMALY_NAMES.map((name, i) => {
    const angle = rng.angle();
    const dist = rng.range(2400, 4400);
    return {
      name,
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      radius: 34,
      phase: rng.range(0, Math.PI * 2),
      scanned: false,
      scanProgress: 0,
    };
  });

  const comets = COMET_NAMES.map((name, i) => {
    const angle = rng.angle();
    const dist = rng.range(1500, 3800);
    return {
      name,
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      vx: rng.range(-14, 14),
      vy: rng.range(-14, 14),
      radius: 22,
      fuel: 40,
    };
  });

  // Two asteroid belts: rings of rocks at fixed radii, each rock on a slow orbit.
  const belts = [1700, 3300].map((beltRadius, b) => {
    const rocks = [];
    const count = 90 + b * 40;
    for (let i = 0; i < count; i++) {
      const a = rng.angle();
      const r = beltRadius + rng.range(-160, 160);
      rocks.push({
        angle: a,
        radius: r,
        size: rng.range(6, 18),
        spin: rng.range(0.2, 1.4),
        orbitSpeed: rng.range(0.004, 0.012) * (b === 0 ? 1 : -1),
        x: Math.cos(a) * r,
        y: Math.sin(a) * r,
      });
    }
    return { radius: beltRadius, rocks };
  });

  // A solar-flare front: a wide glowing band that drifts across the sector.
  const flare = {
    angle: rng.angle(),
    offset: rng.range(-1400, 1400),
    width: 420,
    drift: 9, // world units per second, along its normal
  };

  // Background stars, fixed in world space.
  const stars = [];
  for (let i = 0; i < 900; i++) {
    const a = rng.angle();
    const d = Math.sqrt(rng.next()) * (R + 800);
    stars.push({
      x: Math.cos(a) * d,
      y: Math.sin(a) * d,
      size: rng.range(0.6, 2.2),
      twinkle: rng.range(0, Math.PI * 2),
      warm: rng.next() < 0.25,
    });
  }

  // Nebula blobs: soft coloured clouds that read as places, not noise.
  const nebulae = [];
  for (let i = 0; i < 14; i++) {
    const a = rng.angle();
    const d = rng.range(600, R);
    nebulae.push({
      x: Math.cos(a) * d,
      y: Math.sin(a) * d,
      radius: rng.range(320, 720),
      color: rng.pick(['#3a2a6e', '#1e4a5e', '#5e2a3a', '#2a4a2e']),
      alpha: rng.range(0.10, 0.18),
    });
  }

  return { seed, station, planets, anomalies, comets, belts, flare, stars, nebulae };
}

// Advance the moving parts of the world by dt seconds (fixed step).
export function stepWorld(world, dt) {
  for (const belt of world.belts) {
    for (const rock of belt.rocks) {
      rock.angle += rock.orbitSpeed * dt;
      rock.x = Math.cos(rock.angle) * rock.radius;
      rock.y = Math.sin(rock.angle) * rock.radius;
    }
  }
  for (const comet of world.comets) {
    comet.x += comet.vx * dt;
    comet.y += comet.vy * dt;
    // Comets bounce softly off the sector edge instead of leaving it.
    const d = Math.hypot(comet.x, comet.y);
    if (d > CONFIG.worldRadius) {
      comet.vx = -comet.vx;
      comet.vy = -comet.vy;
    }
  }
  world.flare.offset += world.flare.drift * dt;
  if (world.flare.offset > 2600) world.flare.offset = -2600;
}

// Distance from a point to the flare band's centre line (signed).
export function flareDistance(world, x, y) {
  const nx = Math.cos(world.flare.angle);
  const ny = Math.sin(world.flare.angle);
  return x * nx + y * ny - world.flare.offset;
}
