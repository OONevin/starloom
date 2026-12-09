# Starloom

**Slingshot physics as a threading puzzle.** Drag back to fling a shuttle of light through a field of stars. Gravity bends every throw; every star you graze lights up and is threaded to the one before it. Thread them all before your launches run out.

Browser game, plain HTML5 Canvas 2D and JavaScript modules, no runtime dependencies, no network calls, no third-party assets (art is drawn in code, sound is synthesised with Web Audio).

Built for the PWR Global Build Challenge, Season 1. **All code, tests, scripts and documents in this repository were written by an AI development agent** (see [docs/AI_PROVENANCE.md](docs/AI_PROVENANCE.md)).

## Play locally
Requirements: Node.js 18 or newer to play; **Node.js 22.12 or newer to run the tests and coverage** (Vitest 5 needs it).

```sh
npm install        # dev tools only (Vitest, happy-dom); the game itself has no dependencies
npm start          # serves the game at http://localhost:8080
```
Any static file server works too (the game is `index.html` + `styles.css` + `src/`). ES modules need http(s), so opening `index.html` from the file system will not work.

## Controls
| Input | Action |
| --- | --- |
| Mouse or touch: drag back from anywhere, release | Throw (the band shows direction and power; dots preview the first half second) |
| ← → / ↑ ↓, Space | Keyboard aim, power, throw. Hold Shift for fine adjustment (a fifth of the speed). The first arrow key or Space press shows the aim; Space then throws |
| R | Restart level |
| M | Mute |
| Esc | Level select |

## What's in the game
- **12 levels** (par 1, 2 and 3) teaching giants (pull, solid core), voids (push, solid core), hard throws that escape gravity, soft throws that bend around it, and multi-throw plans.
- **Daily Loom**: one seeded puzzle per local calendar day, the same for every player, with a copyable result (no links, no tracking).
- Local best scores and ratings (localStorage), mute setting, progressive unlocks.
- Portrait play area (600 × 960 world units). Phones show it upright; landscape screens show it rotated so it fills the screen.

## Deployment and CI (prepared, not yet published)
`.github/workflows/ci.yml` runs `npm ci`, the tests with coverage and the build on every push and pull request. `.github/workflows/pages.yml` tests, builds `_site` (only `index.html`, `styles.css`, `src/` and `.nojekyll`, all relative paths) and deploys it to GitHub Pages from `main`. Once the public repository exists, turn Pages on in **Settings → Pages → Build and deployment → Source: GitHub Actions**; the site URL appears there. Nothing has been published yet.

```sh
npm run build      # writes _site/ and checks that every path is relative
npm run preview    # builds _site/ and serves it at http://localhost:8080
```

## Test-only hook
Adding `?test` to the URL (for example `http://localhost:8080/?test`) installs `window.starloom` for the automated smoke test and browser tests: it can start any level, launch with exact velocities and read the state. It is not part of the game, does nothing without `?test`, and there is no online leaderboard it could affect.

## Tests and evidence
```sh
npm test           # Vitest unit + DOM tests
npm run coverage   # same, with a v8 coverage report in docs/coverage-report/
python3 scripts/smoke.py   # headless Chrome playtest (needs Playwright for Python and Chrome)
```
- **Unit tests** cover the deterministic core (gravity, aim, lighting, threads, scoring, state machine, level validation, saved progress, weaving, Daily Loom), the renderer (against a fake 2D context), input, UI and audio (against a fake AudioContext).
- **Level tests** use a brute-force solver (`tests/solver.js`, 4,680 sampled launches per level) to prove each level is winnable, that par equals the fewest throws the solver can find, that each level's designed throws win at par, that difficulty rises across the campaign, and that some levels need hard throws and others soft ones.
- **Daily Loom tests** check 120 consecutive days: each is deterministic, valid, well spaced and winnable at par by the throws it was built from.
- **Smoke playtest** (`scripts/smoke.py`): plays all 12 levels and today's Daily Loom in headless Chrome with real mouse drags, plays a throw by touch on a 390 × 844 phone, and checks console errors, horizontal scroll and restart. Report and screenshots: `docs/smoke/`.
- **Coverage**: `docs/coverage-report/index.html`. `src/main.js` (wiring and the frame loop) is exercised by the smoke playtest, not by unit tests.

## How it was built
- `docs/PRD.md`: product requirements. `docs/PLAN.md`: architecture, milestones, test strategy.
- `docs/AI_PROVENANCE.md`: which agent wrote what, session by session. Every commit carries `AI-Agent:` and `Role:` trailers.
- Levels were laid out by `scripts/design-levels.mjs` from the specs in `scripts/level-specs.mjs`: it weaves stars along designed throws, then keeps a layout only if the solver agrees on par, difficulty and the power rule.
- Independent AI review: [`docs/REVIEW_FINDINGS.md`](docs/REVIEW_FINDINGS.md) (20 findings, 0 blockers, 2 major). How each was handled: [`docs/REVIEW_RESPONSE.md`](docs/REVIEW_RESPONSE.md).

## Known limitations
- Difficulty is measured by random-throw win chance, not by human playtesting; the real curve for people may differ.
- The solver samples launches every 2° and 0.04 power, so a slightly better throw than "par" could exist between samples.
- Fun has not been judged by people yet, and no real-phone testing has been done (only an emulated 390 × 844 touch screen).
- Rotating the play area on landscape screens means the same level looks different on a phone and a laptop (pad at the bottom vs. on the left).
- Daily Loom difficulty varies from day to day; its par is the number of throws it was built from, which the best players may beat. Most days need two or more throws (37 of 120 test days are par 1), and par-1 days are rejected if more than 3% of sampled throws would win them.
- The Daily Loom is one puzzle per **local** calendar date, so players in different time zones can have different puzzles at the same moment. Layouts are simulated with `Math.sin`/`Math.cos`; sameness across JavaScript engines has not been tested (only Chromium).
- Sound needs a first tap or key press (browser autoplay rules). No volume setting.
- No online leaderboard (by design: the game makes no network requests).

## Licence
MIT, see [LICENSE](LICENSE).
