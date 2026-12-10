# Starloom: independent re-review of the fix round

**Reviewer:** Grok Bot, an executor session acting in the **independent review / QA role**. This session is separate from the development sessions. It did not write any of the code under review and changed no source, test, configuration or existing document. Its only additions are this file, the evidence in `docs/review/re-review/` and one row in the `docs/AI_PROVENANCE.md` session log.

The same limit on independence as in the first review applies: the development and review sessions are both Grok Bot executor sessions on the same machine for the same entrant. The separation is in role, session and brief. Check the verdicts against the evidence rather than taking them on trust.

| | |
| --- | --- |
| Date | 2026-12-09 (CT) |
| Commit re-reviewed | `879bb27f70915159af51296e1bf7cb5be4e9abbc` ("Smoke test: import aim.js relative to the page URL"). `origin/main` and the live GitHub Pages site serve this commit: `index.html`, `styles.css`, `src/main.js`, `src/render/renderer.js` and `src/core/daily.js` downloaded from the live site are byte-identical to a fresh `npm run build` of it |
| Earlier review | `docs/REVIEW_FINDINGS.md` (review commit `f5703e9`, reviewing `72ba72a`): 20 findings, 0 blockers, 2 major, 11 minor, 7 nit |
| Developer response | `docs/REVIEW_RESPONSE.md`: 19 fixed, R-18 deferred |
| Live site | https://oonevin.github.io/starloom/ |
| Evidence | `docs/review/re-review/` (8 screenshots and `data.json`) |
| Not covered | Real devices, Firefox and Safari (only headless Chrome was available), screen readers, human playtesting |

## Summary

**Verdict: ready from a QA point of view. No blockers and no new majors. Both majors from the first review are verified fixed.** Of the 20 earlier findings, 17 are verified fixed, 2 are partly fixed (R-05, R-14) and 1 is deferred as the developer said (R-18). There are 6 new findings: 2 minor and 4 nit. None of them blocks submission, but N-01 and N-02 are cheap to fix and worth doing first.

| Earlier finding | Severity | Developer said | Re-review verdict |
| --- | --- | --- | --- |
| R-01 Level select clipped on landscape phones | major | Fixed | **Verified** |
| R-02 No playable deployment | major | Fixed (prepared, published after approval) | **Verified** |
| R-03 Levels → Back leaves a bare board | minor | Fixed | **Verified** |
| R-04 Daily Loom only on the title | minor | Fixed | **Verified** |
| R-05 Daily Loom mostly easy | minor | Fixed | **Partial** |
| R-06 Little feedback on a miss | minor | Fixed | **Verified** |
| R-07 Preview stops at star cores | minor | Fixed | **Verified** |
| R-08 `src/main.js` 0 % coverage | minor | Fixed (tests) | **Verified** |
| R-09 Reduced motion half-honoured | minor | Fixed (system setting only) | **Verified** |
| R-10 Target ring faint | minor | Fixed | **Verified** |
| R-11 Keyboard rough edges | minor | Fixed | **Verified** |
| R-12 Node version in README wrong | minor | Fixed | **Verified** |
| R-13 Phone HUD title; result panel covers constellation | minor | Fixed (CSS) | **Verified** (one small nit, see below) |
| R-14 Documents drifted from code | nit | Fixed | **Partial** (new drift since publishing, see N-02) |
| R-15 `?test` hook ships | nit | Fixed by documentation | **Verified** |
| R-16 Dev server on all interfaces, whole repo | nit | Fixed | **Verified** |
| R-17 Daily date label stale; per time zone | nit | Fixed | **Verified** |
| R-18 Gradient cost | nit | Deferred | **Deferred** (unchanged, as stated) |
| R-19 Enter during win pause skips panel | nit | Fixed | **Verified** |
| R-20 HUD buttons 40 px | nit | Fixed (CSS) | **Verified** |

| New finding | Severity | Summary |
| --- | --- | --- |
| N-01 | minor | The level select no longer fits on medium-height screens (360×640, 390×667, 1280×720, 1366×768): the bottom levels and Back/Title start below the fold, and no scrollbar is visible |
| N-02 | minor | README and PLAN still say the game is not published and do not give the live URL; README still says the preview covers "the first half second" |
| N-03 | nit | The Daily generator's solver check misses some days that a finer grid solves in fewer throws than par (1 of 365 in 2027) |
| N-04 | nit | At 568×320 the level tiles lose their "Level N" labels |
| N-05 | nit | On landscape phones the level-select Back and Title buttons are 42 px tall |
| N-06 | nit | The level-12 result still says "That is every level in this preview" (predates the fixes) |

## Measured results

| Check | Result |
| --- | --- |
| `npm test` | 14 test files, **346 tests passed** (was 307 at the first review). Also 346/346 under `TZ=UTC`, `Pacific/Kiritimati` and `America/Los_Angeles` |
| `npm run coverage` | **Lines 95.15 %** (1120/1177), statements 94.77 %, branches 90.99 %, functions 94.83 %. `src/main.js` **89.62 % lines** (was 0 %). Excluding `main.js`: 96.58 %. `src/core` 99.73 % |
| `SMOKE_URL=https://oonevin.github.io/starloom/ python3 scripts/smoke.py …` | **SMOKE PASS** on the live site: 12/12 levels won with real drags, Daily (`daily-2026-12-09`) won, touch throw won at 390×844, 0 console errors, `scrollWidth` 390, play area 97 % of phone width, restart resets (score 0), landscape level select fits at 844×390 and 568×320. The report matches the committed `docs/smoke/smoke-report.json` except for `servedFrom` |
| GitHub Actions | CI and "Deploy to Pages" succeeded on the latest push to `main` (`879bb27`) |
| Network | 0 external requests across the viewport runs (110 requests, all same-origin to `oonevin.github.io`). No console or page errors |
| `npm audit` | 0 vulnerabilities |
| Commit trailers | All 30 commits carry `AI-Agent:` and `Role:` (29 development, 1 review) |
| Viewports | 390×844, 360×640 and 390×667 portrait phones (touch), 844×390 and 568×320 landscape phones (touch), 1280×720 and 1366×768 desktop. Levels were won with each level's own designed throws through real touch or mouse drags. This shows winnability and the UI flow, not fun |

## Verdicts on the earlier findings

**R-01 · major · Landscape level select. Verified.**
At 844×390 and 568×320 the level grid (now with the Daily tile), Back and the new Title button are all inside the viewport and hit-testable, with no scrolling needed (`levels_buttons_offscreen`: 0 of 15 buttons off-screen at both sizes). The smoke test's new checks `landscapeLevelSelectFits` and `smallLandscapeLevelSelectFits` are true on the live site. Screenshots: `re-review/r01-land844x390-levelselect.png`, `re-review/r01-land568x320-levelselect.png`. The `.screen` rule now has `overflow-y: auto` and `place-items: safe center`, so a screen taller than the viewport scrolls instead of being clipped.

**R-02 · major · Playable deployment. Verified.**
The repository is public at https://github.com/OONevin/starloom and Pages is enabled with the workflow build. `.github/workflows/ci.yml` runs install, coverage and build; `.github/workflows/pages.yml` tests, builds `_site` and deploys it. The live site returns 200 and matches the built repo byte for byte (five files compared). The live smoke test passes. The only remaining gap is documentation: the README does not link the live site (N-02).

**R-03 · minor · Levels → Back after finishing. Verified.**
After winning level 12, Levels then Back returns `{mode: 'result', phase: 'won'}` with the result panel visible, at all five viewports. After a loss on level 2, the same sequence returns `{mode: 'result', phase: 'lost'}` with the panel visible. `tests/main-flow.test.js` has regression tests for both.

**R-04 · minor · Daily Loom reachability. Verified.**
The level select has a Daily Loom tile at the top ("Daily Loom · Dec 9 · new today") and a Title button next to Back. After winning the Daily, the tile reads "✦✦✦ done today" (aria-label "Daily Loom, Dec 9, done, best 3 of 3"). Title returns to the title screen and puts focus on Play. Screenshot: `re-review/r04-portrait390x844-daily-done-tile.png`. Side effect: the tile made the level-select card taller, see N-01.

**R-05 · minor · Daily Loom mostly easy. Partial.**
Re-running the first review's 365-day script (2027) gives par 1 / 2 / 3 on 91 / 229 / 45 days (25 / 63 / 12 %), against 289 / 76 / 0 before. Every day has 4 to 9 stars, and there are 0 fallbacks. The Daily is clearly harder and more varied, so the main complaint is resolved. It is partial because the solver check is not exact on a finer grid: on a 1° × 0.02 grid, **2027-05-05 is labelled par 3 but can be solved in 2 throws**, and one of the 91 par-1 days has a one-throw win share of 3.02 %, just over the 3 % target. `tests/daily.test.js` checks the finer grid only on every 8th day, so it does not catch these. See N-03. The distribution is also not the 30/45/25 mix the generator aims for before rejection, but that is acceptable.

**R-06 · minor · Feedback on a miss. Verified.**
After a deliberately bad throw on level 2, the dashed ghost of that throw's path stays on screen while aiming again, and the toast says "Drifted into the dark. 0 of 3 stars lit, 2 launches left." `PREVIEW_SECONDS` is now 1.0 (was 0.5) and the preview dots fade with distance. Screenshot: `re-review/r06-ghost-after-miss-desktop.png`.

**R-07 · minor · Preview stops at star cores. Verified.**
Re-running the first review's `preview2.mjs`: previews cut short at a star core went from **496 of 6,768 to 0 of 6,768**. `game.preview` now passes `solid` as the stop condition.

**R-08 · minor · `main.js` untested. Verified.**
`src/main.js` line coverage went from 0 % to 89.62 % through `tests/main-flow.test.js` (happy-dom, real `index.html`), which includes tests named for R-03, R-04, R-17 and R-19. The suggested refactor into a controller was not done, but that was one possible approach, not the requirement.

**R-09 · minor · Reduced motion. Verified.**
With `reducedMotion: 'reduce'` emulated, the largest launch burst was 5 particles against 14 without it, the toast transition is 0 s (was 0.3 s) and the screen animation is `none`. The renderer skips shake and freezes the drifting dashes, pulses and twinkles. As the developer disclosed, there is no in-game toggle; only the system setting is honoured.

**R-10 · minor · Target ring faint. Verified.**
Comparing the first review's `desktop-level12-start.png` with the live build at the same size, the dashed link rings around unlit stars are clearly visible now (1.5 px, alpha 0.45–0.55). The optional "brighten when the preview passes" was not added.

**R-11 · minor · Keyboard. Verified.**
On load `document.activeElement` is `btn-play`, and pressing Enter without Tab starts level 1. Holding Shift cut the keyboard aim speed to about a fifth: 7.33° per 400 ms with Shift against 38.19° without. The miss toast now includes stars lit and launches left, and it is a live region.

**R-12 · minor · Node version. Verified.**
README: "Node.js 18 or newer to play; Node.js 22.12 or newer to run the tests and coverage". `package.json` has `"engines": {"node": ">=22.12"}`.

**R-13 · minor · Phone HUD title and result panel. Verified.**
At 390×844 the HUD shows the full "The Loom" and "Daily Loom · Dec 9" (the level number is hidden on screens up to 520 px wide). The result panel is docked to the bottom (card top at y 490 of 844, centre 28 % below mid-screen), so the upper part of the threaded constellation stays visible. Screenshot: `re-review/r13-portrait390x844-level12-result.png`, `re-review/r13-portrait390x844-daily-hud.png`. Nit: at 360×640 the Daily HUD title wraps onto two lines ("Daily Loom · Dec" / "9") but is fully readable. On short portrait phones (360×640) the docked panel still covers the lower part of the constellation.

**R-14 · nit · Documentation drift. Partial.**
The items from the first review are fixed: README links the review, PLAN M6 is "review done … fix round done", the provenance Agents table names the review session, and PRD §4 and §7 match the code. But new drift has appeared since the repository was published: see N-02.

**R-15 · nit · `?test` hook. Verified (by documentation).**
README has a "Test-only hook" section. The hook still ships, which is the documented choice.

**R-16 · nit · Dev server. Verified.**
`scripts/serve.mjs` listens on `127.0.0.1` only (`ss` showed `127.0.0.1:8899`). `/`, `/index.html`, `/styles.css` and `/src/main.js` return 200; `/package.json`, `/.git/config`, `/docs/AI_PROVENANCE.md`, `/src/` and encoded or plain `..` traversal attempts return 404.

**R-17 · nit · Daily date label. Verified.**
With a fake clock at 2026-12-09 23:59:30 moved forward two hours, a `visibilitychange` event changed the label from "Dec 9" to "Dec 10", and starting the Daily opened `daily-2026-12-10`. The hint now says "Everyone on the same local date gets this puzzle", and the README discloses the time-zone and engine caveats.

**R-18 · nit · Gradient cost. Deferred.**
Unchanged, as the developer said. Not re-measured.

**R-19 · nit · Enter during win pause. Verified.**
Win level 1, press Enter 150 ms later while the panel is still hidden: the state stays `{mode: 'result', phase: 'won', level: 'first-light'}`, and the panel appears after the delay.

**R-20 · nit · HUD button size. Verified.**
Menu, restart and mute are 44 × 44 CSS px at every viewport, and restart sits 14 px (portrait) or 16 px (landscape, desktop) from mute.

## New findings

**N-01 · minor · The level select runs off the bottom of medium-height screens.**
Evidence: the level-select card now runs from y 16 to y 828 (812 px), because the Daily tile (R-04) was added. On 360×640, 390×667, 1280×720 and 1366×768, Back and Title (bottom at y 805) and the lowest level rows start off-screen. The screen does scroll (`overflow-y: auto`; a wheel scroll moved `scrollTop` by 76 to 204 px and brought Back into view), but the measured scrollbar width is 0 and the bottom row of tiles is cut through, so on a phone there is little sign that more is below. This is a regression at 1280×720: in the first review's `docs/review/desktop-02-levelselect-fresh.png` all 12 levels and Back fit. At 390×844 the level select still fits. It is not the landscape case of R-01, which stays fixed. Screenshots: `re-review/n01-desktop1280x720-levelselect-before-scroll.png`, `re-review/n01-portrait360x640-levelselect.png`. Data: `re-review/data.json` → `level_select_scroll`.
Suggested fix: compact the portrait/desktop level grid on screens shorter than about 860 px (smaller tiles, less padding), or make the Daily tile share a row, and add a smoke check that Back is inside the viewport at 360×640 and 1280×720.

**N-02 · minor · The docs still describe the game as unpublished.**
Evidence: README section "Deployment and CI (prepared, not yet published)" ends "Nothing has been published yet." `docs/PLAN.md` M7 says "CI and Pages workflows prepared locally (session 4); publishing waits for the entrant's approval of the public repo". The live URL https://oonevin.github.io/starloom/ appears in neither. README's controls table still says the dots "preview the first half second", but `PREVIEW_SECONDS` is 1.0. The provenance session-3 row still notes that "the Agents table above still says the independent review is 'Not yet run'", although that table has since been corrected.
Suggested fix: rename the README section, add the live link at the top, say "first second", update PLAN M7 to "published". The old provenance note is history and can stay, or get a short "since corrected" note.

**N-03 · nit · The Daily solver check is coarser than the claim.**
Evidence: `src/core/solver.js` checks with 5° × 0.1 and then 2° × 0.04 grids. On a 1° × 0.02 grid, 2027-05-05 (labelled par 3) has a 2-throw solution, confirmed again at 0.5° × 0.01. `docs/REVIEW_RESPONSE.md` says the solver "rejects … par-2/3 days with a cheaper solution", which is true only for its own grids. The test covers every 8th day. Impact is small: the player gets an easier day than the label says.
Suggested fix: run the fine check on every day in the tests, or add a finer final pass to the generator.

**N-04 · nit · Level numbers hidden at 568×320.**
Evidence: `@media (max-height: 360px)` sets `.level-grid .n { display: none; }`, so locked tiles show only "Locked" and cannot be told apart (`re-review/r01-land568x320-levelselect.png`).

**N-05 · nit · Level-select buttons 42 px on landscape phones.**
Evidence: at 844×390 and 568×320, Back and Title are 92 × 42. That is above WCAG 2.5.8 (24 px) but under the 44 px guideline used for R-20. The HUD buttons are 44.

**N-06 · nit · "Preview" wording on the last level's result.**
Evidence: `src/ui/text.js`: "That is every level in this preview. More constellations are on the way." It predates the fixes and reads oddly on a published entry.

Code note (no severity): inside `@media (max-height: 520px)` in `styles.css`, the base `.level-grid .daily-tile button` rule is pasted again after the compact 44 px rule, so the Daily tile stays 64 px tall on short screens. It causes no visible problem at 844×390.

## Conclusion

The fix round did what it claimed for 17 of 20 findings, including both majors: the landscape level select fits, and the game is live at a public URL that passes the smoke test. The two partial items (R-05, R-14) are mostly resolved. The new findings are small; N-01 (level select on medium-height screens) and N-02 (stale "not published" docs and missing live link) are the ones worth fixing before submission. As before, this re-review does not certify fun, screen-reader accessibility, Firefox or Safari behaviour, or real-phone performance.

## Reproducing this re-review

```sh
npm test && npm run coverage                 # then restore docs/coverage-report if the run rewrites it
SMOKE_URL=https://oonevin.github.io/starloom/ python3 scripts/smoke.py /tmp/smoke-live
node docs/review/tools/daily.mjs              # 365-day Daily distribution
node docs/review/tools/preview2.mjs           # preview vs star cores (R-07)
```
The browser checks (viewport rectangles, Levels → Back, Enter during the win pause, reduced motion, midnight label, Shift fine aim, level-select scrolling) are recorded in `docs/review/re-review/data.json`.
