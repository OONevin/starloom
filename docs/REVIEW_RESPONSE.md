# Response to the independent review

The independent review (`docs/REVIEW_FINDINGS.md`, commit `f5703e9`, reviewing `72ba72a`) found 20 items: 0 blockers, 2 major, 11 minor, 7 nits. This file says how the development agent handled each one. Every fix is an AI-authored commit with the `AI-Agent` / `Role: development` trailers.

| ID | Severity | Finding | Status | Commit(s) |
| --- | --- | --- | --- | --- |
| R-01 | major | Level select clipped on landscape phones | **Fixed**: screens scroll, compact layout for short screens; smoke checks 844×390 and 568×320 | `951b3cc`, `c108fa1` |
| R-02 | major | No playable deployment | **Fixed (prepared locally; published only after the entrant approved the public repository)**: `ci.yml` and `pages.yml` workflows, `scripts/build.mjs` builds `_site` with only the game files and checks relative paths; smoke can test the built folder (`--site`) or a live URL (`SMOKE_URL`) | `81b3930` |
| R-03 | minor | Levels → Back after a win/loss leaves a bare board | **Fixed**: Back re-shows the result panel | `c978a12` |
| R-04 | minor | Daily Loom only on the title | **Fixed**: Daily tile (new / done today) and Title button on the level select | `c108fa1` |
| R-05 | minor | Daily Loom mostly easy | **Fixed**: 30/45/25 % mix of par 1/2/3 days, 4–9 stars, solver rejects par-1 days winnable by more than 3 % of sampled throws and par-2/3 days with a cheaper solution. Over 120 days: 37 par-1, 67 par-2, 16 par-3, no fallbacks | `dd2c602` |
| R-06 | minor | Little feedback on a miss | **Fixed**: dashed ghost of the last throw's path with an end mark until the next launch; aim preview 1.0 s (was 0.5 s), fading with distance | `c8d71e4` |
| R-07 | minor | Preview stops at star cores | **Fixed**: preview stops only at giants and voids | `a74d0b3` |
| R-08 | minor | `src/main.js` 0 % coverage | **Fixed (tests, no refactor)**: `tests/main-flow.test.js` runs the real `index.html` and `main.js` in happy-dom; 7 of its 12 original tests failed on the old `main.js` | `c978a12`, `c108fa1` |
| R-09 | minor | Reduced motion half-honoured | **Fixed**: `prefers-reduced-motion` read in `main.js`; no shake, about a third of the particles, no drifting dashes/pulses/twinkle, CSS transitions and animations off. The suggested in-game toggle was not added; only the system setting is honoured | `8717bf8` |
| R-10 | minor | Target ring faint | **Fixed**: ring 1.5 px, alpha 0.45–0.55 (was 1.2 px, 0.16–0.26). The optional "brighten when the preview passes" was not added | `8717bf8` |
| R-11 | minor | Keyboard rough edges | **Fixed**: Play focused on the title at startup, Shift = fine aim (×0.2), miss toast (live region) says stars lit and launches left | `20db76e` |
| R-12 | minor | Node version in README wrong | **Fixed**: README says Node 22.12+ for tests; `engines` field | `81b3930`, `1cdfd4a` |
| R-13 | minor | HUD title truncated on phone; result panel covers constellation | **Fixed (CSS)**: level number hidden on narrow screens so the full name shows; result panel docked to the bottom on portrait phones | `33ba7fe` |
| R-14 | nit | Documents drifted from code | **Fixed**: README, PLAN (M6/M7), PRD §4 and §7, provenance Agents table | `1cdfd4a` |
| R-15 | nit | `?test` hook ships | **Fixed by documentation**: README section "Test-only hook" | `1cdfd4a` |
| R-16 | nit | Dev server on all interfaces, whole repo | **Fixed**: 127.0.0.1 only, serves only `index.html`, `styles.css`, `src/` | `81b3930` |
| R-17 | nit | Daily date label stale; per time zone | **Fixed**: label refreshed on `visibilitychange` and on showing the title; wording says "same local date". Cross-browser sameness remains untested (only Chromium available) and is disclosed in the README | `c108fa1`, `1cdfd4a` |
| R-18 | nit | Gradient cost, about 4× headroom | **Deferred**: no measured problem on desktop; sprite caching is a later optimisation | none |
| R-19 | nit | Enter during win pause skips panel | **Fixed** | `c978a12` |
| R-20 | nit | HUD buttons 40 px | **Fixed (CSS)**: 44 px, restart set 8 px further from mute | `33ba7fe` |

Summary: 19 fixed, 1 deferred (R-18), 0 won't-fix. R-02's deployment was prepared locally and is published only after the entrant approved the public repository.

## Re-review (`docs/review/RE_REVIEW.md`, commit `8a0543c`)

The re-review verified 17 of the 20 earlier findings fixed, called R-05 and R-14 partial, left R-18 deferred, and added 6 new findings (N-01 to N-06). How the development agent handled them:

| ID | Severity | Finding | Status | Commit(s) |
| --- | --- | --- | --- | --- |
| N-01 | minor | Level select runs off the bottom of 360×640, 390×667, 1280×720, 1366×768 | **Fixed**: three columns of compact tiles on screens 521–860 px tall; all tiles, Back and Title fit without scrolling (headless Chrome). The smoke test checks 7 viewport sizes | `0bf9481` |
| N-02 | minor | Docs still say unpublished; no live URL; "first half second"; stale provenance note | **Fixed**: README links https://oonevin.github.io/starloom/ and says published; preview is "the first second"; PLAN M7 published; provenance session 3 note marked "since corrected" | `5d64bab` |
| N-03 (R-05) | nit | Daily solver check coarser than the claim (2027-05-05 par 3 solvable in 2) | **Fixed by regeneration**: the generator adds a pooled pass over three grids down to 1° × 0.02 power and rejects layouts solvable below par; 2027-05-05 is now par 2. `scripts/check-daily.mjs` checks every day of 365: 0 below par, no fallbacks. Limit: solutions between the 1° × 0.02 samples are not ruled out (a 0.5° × 0.01 run was not completed) | `67de85a` |
| N-04 | nit | Level numbers hidden at 568×320 | **Fixed**: the "Level N" label stays, beside the name | `0bf9481` |
| N-05 | nit | Level-select Back/Title 42 px on landscape phones | **Fixed**: at least 44 px | `0bf9481` |
| N-06 | nit | "every level in this preview" on the last result | **Fixed**: "That is every level." | `5d64bab` |
| R-14 | nit | Doc drift | **Fixed** (the new drift is N-02, fixed above) | `1cdfd4a`, `5d64bab` |
| R-18 | nit | Gradient cost | **Deferred** (unchanged) | none |
