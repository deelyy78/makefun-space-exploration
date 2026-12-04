// Astral Drift — the survey ship. Newtonian drift: thrust accelerates, the
// ship keeps its velocity when the engines cut, and fuel is the budget every
// route decision spends. Gravity wells near planets tug gently; docking at
// Meridian Gate refuels; scooping a comet refuels in the field.
import { CONFIG } from './config.js';

export function makeShip() {
  return {
    x: 0,
    y: 150, // parked just off Meridian Gate at launch
    vx: 0,
    vy: 0,
    heading: -Math.PI / 2, // nose up, away from the station
    fuel: CONFIG.fuelMax,
    hull: CONFIG.hullMax,
    thrusting: false,
    turning: 0,
    // Bounce cooldown so one rock does not eat the hull in a single frame.
    damageCooldown: 0,
    // Scoop state while parked on a comet.
    scooping: null,
  };
}

// One fixed step of ship physics. `input` is { thrust, turn, dock }.
export function stepShip(ship, input, world, dt) {
  ship.damageCooldown = Math.max(0, ship.damageCooldown - dt);

  // Turn first, then thrust along the nose.
  ship.heading += input.turn * CONFIG.shipTurnRate * dt;
  ship.thrusting = input.thrust && ship.fuel > 0;
  if (ship.thrusting) {
    ship.vx += Math.cos(ship.heading) * CONFIG.shipThrust * dt;
    ship.vy += Math.sin(ship.heading) * CONFIG.shipThrust * dt;
    ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBurn * dt);
  }

  // Gentle gravity wells: planets pull the ship a little when close.
  for (const p of world.planets) {
    const dx = p.x - ship.x;
    const dy = p.y - ship.y;
    const d = Math.hypot(dx, dy);
    const pullRange = p.radius + 420;
    if (d < pullRange && d > p.radius + 10) {
      const pull = 26 * (1 - d / pullRange);
      ship.vx += (dx / d) * pull * dt;
      ship.vy += (dy / d) * pull * dt;
    }
  }

  // Cap speed, then integrate.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.shipMaxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.shipMaxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.shipMaxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The sector edge is a soft wall: bounce back in, slowly.
  const dist = Math.hypot(ship.x, ship.y);
  if (dist > CONFIG.worldRadius) {
    const nx = ship.x / dist;
    const ny = ship.y / dist;
    ship.x = nx * CONFIG.worldRadius;
    ship.y = ny * CONFIG.worldRadius;
    ship.vx -= nx * Math.abs(ship.vx * nx + ship.vy * ny) * 1.4;
    ship.vy -= ny * Math.abs(ship.vx * nx + ship.vy * ny) * 1.4;
  }

  // Docking: slow and close to the station refuels and ends the mission.
  const sd = Math.hypot(ship.x - world.station.x, ship.y - world.station.y);
  const docked = sd < world.station.radius + 40 && speed < 60;
  if (docked) {
    ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + 30 * dt);
  }

  // Comet scoop: slow and close refuels from the comet's ice.
  ship.scooping = null;
  for (const comet of world.comets) {
    if (comet.fuel <= 0) continue;
    const cd = Math.hypot(ship.x - comet.x, ship.y - comet.y);
    if (cd < comet.radius + 46 && speed < 80) {
      ship.scooping = comet;
      const take = Math.min(CONFIG.fuelScoopRate * dt, comet.fuel, CONFIG.fuelMax - ship.fuel);
      comet.fuel -= take;
      ship.fuel += take;
      break;
    }
  }
  return docked;
}

// One asteroid hit: lose hull, bounce off, brief invulnerability.
export function hitAsteroid(ship, rock) {
  if (ship.damageCooldown > 0) return false;
  ship.hull = Math.max(0, ship.hull - CONFIG.asteroidDamage);
  ship.damageCooldown = 1.2;
  const dx = ship.x - rock.x;
  const dy = ship.y - rock.y;
  const d = Math.hypot(dx, dy) || 1;
  ship.vx += (dx / d) * 160;
  ship.vy += (dy / d) * 160;
  return true;
}
