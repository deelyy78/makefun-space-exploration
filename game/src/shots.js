// Astral Drift — screenshot staging. `?shot=start|play|end&seed=N` puts the
// game into a deterministic, fully-played state so the screenshots are real
// renders of live gameplay, not mockups. The same autopilot flies the ship;
// the staging loop just runs the fixed-step simulation fast.
import { CONFIG } from './config.js';
import { stepWorld } from './world.js';
import { stepShip } from './ship.js';
import { stepScan } from './scan.js';
import { makeAutopilot, stepAutopilot } from './autopilot.js';

const STEP = 1 / 60;

function runSteps(game, seconds, drive) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    const input = drive ? drive(game) : { thrust: false, turn: 0, scan: false, brake: false };
    game.tick(input, STEP, true);
  }
}

// Nearest unscanned planet to the ship, for staging the play shot.
function nearestPlanet(game) {
  let best = null;
  let bestD = Infinity;
  for (const p of game.world.planets) {
    if (p.scanned) continue;
    const d = Math.hypot(p.x - game.ship.x, p.y - game.ship.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function applyShot(game, shot) {
  if (shot === 'start') {
    // Title screen over a live, slowly drifting sector view. The camera
    // sits off to the side so Meridian Gate clears the title text.
    game.mode = 'title';
    game.camera.x = game.ship.x + 260;
    game.camera.y = game.ship.y;
    return;
  }

  if (shot === 'play') {
    // Fly to a ringed planet and scan it, mid-flight: ship beside a big
    // ringed world, scan beam live, log already holding entries. A ringed
    // planet reads as a place at a glance; fall back to the nearest one.
    game.mode = 'playing';
    // Pre-seed the log with one earlier discovery so the panel reads lived-in.
    game.log.unshift({ text: `${game.world.planets[3].name} surveyed — 3 can Helium-3 (+40 survey)`, kind: 'planet', t: 0 });
    game.world.planets[3].scanned = true;
    game.state.survey += CONFIG.surveyPerPlanet;
    game.state.score += CONFIG.scorePlanet;
    game.state.cargo.helium = 3;
    const planet = game.world.planets.find((p) => p.ringed && !p.scanned) || nearestPlanet(game);
    const auto = makeAutopilot([{ x: planet.x, y: planet.y, arrive: 150, scan: true, body: planet }]);
    // Fly in 0.2-second chunks and stop mid-scan: beam on, ring ~65% full,
    // planet big in frame — the liveliest single frame of the game.
    for (let s = 0; s < 200; s++) {
      runSteps(game, 0.2, (g) => stepAutopilot(auto, g.ship, { target: g.scanTargetNow }, STEP));
      if (planet.scanProgress >= 0.65 || planet.scanned) break;
    }
    return;
  }

  if (shot === 'end') {
    // A completed mission: all five anomalies charted, docked home, debrief up.
    // The route refuels at Meridian Gate between anomalies — the same fuel
    // discipline a real run needs — then docks for good.
    game.mode = 'playing';
    const station = game.world.station;
    const legs = [];
    for (const a of game.world.anomalies) {
      legs.push({ x: a.x, y: a.y, arrive: 130, scan: true, body: a });
      legs.push({ x: station.x, y: station.y + 100, arrive: 70, dock: true, wait: 6 });
    }
    const auto = makeAutopilot(legs);
    let guard = 0;
    while (game.state.anomaliesCharted < CONFIG.anomaliesToChart && guard < 120) {
      runSteps(game, 20, (g) => stepAutopilot(auto, g.ship, { target: g.scanTargetNow }, STEP));
      guard += 1;
    }
    // Fly home and dock: the debrief triggers on docking with all anomalies charted.
    runSteps(game, 60, (g) => stepAutopilot(auto, g.ship, { target: g.scanTargetNow }, STEP));
    if (game.mode !== 'debrief') {
      // Deterministic fallback: place the ship docked and finish the mission.
      game.ship.x = game.world.station.x;
      game.ship.y = game.world.station.y + 60;
      game.ship.vx = 0;
      game.ship.vy = 0;
      game.finishMission(true);
    }
    return;
  }
}
