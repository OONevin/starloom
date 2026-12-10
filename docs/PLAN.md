# Starloom: Development Plan

Written by the development agent. Status is updated in each session (see `docs/AI_PROVENANCE.md`).

## Architecture
```
index.html, styles.css      static shell, DOM overlay for menus and HUD
src/core/                   pure, deterministic game logic (no DOM)
  vec.js                    small 2D vector helpers
  physics.js                softened gravity, fixed-step integrator, trajectory preview
  aim.js                    drag → launch velocity mapping, keyboard aim
  level.js                  level validation and normalisation
  game.js                   game state machine (aiming → flight → won/lost), lighting, threads, events
  scoring.js                chain score, launch bonus, rating
  rng.js                    seeded PRNG (mulberry32)
  progress.js               saved progress with injectable storage
src/levels/levels.js        level data (24 levels: campaign plus chapter 2 in pack.js)
src/core/weave.js           weave stars along designed throws; witness replay
src/core/daily.js           seeded Daily Loom
src/render/                 Canvas 2D renderer, particles, background
src/input/                  pointer (mouse+touch) and keyboard input
src/audio/                  Web Audio synthesis
src/ui/                     DOM overlay screens
src/main.js                 wiring and main loop (fixed-step simulation, rAF rendering)
tests/                      Vitest unit and integration tests, level solver
scripts/                    static dev server, headless browser smoke check
```
Rendering, input and audio only read the game state and the event list that `game.js` emits. All gameplay decisions are made in `src/core`.

## Milestones
| # | Milestone | Status |
| --- | --- | --- |
| M0 | PRD and plan | done (session 1) |
| M1 | Core physics, lighting, scoring, state machine + unit tests | done (session 1) |
| M2 | Canvas renderer, pointer + keyboard input, procedural audio | done (session 1) |
| M3 | Levels: 4 of 12 shipped, solver-verified; Daily Loom | done: 12 levels and Daily Loom (session 2) |
| M4 | Polish: particles, trail, threads, screens, saved progress | done (sessions 1–2) |
| M5 | Mobile polish (390×844, touch) | done in emulation: portrait world fills 97% of a 390-wide phone; rotated on landscape (session 2); real-device test pending |
| M6 | Independent review agent pass and fix round | review done (session 3, `docs/REVIEW_FINDINGS.md`); fix round done (session 4, `docs/REVIEW_RESPONSE.md`) |
| M7 | Evidence: README, coverage, provenance, CI, GitHub Pages | done: published at https://oonevin.github.io/starloom/ (public repo OONevin/starloom, Pages from GitHub Actions) |
| M8 | Installable PWA and Capacitor Android shell | done (session 7): manifest, icons, versioned offline worker under `/starloom/`, pause/resume, safe area; Android project `io.github.oonevin.starloom`. No store account. |
| M9 | Level pack 13–24 (moons and needles) | done (session 8): solver-checked par, level select fits 24 tiles, cache `starloom-v2`. |

## Test strategy
- Unit tests for every module in `src/core` (physics determinism, gravity direction, collisions, link detection, scoring, state transitions, restart reset, storage failures).
- Level tests: schema validation of every level and a brute-force solver (`tests/solver.js`) proving each level is winnable within its launch limit and at par.
- Integration test: scripted throws through a full level with the real game object.
- Headless browser smoke check (`scripts/smoke.py`, Playwright + Chrome): loads the page, plays a solved throw, watches for console errors, checks the 390×844 fit, and captures screenshots.
- Coverage with `@vitest/coverage-v8`; target ≥ 90 % lines on `src/core` and `src/levels`. The report is written to `docs/coverage-report/`.
