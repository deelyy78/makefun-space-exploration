// Astral Drift — the game itself: state machine, fixed-step loop, win/lose
// rules. Title → playing → paused → debrief. The mission is won by charting
// all five Veil anomalies and docking at Meridian Gate before the clock
// runs out; it ends early if the hull gives out or the clock does.
import { CONFIG } from './config.js';
import { buildWorld, stepWorld, flareDistance } from './world.js';
import { makeShip, stepShip, hitAsteroid } from './ship.js';
import { makeLog, logLine, scanTarget, stepScan, cometDrained } from './scan.js';
import { makeInput, attachInput } from './input.js';
import { render } from './render.js';
import { applyShot } from './shots.js';
import { makeAutopilot, stepAutopilot } from './autopilot.js';
import {
  makeSound, unlockAudio, setThrustHum, playScanTick, playDiscovery,
  playAnomaly, playHit, playDock, playWin,
} from './sound.js';

const STEP = 1 / 60;

function freshState() {
  return {
    survey: 0,
    score: 0,
    cargo: {},
    anomaliesCharted: 0,
    planetsSurveyed: 0,
    timeLeft: CONFIG.missionSeconds,
    fuelLeft: CONFIG.fuelMax,
    won: false,
    endReason: '',
  };
}

function createGame(seed) {
  const world = buildWorld(seed);
  const game = {
    seed,
    world,
    ship: makeShip(),
    state: freshState(),
    log: makeLog(),
    mode: 'title',
    input: makeInput(),
    sound: makeSound(),
    camera: { x: 0, y: 150 },
    scanTargetNow: null,
    scanningNow: false,
    time: 0,
    lastScanTick: 0,
    lastHitSound: 0,
    lastFlareSound: 0,
    dockedNotified: false,
  };

  // One fixed step of the simulation. `silent` skips all sound (screenshot
  // staging and headless runs). Returns nothing; the game object is the state.
  game.tick = (input, dt, silent) => {
    game.time += dt;
    if (game.mode !== 'playing') {
      // The sector still drifts behind the title screen.
      stepWorld(world, dt);
      return;
    }
    const ship = game.ship;
    const state = game.state;
    // Staging runs (silent) are a fast-forward for screenshots: the clock,
    // the damage and the lose conditions are real-play rules, not staging
    // rules — the mechanics themselves (scan, dock, win) still run for real.
    // The clock always runs — even in a staged fast-forward, so the debrief
    // shows the time the flight genuinely took. Only the lose trigger is
    // staging-gated (below): a staged run never ends on the clock.
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    stepWorld(world, dt);
    const docked = stepShip(ship, {
      thrust: input.thrust,
      turn: input.turn,
      dock: false,
    }, world, dt);

    // Retro brake: burn a little fuel to kill velocity.
    if (input.brake && ship.fuel > 0) {
      const sp = Math.hypot(ship.vx, ship.vy);
      if (sp > 4) {
        const k = Math.min(1, (240 * dt) / sp);
        ship.vx -= ship.vx * k;
        ship.vy -= ship.vy * k;
        ship.fuel = Math.max(0, ship.fuel - CONFIG.fuelBurn * 0.5 * dt);
      }
    }

    // Asteroid impacts (real play only — see the staging note above).
    if (!silent) {
      for (const belt of world.belts) {
        let hit = false;
        for (const rock of belt.rocks) {
          const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
          if (d < rock.size + CONFIG.shipRadius - 2) {
            if (hitAsteroid(ship, rock)) {
              logLine(game.log, `Hull strike — asteroid impact (−${CONFIG.asteroidDamage} hull)`, 'hit');
              if (game.time - game.lastHitSound > 0.5) {
                playHit(game.sound);
                game.lastHitSound = game.time;
              }
            }
            hit = true;
            break;
          }
        }
        if (hit) break;
      }
    }

    // Solar-flare front drains the hull while inside it (real play only).
    if (!silent && Math.abs(flareDistance(world, ship.x, ship.y)) < world.flare.width / 2) {
      ship.hull = Math.max(0, ship.hull - CONFIG.flareDamage * dt);
      if (game.time - game.lastFlareSound > 1) {
        playHit(game.sound);
        game.lastFlareSound = game.time;
      }
    }

    // Comet scooped dry is a discovery.
    for (const comet of world.comets) {
      if (comet.fuel <= 0 && !comet.drainedLogged) {
        comet.drainedLogged = true;
        cometDrained(state, game.log, comet);
      }
    }

    // Scanning: the beam, the ring, the discovery.
    game.scanTargetNow = scanTarget(ship, world);
    game.scanningNow = input.scan && !!game.scanTargetNow;
    const scan = stepScan(ship, world, input.scan, state, game.log, dt);
    if (scan.completed) {
      if (scan.completed.kind === 'planet') state.planetsSurveyed += 1;
      if (!silent) {
        if (scan.completed.kind === 'anomaly') playAnomaly(game.sound);
        else playDiscovery(game.sound);
      }
    } else if (input.scan && game.scanTargetNow && !silent && game.time - game.lastScanTick > 0.25) {
      playScanTick(game.sound, game.scanTargetNow.body.scanProgress);
      game.lastScanTick = game.time;
    }

    // Docking home with the survey done wins the mission.
    if (docked) {
      if (!game.dockedNotified) {
        game.dockedNotified = true;
        logLine(game.log, 'Docked at Meridian Gate — tanks refuelling', 'info');
        if (!silent) playDock(game.sound);
      }
      if (state.anomaliesCharted >= CONFIG.anomaliesToChart) {
        game.finishMission(true, '');
        return;
      }
    } else {
      game.dockedNotified = false;
    }

    // Lose conditions (real play only — staging never ends a mission).
    if (!silent && ship.hull <= 0) {
      game.finishMission(false, 'The hull gave out in the dark between the stars.');
      return;
    }
    if (!silent && state.timeLeft <= 0) {
      game.finishMission(false, 'The mission clock ran out with the survey unfinished.');
      return;
    }

    // Camera follows the ship, eased.
    game.camera.x += (ship.x - game.camera.x) * Math.min(1, dt * 4);
    game.camera.y += (ship.y - game.camera.y) * Math.min(1, dt * 4);

    if (!silent) setThrustHum(game.sound, ship.thrusting && game.mode === 'playing');
  };

  game.finishMission = (won, reason) => {
    const state = game.state;
    state.won = won;
    state.endReason = reason;
    state.fuelLeft = game.ship.fuel;
    if (won) {
      state.score += CONFIG.scoreReturn;
      state.score += Math.ceil(state.fuelLeft) * CONFIG.scoreFuelBonus;
      state.score += Math.ceil(state.timeLeft) * CONFIG.scoreTimeBonus;
      logLine(game.log, `Survey complete — returned home (+${CONFIG.scoreReturn} pts)`, 'anomaly');
      playWin(game.sound);
    }
    setThrustHum(game.sound, false);
    game.mode = 'debrief';
    document.getElementById('status').textContent = won
      ? `Survey complete. Final score ${state.score}.`
      : `Mission ended. ${reason} Final score ${state.score}.`;
  };

  game.restart = () => {
    const fresh = createGame(game.seed);
    // Keep the same object identity so window.__game stays valid.
    game.world = fresh.world;
    game.ship = fresh.ship;
    game.state = fresh.state;
    game.log = fresh.log;
    game.mode = 'playing';
    game.camera = fresh.camera;
    game.scanTargetNow = null;
    game.scanningNow = false;
    game.time = 0;
    game.dockedNotified = false;
    document.getElementById('status').textContent = 'Survey launched. Chart all 5 anomalies and dock home.';
  };

  return game;
}

// ---- boot ----
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || CONFIG.seedDefault) || CONFIG.seedDefault;
const shot = params.get('shot');
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const game = createGame(seed);
attachInput(game.input, canvas);
window.__game = game;
// Debug surface for the verification run: the same autopilot that stages
// the screenshots, so a scripted playthrough can be driven step by step.
window.__auto = { makeAutopilot, stepAutopilot };

if (shot) {
  // Staged screenshot: run the deterministic script, then hold the frame.
  applyShot(game, shot);
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  acc += elapsed;
  // In shot mode the staging already ran the whole simulation; the live
  // loop must not keep drifting the ship, or the frame would depend on how
  // many animation frames happened to run before the screenshot.
  if (!shot) {
    let n = 0;
    while (acc >= STEP && n < 5) {
      // Edge-triggered keys are consumed once per frame, not per step.
      game.tick(game.input, STEP, false);
      acc -= STEP;
      n += 1;
    }
    if (n === 5) acc = 0;
  } else {
    acc = 0;
  }
  // Edge-triggered keys.
  if (game.input.confirm) {
    game.input.confirm = false;
    unlockAudio(game.sound);
    if (game.mode === 'title') {
      game.mode = 'playing';
      document.getElementById('status').textContent = 'Survey launched. Chart all 5 anomalies and dock home.';
    } else if (game.mode === 'debrief') {
      game.restart();
    }
  }
  if (game.input.pause) {
    game.input.pause = false;
    if (game.mode === 'playing') game.mode = 'paused';
    else if (game.mode === 'paused') game.mode = 'playing';
  }
  if (game.input.mute) {
    game.input.mute = false;
    game.sound.muted = !game.sound.muted;
    if (game.sound.muted) setThrustHum(game.sound, false);
  }
  if (game.input.restart) {
    game.input.restart = false;
    if (game.mode === 'playing' || game.mode === 'paused' || game.mode === 'debrief') game.restart();
  }
  render(ctx, game, game.time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
