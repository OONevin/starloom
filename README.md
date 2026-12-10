# Starloom

**Slingshot physics as a threading puzzle.** Drag back to fling a shuttle of light through a field of stars. Gravity bends every throw; every star you graze lights up and is threaded to the one before it. Thread them all before your launches run out.

Browser game, plain HTML5 Canvas 2D and JavaScript modules, no runtime dependencies, no network calls, no third-party assets (art is drawn in code, sound is synthesised with Web Audio).

Built for the PWR Global Build Challenge, Season 1. **Play online: https://oonevin.github.io/starloom/** **All code, tests, scripts and documents in this repository were written by an AI development agent** (see [docs/AI_PROVENANCE.md](docs/AI_PROVENANCE.md)).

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
| Mouse or touch: drag back from anywhere, release | Throw (the band shows direction and power; dots preview the first second) |
| ← → / ↑ ↓, Space | Keyboard aim, power, throw. Hold Shift for fine adjustment (a fifth of the speed). The first arrow key or Space press shows the aim; Space then throws |
| R | Restart level |
| M | Mute |
| Esc | Level select |

## What's in the game
- **24 levels** (par 1, 2 and 3). The first 12 teach giants (pull, solid core), voids (push, solid core), hard throws, soft throws, and multi-throw plans. Levels 13–24 add moons (pull, and you can fly through them) and needles (no pull; a touch ends the throw), with two easier breaths along the way.
- **Daily Loom**: one seeded puzzle per local calendar day, the same for every player, with a copyable result (no links, no tracking).
- Local best scores and ratings (localStorage), mute setting, progressive unlocks.
- Portrait play area (600 × 960 world units). Phones show it upright; landscape screens show it rotated so it fills the screen.

## Play online, deployment and CI
`.github/workflows/ci.yml` runs `npm ci`, the tests with coverage and the build on every push and pull request. `.github/workflows/pages.yml` tests, builds `_site` (the game, its manifest, icons and service worker, all relative paths, plus `.nojekyll`) and deploys it to GitHub Pages from `main`. The game is **published** at **https://oonevin.github.io/starloom/** (GitHub Pages, deployed by `pages.yml` from `main`).

```sh
npm run build      # writes _site/ and checks that every path is relative
npm run preview    # builds _site/ and serves it at http://localhost:8080
```

## Install on a phone

The same site is an installable web app. Nothing here creates a store account.

### Home screen (no store)

Open **https://oonevin.github.io/starloom/** once while online.

- **Android (Chrome):** menu → **Install app** or **Add to Home screen**. The icon is Starloom and the game opens full screen, portrait or landscape.
- **iPhone (Safari):** Share → **Add to Home Screen**. The status bar is dark and the page uses the safe area around the notch.

After that first load the service worker keeps the game, its script and its icons in a versioned cache (`starloom-v1`), so it opens offline. A later visit while online refreshes the cache. Mute and best scores stay in `localStorage` on the device.

### Android package

The `android/` project is a Capacitor 8 shell around the same `_site` build. Application id: `io.github.oonevin.starloom`. Capacitor 8 is the latest major that runs on this repo's Node 22; Capacitor 9 needs Node 24. You need JDK 21 and an Android SDK (`ANDROID_HOME` or `ANDROID_SDK_ROOT`).

```sh
npm install
npm run android:apk    # debug APK: android/app/build/outputs/apk/debug/app-debug.apk
```

The debug APK is signed with the Android debug key and can be sideloaded. It is not what you upload to Play.

A Play App Bundle needs a signing key you create and keep. The keystore is never committed.

```sh
export STARLOOM_KEYSTORE=/path/to/starloom.keystore
export STARLOOM_KEYSTORE_PASSWORD=...
export STARLOOM_KEY_ALIAS=starloom
export STARLOOM_KEY_PASSWORD=...
npm run android:aab    # release AAB: android/app/build/outputs/bundle/release/app-release.aab
```

`keytool -genkeypair -v -keystore starloom.keystore -alias starloom -keyalg RSA -keysize 2048 -validity 10000` creates a key. Play App Signing can hold the app signing key; you still need an upload key. Listing copy and the publish checklist are in [docs/STORE_LISTING.md](docs/STORE_LISTING.md).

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
- **Smoke playtest** (`scripts/smoke.py`): plays all 24 levels and today's Daily Loom in headless Chrome with real mouse drags, plays a throw by touch on a 390 × 844 phone, and checks console errors, horizontal scroll and restart. Report and screenshots: `docs/smoke/`.
- **PWA and mobile shell**: the service-worker scope (including a `/starloom/` base path), the installable manifest, generated icons, pause/resume, safe-area insets and the Capacitor bridge hooks. Latest run on this branch: 438 tests. Coverage of `src/`: lines 95.97%, statements 95.66%, branches 91.76%, functions 95.01%.
- **Coverage**: `docs/coverage-report/index.html`. `src/main.js` (wiring and the frame loop) is exercised by the DOM flow tests and the smoke playtest.

## How it was built
- `docs/PRD.md`: product requirements. `docs/PLAN.md`: architecture, milestones, test strategy.
- `docs/AI_PROVENANCE.md`: which agent wrote what, session by session. Every commit carries `AI-Agent:` and `Role:` trailers.
- Levels were laid out by `scripts/design-levels.mjs` from the specs in `scripts/level-specs.mjs`: it weaves stars along designed throws, then keeps a layout only if the solver agrees on par, difficulty and the power rule.
- Independent AI review: [`docs/REVIEW_FINDINGS.md`](docs/REVIEW_FINDINGS.md) (20 findings, 0 blockers, 2 major). How each was handled: [`docs/REVIEW_RESPONSE.md`](docs/REVIEW_RESPONSE.md).

## Known limitations
- Difficulty is measured by random-throw win chance, not by human playtesting; the real curve for people may differ.
- The solver samples launches every 2° and 0.04 power, so a slightly better throw than "par" could exist between samples.
- Fun has not been judged by people yet. Phone layout is checked in an emulated 390 × 844 touch screen and by the unit tests; it has not been installed on a physical handset in this session.
- The installed PWA and the Android shell allow both portrait and landscape. The playfield is a portrait world that rotates to fill a landscape screen. Locking the app to portrait would be a product change.
- Offline play uses the versioned cache `starloom-v1`. Bump that name in `src/pwa/cache.js` and regenerate `sw.js` (`npm run sw`) when a release should drop every previously cached URL at once. An online visit still refreshes files the worker can fetch.
- Rotating the play area on landscape screens means the same level looks different on a phone and a laptop (pad at the bottom vs. on the left).
- Daily Loom difficulty varies from day to day; its par is the number of throws it was built from, which the best players may beat. Most days need two or more throws (37 of 120 test days are par 1), and par-1 days are rejected if more than 3% of sampled throws would win them.
- The Daily Loom is one puzzle per **local** calendar date, so players in different time zones can have different puzzles at the same moment. Layouts are simulated with `Math.sin`/`Math.cos`; sameness across JavaScript engines has not been tested (only Chromium).
- Sound needs a first tap or key press (browser autoplay rules). No volume setting.
- No online leaderboard (by design: the game makes no network requests).

## Licence
MIT, see [LICENSE](LICENSE).
