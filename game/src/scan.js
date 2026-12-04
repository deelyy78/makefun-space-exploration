// Astral Drift — scanning and the discovery log. Hold the scan key near a
// planet or anomaly and the scan ring fills; a full scan charts the body,
// pays survey data and resources, and writes one line to the log. The log
// is the game's memory: every discovery stays readable on the debrief.
import { CONFIG, RESOURCES } from './config.js';

export function makeLog() {
  return [];
}

export function logLine(log, text, kind) {
  log.unshift({ text, kind: kind || 'info', t: 0 });
  if (log.length > 8) log.length = 8;
}

// Find the nearest scannable body within range of the ship, if any.
export function scanTarget(ship, world) {
  let best = null;
  let bestD = CONFIG.scanRange;
  const consider = (body, label) => {
    if (body.scanned) return;
    const d = Math.hypot(ship.x - body.x, ship.y - body.y) - body.radius;
    if (d < bestD) {
      bestD = d;
      best = { body, label, distance: Math.max(0, Math.round(d)) };
    }
  };
  for (const p of world.planets) consider(p, 'planet');
  for (const a of world.anomalies) consider(a, 'anomaly');
  return best;
}

// Advance a scan by dt while the key is held. Returns an event object when
// a scan completes, otherwise null. `state` carries cargo/survey/score.
export function stepScan(ship, world, scanning, state, log, dt) {
  const target = scanTarget(ship, world);
  if (!target || !scanning) {
    // Scan progress decays when the beam breaks.
    for (const p of world.planets) p.scanProgress = Math.max(0, p.scanProgress - dt * 0.4);
    for (const a of world.anomalies) a.scanProgress = Math.max(0, a.scanProgress - dt * 0.4);
    return { target, completed: null };
  }
  const body = target.body;
  body.scanProgress = Math.min(1, body.scanProgress + dt / CONFIG.scanTime);
  if (body.scanProgress >= 1) {
    body.scanned = true;
    if (target.label === 'anomaly') {
      state.survey += CONFIG.surveyPerAnomaly;
      state.score += CONFIG.scoreAnomaly;
      state.anomaliesCharted += 1;
      logLine(log, `ANOMALY CHARTED — ${body.name} (+${CONFIG.surveyPerAnomaly} survey)`, 'anomaly');
      return { target, completed: { kind: 'anomaly', body } };
    }
    state.survey += CONFIG.surveyPerPlanet;
    state.score += CONFIG.scorePlanet;
    state.cargo[body.resource] = (state.cargo[body.resource] || 0) + body.resourceAmount;
    const res = RESOURCES[body.resource];
    logLine(log, `${body.name} surveyed — ${body.resourceAmount} ${res.unit} ${res.name} (+${CONFIG.surveyPerPlanet} survey)`, 'planet');
    return { target, completed: { kind: 'planet', body } };
  }
  return { target, completed: null };
}

// Scooping a dry comet dry is a discovery too.
export function cometDrained(state, log, comet) {
  state.score += CONFIG.scoreComet;
  logLine(log, `Comet ${comet.name} scooped dry — tanks topped (+${CONFIG.scoreComet} pts)`, 'comet');
}
