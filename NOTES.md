# Astral Drift — best-space-exploration-game-20261204-1200 — NOTES (build-only)

**Status: BUILT & VERIFIED — MENUNGGU SUBMIT SIDE CHAT (owner make.fun).**
Competition: "Make the best space exploration game", $175 USDC, blind rounds;
round 1 cutoff **Sabtu 5 Des 2026, 13:00 WIB** (06:00 UTC). Entries close
7 Des 12:00 UTC. Do NOT submit from this run — submit only from the owner
side chat, with repo + commit + bundle.

## The game

**Astral Drift — a survey of the Veil Reach.** Top-down 2D canvas space
exploration, no libraries, no network, no build step. One seeded sector:
9 named planets (ringed, mooned, each with its own resource), 5 unmapped
anomalies, 3 ice comets, 2 orbiting asteroid belts, a drifting solar-flare
front, nebulae + 900 stars — all a pure function of seed 1.

- **Fuel is the budget**: thrust burns it, drift is free, gravity wells tug.
  Every burn is a route decision; the far anomalies pay the most.
- **Scan to discover**: hold E near a planet/anomaly, the scan ring fills
  (2.2 s), a full scan charts it, pays survey + cargo, writes a log line.
- **Refuel in the field**: dock at Meridian Gate (30/s) or scoop comet ice.
- **Hazards**: asteroid belts dent the hull (−14), flare fronts burn it
  (−6/s), the 6:00 clock never stops.
- **Win**: chart all 5 anomalies and dock home. Score = survey + discoveries
  + return 500 + fuel×4 + time×3.
- **Deterministic**: mulberry32 seed + fixed 60 Hz step. `?shot=start|play|
  end&seed=1` stages the screenshots with the same autopilot that flies
  the verification run — no hand-posed frames.

## Controls

W / ↑ thrust · A D / ← → steer · E (hold) scan · S / ↓ retro brake ·
P / Esc pause · M mute · R restart · Enter launch / fly again · mouse hold
also thrusts. WebAudio synth bleeps (no audio files); silent until first
gesture; screenshot staging never enables audio.

## Files (one job each)

- `game/index.html` — page shell, 1280×720 canvas
- `game/src/config.js` — tuning, names, resources
- `game/src/random.js` — mulberry32 + value noise (no Math.random anywhere)
- `game/src/world.js` — sector generation + moving parts (belts, comets, flare)
- `game/src/ship.js` — Newtonian drift physics, docking, scooping, damage
- `game/src/scan.js` — scanning, discoveries, log
- `game/src/input.js` — keyboard + mouse
- `game/src/sound.js` — WebAudio synth effects
- `game/src/autopilot.js` — velocity-controller steering (legs: fly/scan/dock/wait)
- `game/src/shots.js` — `?shot=` staging (start/play/end)
- `game/src/render.js` — all canvas drawing: sector, HUD, minimap, 3 screens
- `game/src/main.js` — state machine, fixed-step loop, win/lose rules
- `main.ts` — copies game/ + screenshots/ to /output, writes dossier.json
- `vendor/makefun-game.ts` — kit copy, byte-identical (sha256 dc671875…)
- `serve.ts`, `LICENSE` (MIT), `shots.json`, `README.md` (3 make.fun badges)

## Verification evidence (4 Des 2026, ~19:40 WIB, `verify.mjs`, Node CDP)

- **Real keyboard playthrough**: Enter launches; W 3 s + steer + brake →
  ship moved (0,150)→(0,−1346), fuel 100→74.5, hull 100, clock running;
  P pauses and resumes.
- **Autopilot end-to-end (same code as the screenshots)**: 5/5 anomalies
  charted, docked home, debrief WON, survey 540, score 2144, fuel 48,
  time 34 s left. Route refuels at Meridian Gate between anomalies.
- **Cover determinism**: `?shot=play&seed=1` twice → identical state
  (ship 727,−4, fuel 94.13, survey 40, score 100).
- **Console errors: 0. External requests: 0** (84 requests, all file://).
- **Dossier deterministic ×2** (byte-identical): 291,120 bytes, sha256
  `f2d9a8fafce416fd1d0451bcc1a4a0ebd877b28b4c8ba7ad5fe954e0592e862a`
  (cap 1.5 MiB).
- **Gate caps**: game/ 63,828 bytes / 12 files (cap 48 MiB / 993),
  index.html 960 B (cap 1 MiB), 3 screenshots JPEG 1280×720,
  44,126–63,514 bytes (cap 256 KiB, long ≤1280, short ≥480).
- **Screenshots seen by eye**: cover = title + how-to card + HUD + station;
  play = ringed planet Ivo mid-scan (73% ring + beam + "HOLD E — SCANNING
  IVO"), comet + asteroid in frame; end = SURVEY COMPLETE + score card
  (survey 540, anomalies 5/5, fuel 48, time 34 s) + discoveries list.
- **No `Math.random` / `Date.now` / `fetch` / `eval` / `localStorage`** in
  game code (grep-verified); no network references of any kind.
- **Kit check**: `node cli/makefun.mjs check --kit <kit> --repo <repo>`
  (4 Des 2026, ~19:20 WIB): **4 passed** — competition_open (open until
  7 Des 12:00 UTC), snapshot (22 files, 310,319 bytes), license_osi (MIT),
  entrypoint (main.ts, node22). **1 failed** — transcripts_present (no
  --transcripts given; the bundle is the owner side chat's submit step, not
  a build defect). **5 at-submission** — repo_public, repo_owner,
  repo_created_after_open, commit_in_repo, duplicate_snapshot (all need the
  GitHub repo + push, owner chat's step). Note: with no transcripts the
  authorship score reads 0/1607 counted lines; the bundle from the build
  session is what credits them. 182 main.ts lines + serve.ts matched the
  kit starter and are left out of the counted lines, as the kit intends.

## Fixes made during the build (lessons for the next game)

1. Staged shots must freeze the live loop after staging, or the frame
   drifts with wall-clock frames and determinism fails.
2. A scan beam/ring must render from the sim's own scanning flag, not
   from raw keyboard input — staged runs have no keys down.
3. Speed-magnitude steering orbits its target forever: steer on the
   velocity error (closing speed + tangential), brake on overshoot.
4. Dock legs must cruise fast and slow only near the station; a slow
   cruise cap makes the approach take 140 s and burns the tank dry.
5. A station wait must count down only once the ship is actually slow —
   otherwise the wait burns braking fuel instead of refuelling.

## Dossier quality

- Dossier 291,120 bytes (19% of the 1.5 MiB cap); text cap 163,840 bytes
  holds all 12 source files whole (no truncation — check dossier.json
  "left out" line: none).
- Judge view: cover on top + 2 shots beneath, source outline with 12
  files, each named for its one job (config/random/world/ship/scan/input/
  sound/autopilot/shots/render/main).
