// Astral Drift — autopilot. A deterministic steering script that flies the
// ship to a waypoint, holds a scan, docks slowly, and waits. The screenshot
// stager and the verification playthrough both drive it, so what the
// screenshots show is what a real run can do — no hand-posed frames.
import { CONFIG } from './config.js';

// Steer toward (tx, ty) with a velocity controller: the ship wants a
// velocity of `wantSpeed` straight at the target, shrinking as the target
// nears. Thrust only when the velocity error points along the nose;
// retro-brake when the error is large in any direction (too fast, or
// moving sideways past the target). That converges where a closing-speed
// rule orbits forever: it kills tangential velocity instead of coasting
// past the target at full speed.
export function steerTo(ship, tx, ty, maxSpeed) {
  const cruise = maxSpeed || 200;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  let diff = want - ship.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = Math.abs(diff) < 0.12 ? 0 : diff > 0 ? 1 : -1;
  const speed = Math.hypot(ship.vx, ship.vy);
  const wantSpeed = Math.max(30, Math.min(cruise, dist * 0.28));
  const dirx = dx / (dist || 1);
  const diry = dy / (dist || 1);
  // Velocity error: desired velocity minus actual velocity.
  const evx = dirx * wantSpeed - ship.vx;
  const evy = diry * wantSpeed - ship.vy;
  const err = Math.hypot(evx, evy);
  const errAlong = evx * Math.cos(ship.heading) + evy * Math.sin(ship.heading);
  const thrust = Math.abs(diff) < 0.7 && errAlong > 20;
  // Brake when closing too fast for the distance, or carrying a large
  // sideways velocity past the target — either one overshoots the dock
  // or the scan. (Braking on the raw error would fight the main burn
  // while the ship is still accelerating up to cruise.)
  const closing = ship.vx * dirx + ship.vy * diry;
  const tangential = Math.abs(ship.vx * diry - ship.vy * dirx);
  const brake = closing > wantSpeed + 15 || tangential > 60;
  return { thrust, turn, brake, dist, speed };
}

// A scripted leg: fly to a point, then hold still-ish. A leg is
// { x, y, arrive?: number, scan?: boolean, body?: object,
//   dock?: boolean, wait?: number (seconds to linger on arrival) }.
export function makeAutopilot(legs) {
  return { legs: legs.slice(), legIndex: 0, waitLeft: 0 };
}

// Drive one step. Returns input { thrust, turn, scan, brake }.
export function stepAutopilot(auto, ship, scanInfo, dt) {
  const out = { thrust: false, turn: 0, scan: false, brake: false };
  if (auto.legIndex >= auto.legs.length) return out;
  const leg = auto.legs[auto.legIndex];

  // Lingering on arrival: hold still until slow, then count the wait down.
  // Docking refuels while we wait; counting down at full speed would burn
  // the wait braking instead of refuelling.
  if (auto.waitLeft > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    out.brake = speed > 20;
    if (speed < 25) {
      auto.waitLeft -= dt;
      if (auto.waitLeft <= 0) auto.legIndex += 1;
    }
    return out;
  }

  if (leg.scan && scanInfo && scanInfo.target) {
    // Hold the beam on the leg's own body; scanning anything else is a
    // bonus, but only the leg's body advances the script. Hover at a
    // standoff outside the body's surface, so the ship stays visible
    // beside the planet instead of sinking into it.
    out.scan = true;
    const body = leg.body || scanInfo.target.body;
    const standoff = body.radius + 70;
    const bx = ship.x - leg.x;
    const by = ship.y - leg.y;
    const bd = Math.hypot(bx, by) || 1;
    const holdX = leg.x + (bx / bd) * standoff;
    const holdY = leg.y + (by / bd) * standoff;
    const s = steerTo(ship, holdX, holdY, 70);
    out.thrust = s.thrust;
    out.turn = s.turn;
    out.brake = s.brake;
    if (leg.body && leg.body.scanned) auto.legIndex += 1;
    return out;
  }

  const s = steerTo(ship, leg.x, leg.y, 200);
  out.turn = s.turn;
  out.thrust = s.thrust;
  out.brake = s.brake;
  if (s.dist < (leg.arrive || 120)) {
    if (leg.wait) auto.waitLeft = leg.wait;
    else auto.legIndex += 1;
  }
  return out;
}
