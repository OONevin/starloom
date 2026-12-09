# Starloom: independent review and QA findings

**Reviewer:** Grok Bot, an executor session acting in the **independent review / QA role**. This session is separate from the development agent sessions (sessions 1 and 2 in `docs/AI_PROVENANCE.md`): it did not write any of the code under review, was given no development brief, and changed no source, test or configuration file. Its only additions are this file, `docs/review/*` and one provenance entry.

An honest limit on independence: the development and review sessions are both Grok Bot executor sessions run on the same machine for the same entrant. The separation is in role, session and brief, not in vendor or hardware. The findings below are meant to be checked against the evidence, not taken on trust. Everything quoted can be reproduced with the commands and scripts listed.

| | |
| --- | --- |
| Date | 2026-12-09 (CT) |
| Commit reviewed | `72ba72a67fe6688c7e11b96a40e4bbd468e4edb0` ("Evidence: refreshed smoke playtest and coverage reports"), clean working tree at start |
| Commit trailers for this review | `AI-Agent: Grok Bot (executor subagent, review session)` and `Role: review` |
| Scope | The built game (`index.html`, `styles.css`, `src/`), its tests, scripts and docs (README, PRD, PLAN, PROVENANCE) |
| Not covered | Real devices, Firefox and Safari (only Chrome was available), screen readers, human playtesting, any deployment (none exists yet) |

## Summary

**Verdict: conditionally ready. No blockers. Two majors to fix before submission, plus a short list of cheap minors.**

| Severity | Count |
| --- | --- |
| blocker | 0 |
| major | 2 (R-01, R-02) |
| minor | 11 (R-03 to R-13) |
| nit | 7 (R-14 to R-20) |
| **Total** | **20** |

The game works: the physics is deterministic, all 12 levels and the Daily Loom can be won in a real browser with real mouse and touch input, there were no console errors and no external requests in any run, and the README and PRD claims I could measure are accurate. The weak spots are the menus on short landscape phones, the missing playable deployment that the rules ask for, several small navigation and state bugs in the wiring (`src/main.js`, the one file with no unit tests), and a Daily Loom that is much easier and less varied than the campaign.

Top five findings: R-01 (landscape level select clipped), R-02 (no playable deployment), R-03 (Levels → Back leaves a finished board with no panel), R-05 (Daily Loom is mostly trivial), R-06 (the game gives the player little to learn from a miss).

## Method

1. **Suite and coverage.** `npm test`, `npm run coverage`, and `npm test` again under `TZ=UTC`, `Pacific/Kiritimati` and `America/Los_Angeles` (the Daily Loom depends on local dates). Restored the coverage-report files the run rewrote so the commit contains only review files.
2. **Smoke test.** `python3 scripts/smoke.py docs/review/smoke-rerun` (output redirected so the committed `docs/smoke/` stayed untouched).
3. **Hands-on play** in headless Chrome 1280×720 (mouse), 390×844 (touch through CDP, `is_mobile`), 844×390 and 568×320 (landscape phones). Played levels 1 to 12 and the Daily Loom, lost a level on purpose, and took screenshots (`docs/review/*.png`). The levels were won with the levels' own designed throws, dragged with real pointer events, because I could not out-play a 12-level puzzle by eye in an automated session. That proves winnability and the UI flow, not fun. Fun needs a human.
4. **Edge cases**: rapid and repeated input, Esc mid-flight, resize mid-drag and mid-flight, rotation, right click, keyboard-only play, `localStorage` getter throwing / `setItem` throwing / corrupt JSON / wrong-shaped data, reduced-motion emulation, a faked clock across midnight, request logging.
5. **Independent solver re-run.** I re-ran the development agent's solver module at twice the resolution (1° and 0.02 power instead of 2° and 0.04) on all levels and 7 sample Daily Loom days, and wrote separate scripts to measure win-window widths, the number of winning integer-pixel drags, the Daily Loom distribution over 365 days, and preview versus real flight.
6. **Performance**: rAF frame times, Chrome task time per frame (CDP `Performance.getMetrics`), CPU throttling at 4× and 6×, heap and DOM-node counts after 150 restart-and-throw cycles.
7. **Code and docs review** of all of `src/`, `index.html`, `styles.css`, `scripts/`, and README/PRD/PLAN against what I observed.

Headless Chrome uses software rasterisation, so frame-time numbers are a rough guide only.

## Measured results

| Check | Result |
| --- | --- |
| `npm test` | 11 test files, **307 tests passed**, ~3.2 s. Also 307/307 under `TZ=UTC`, `Pacific/Kiritimati`, `America/Los_Angeles` |
| `npm run coverage` | **Lines 75.30 % (802/1065)**, statements 76.16 %, branches 76.17 %, functions 79.69 %. `src/main.js` 0 % (212 lines). **Excluding main.js: 94.0 % lines.** All of `src/core` is 98 to 100 % (weave.js 98.18 %); `renderer.js` 81.77 %, `ui.js` 90.78 %. Identical to the committed `coverage-summary.json` |
| PRD criterion 6 (core and levels at least 90 % lines) | Met (`src/core` 99.68 % lines, `src/levels` 100 %) |
| `scripts/smoke.py` | **SMOKE PASS**: 12/12 levels won with real drags, Daily Loom (`daily-2026-12-09`) won, touch throw won at 390×844, 0 console errors, `scrollWidth` 390, play area 97 % of phone width, restart resets (score 0, 3 launches). The report is identical in content to the committed `docs/smoke/smoke-report.json`. Took about 81 s |
| `npm audit` | 0 vulnerabilities |
| Network | **0 external requests** in every run (desktop run 42 requests, all same-origin; phone and edge runs the same). No `fetch`, `XMLHttpRequest`, `WebSocket`, `eval` or `new Function` in `src/` (grep) |
| Solver, 1° × 0.02 grid | Minimum throws equal the shipped `par` on **all 12 levels** (so par is not an artefact of the coarse sampling). One-throw win share of the whole launch circle on par-1 levels: first-light 3.34 %, the-bend 1.19 %, escape-velocity 1.19 %, the-void 1.61 %, binary 0.95 %, slingshot 0.83 %, gatekeepers 0.25 % |
| Winning integer-pixel drags (phone scale 0.63) | first-light 1288, the-bend 181, escape-velocity 685, the-void 221, binary 693, slingshot 112, gatekeepers 169 (of about 46,800 drags that exceed the minimum). Every par-1 level has at least 100 distinct winning pixel drags, so none needs sub-pixel aim |
| Frame time (headless, level 12) | Median 16.7 ms, p95 16.7 to 16.8 ms, max 33 ms, at 1× CPU. Main thread busy about 3.3 to 3.9 ms per frame (script about 0.35 ms). At 4× CPU throttle: 14 to 15 ms busy, still a 16.7 ms median. At 6×: 20 to 24 ms busy, p95 33 ms, max 50 to 67 ms |
| Leaks | After 150 restart-and-launch cycles: JS heap 3.0 MB → 2.2 MB (after GC), DOM nodes 147 → 147. Particles are capped at 600 in code. No growth seen |
| `localStorage` failures | Getter throwing, `setItem` throwing, corrupt JSON, wrong-shaped JSON, and a tampered score string: in all five the game loaded, was winnable, and the level screen opened. No page errors |
| Resize | Mid-drag resize 1280×720 → 390×844, and four resizes mid-flight (including 300×300): no errors, canvas resized, play continued |
| Rapid input | 30× Space, 30× R, 10 rapid drags, right-click, a second launch call while in flight: all handled (one launch, no double-launch, no errors) |
| Esc mid-flight | The flight is frozen while the menu is open and resumes on Back |

## README and PRD claims against reality

| Claim | Verdict |
| --- | --- |
| 12 levels, par split 7 / 3 / 2 | True (7 at par 1, 3 at par 2, 2 at par 3) |
| Solver proves each level winnable and par equals the minimum | True, and it still holds on a grid twice as fine |
| "4,680 sampled launches per level" | True (180 angles × 26 powers) |
| Daily Loom: tests check 120 consecutive days | True (`tests/daily.test.js`). Over 365 days I found 0 fallbacks |
| No network calls, no third-party assets | True (art drawn in code, system font stack, inline favicon). The committed coverage report bundles a font, but that is report tooling, not the game |
| Phone play area fills about 97 % of a 390 px-wide screen | True (0.97) |
| Core coverage at least 90 %, 94 % excluding main.js | True (94.02 %) |
| "Requirements: Node.js 18 or newer" | **Not true for the tests**: see R-12 |
| Every commit carries `AI-Agent:` and `Role:` trailers | True for all 12 commits at review time |
| Landscape screens show the world rotated "so it fills the screen" | True for play and result screens; **the level-select screen does not fit**: see R-01 |
| "No settings for volume or reduced motion beyond the CSS media query" | Accurate, but the media query does very little: see R-09 |
| Space = throw | Partly: the first Space press only arms the aim: see R-11 |
| PRD §4: touching "a star's core" ends the throw | **Not what the code does**: stars are passable, only giants and voids are solid: see R-14 |
| PRD §7: "seeded parallax star field" | **Not implemented**: the sky is a seeded static image plus twinkling specks: see R-14 |

## Findings

### Major

**R-01 · major · Level select and its Back button are clipped on landscape phones.**
Evidence: at 844×390 and 568×320 the `#screen-levels .card` is 714 px tall (top 16, bottom 730) and `.screen` has `overflow: visible` inside a `body` with `overflow: hidden`. `scrollTop` cannot be set (stays 0). The Back button sits at y ≈ 659 on a 390 px viewport, so it cannot be tapped, and levels 7 to 12 are off-screen. Screenshots: `phone-land844-02-levelselect.png`, `phone-land568-02-levelselect.png`. Data: `data/edges.json` (`land_levels_overflow`). The title card is also clipped (the controls list) but Play, Levels and Daily stay reachable. The result panel fits at 844×390 and overflows by 10 px at 568×320, with its buttons still visible. This matters because the game explicitly rotates the board to suit landscape, and the entrant plays on a phone.
Suggested fix: `.screen { overflow-y: auto; align-items: safe center; }`, plus a `@media (max-height: 520px)` rule that makes `.level-grid` four columns with smaller buttons and moves Back into the card header. Add a Playwright check at 844×390 that `#btn-levels-back` is inside the viewport, and add it to `scripts/smoke.py`.

**R-02 · major · No playable deployment exists, which the rules require.**
Evidence: the rules list "a playable build or an accessible deployment" as required repository content (checklist item 8 in `OPP-0014-pwr/CHALLENGE_REQUIREMENTS.md`). The README's only route to play is `npm install && npm start`. `docs/PLAN.md` marks M7 (CI and GitHub Pages) "partial" and "on hold"; there is no `.github/` directory. The game is a static site, so this is a small job, but it is not done. The other nine repository items are present (source, 12-commit history, PRD, plan, tests, coverage report, build instructions, known limitations); the independent review is this document.
Suggested fix: a GitHub Pages workflow that publishes the repository root (the game is `index.html`, `styles.css`, `src/`), plus a CI workflow running `npm test`. Put the Pages URL at the top of the README. Run the smoke test against the deployed URL once.

### Minor

**R-03 · minor · Levels → Back after finishing a level leaves a finished board with no panel.**
Evidence: win level 12, press the result panel's Levels button, then Back. State is `{mode: 'play', phase: 'won'}`, no screen is visible, and there is no Next button (`desktop-10-after-levels-back.png`; `data/desktop.json` → `after_back_state`, `after_back_visible_panels: []`). The HUD's Restart and Level-select buttons still work, so it is not a hard lock, but it looks broken. The same happens after a loss. Cause: `btn-levels-back` in `src/main.js` always sets `mode = 'play'` and `ui.show(null)` when `state.game` exists, without checking `state.game.phase`.
Suggested fix: on Back, if `game.phase` is `won` or `lost`, set `mode = 'result'` and re-show the result panel (keep the last `showResult` arguments), otherwise resume play. Add a regression test once main.js wiring is testable (R-08).

**R-04 · minor · The Daily Loom is only reachable from the title screen, and nothing leads back to it.**
Evidence: `#btn-daily` exists only in `#screen-title`. After "Play", the Level select lists levels and Back, and the result panels offer Next, Retry and Levels (`data/misc.json`: `levels_screen_buttons` = Level 1, Back; the title is never shown again). A player who finishes level 12 or the Daily has to reload to reach the title. The Daily is a headline feature and has no "come back tomorrow" surface.
Suggested fix: add a Daily Loom tile at the top of the level grid, and a Home/Title button on the level-select card. Show today's completion state there (the progress record already stores `daily-YYYY-MM-DD`).

**R-05 · minor · The Daily Loom is mostly easy and repetitive.**
Evidence: over 365 days of 2027, `dailyLevel` gives par 1 on 289 days (79 %) and par 2 on 76; 160 days (44 %) have only 2 stars and 129 have 3; no day has par 3 (`data/daily` run; `tools/daily.mjs`). On the six par-1 days of a seven-day sample (2026-12-09 to 12-15) the one-throw winning share of the launch circle was 2.3 to 9.5 %, which is easier than level 1 (3.3 %) on four of them (`data/fine-solver.out.txt`). There is no completion marker, streak, or personal best display for the day. README discloses that difficulty varies, not that it is mostly low.
Suggested fix: weight the generator toward 3 to 5 stars and a 25 to 30 % share of par-2 and par-3 days; reject layouts whose one-throw win share exceeds about 3 %; add a "done today" marker.

**R-06 · minor · The game gives the player very little to learn from a miss.**
Evidence: the aim preview is 0.5 s (`PREVIEW_SECONDS`), which is only about 115 world units of travel for a soft throw (230 px/s) on a 960-unit-tall board, and soft throws are the ones that bend. After a throw ends, `fx.fadingTrail` is consumed at 120 points/s, so the 90-point trail is gone in under a second (`main.js` frame loop). On the levels that matter most for the idea (2 to 6) only 0.2 to 1.5 % of the possible drags win, and the player has 3 launches. A player cannot compare their last path with the next aim, so the puzzle risks feeling like guesswork rather than a deduction. No human has played it yet (README says so).
Suggested fix (small, high value): keep the last throw's path as a faint ghost until the next launch; make the preview length grow with how long the player holds, or show a long preview that fades with distance; optionally show a dotted "closest approach" marker per star on the last throw.

**R-07 · minor · The aim preview treats stars as solid, so it can stop short of where the real shuttle goes.**
Evidence: `game.preview` passes `bodies` (stars + giants + voids) to `predictPath`, which stops at any `hitBody`. The real flight only collides with giants and voids (`solid`). Example: first-light at 278° and power 0.95: the preview has 13 points and ends 9.5 px from star 0's centre (core radius 13), while the real shuttle passes through, lights it and flies on (`tools/preview2.mjs`). Across 6,768 sampled launches, 496 (7.3 %) previews were cut off at a star core. It is the line a player trusts, so it should match.
Suggested fix: pass `solid` to `predictPath` for the stop condition and `bodies` only for the gravity. Add a unit test that the preview never ends at a star core.

**R-08 · minor · `src/main.js` has 0 % coverage, and it is where the remaining state bugs live.**
Evidence: 212 uncovered lines, 351 total in the file (`coverage-report`: main.js 0 %). It contains the mode switching, the delayed result panel, Back/Esc handling and the daily flow. R-03 and R-19 are both in it. The README is honest about this ("exercised by the smoke playtest"), and the smoke test only walks the happy path with the designed throws.
Suggested fix: move the state flow into a small `src/app/controller.js` that takes the renderer, UI, audio and input as arguments (the other modules already follow that pattern), and test the mode transitions in happy-dom. Add smoke steps for Levels → Back after a win and for the landscape level select.

**R-09 · minor · Reduced motion is only half-honoured.**
Evidence: the only `prefers-reduced-motion` rule is `@media (prefers-reduced-motion: reduce) { .screen, .card { animation: none; } }` (`styles.css`). `src` has no `matchMedia`. With `reduced_motion='reduce'` emulated, the toast and pip transitions still run (0.3 s), and the canvas still shakes (up to 18 px on a crash), bursts particles, pulses stars and drifts the dashed borders. Nothing flashes more than three times a second, so this is not a seizure risk, but it is not what the setting asks for.
Suggested fix: read the query once in `main.js`; if set, skip `fx.shake.add`, reduce burst counts, disable the pulse/dash animation, and drop the CSS transitions too. Offer the same switch as a toggle next to Mute. Update the README line.

**R-10 · minor · The ring that shows how close you must pass to light a star is hard to see.**
Evidence: an unlit star's link radius is stroked at alpha 0.16 to 0.26, 1.2 px, dashed (`drawStar`), over a dark blue sky. By my arithmetic that is roughly a 1.5:1 contrast against the sky, well under the 3:1 that WCAG 1.4.11 asks of information-carrying graphics (calculated, not measured with a tool). The ring is the actual gameplay target (link radius is 35 against a drawn core of 13). Screenshots: `desktop-04-level1-aiming.png` shows the rings only faintly. Text contrast is fine: body text is 8.4:1 or better; the only low contrast is the disabled "Locked" labels (about 2.4:1), which are exempt as disabled controls.
Suggested fix: raise the ring alpha to 0.4 to 0.5 and the width to 1.5 px, and brighten it as the preview passes within the link radius ("this throw will light this star").

**R-11 · minor · Keyboard play works but has rough edges.**
Evidence: the keyboard route does work: one 100 ms ArrowRight tap then Space won level 1 (`data/edges.json` → `keyboard_throw`). Rough edges: (a) on the title screen nothing has focus (`document.activeElement` is `BODY`), so Enter does not start the game until you Tab; (b) the first Space press only arms the aim, which neither the README nor the title controls list says; (c) the aim moves 1.6 rad/s polled per frame, about 1.5° per frame, so a 50 ms tap is about 4.6° and there is no fine-adjust modifier, while the narrowest par-1 level (gatekeepers) has a winning angle window of about 4.4° at its designed power (code reading plus the window measurement in `tools/windows.mjs`, not tested with a human); (d) the canvas has only a static `aria-label`; the game state is announced only through the toast live region. Pointer play is unaffected.
Suggested fix: focus `#btn-play` on load; make Space launch immediately when an arrow key has been used (it already does) and show the armed aim line on any first key press; add Shift for ×0.2 steps; add a live-region summary after each throw ("2 of 4 stars lit, 2 launches left").

**R-12 · minor · The documented Node requirement is wrong for the test tools.**
Evidence: README says "Requirements: Node.js 18 or newer" and then `npm install`. `node_modules/vitest/package.json` (5.1.2) has `engines.node: ^22.12.0 || ^24.0.0 || >=26.0.0`. `npm start` needs only Node 18+, but `npm test` and `npm run coverage` do not run on 18 or 20. The review ran on Node 24.22.1.
Suggested fix: README: "Node 18+ to play; Node 22.12+ to run the tests". Add an `engines` field to `package.json`.

**R-13 · minor · Phone polish: truncated HUD titles, and the result panel hides the finished constellation.**
Evidence: at 390 px the HUD title is clipped to "The Lo…" and "Daily Loom · …" (`phone-09-level12-result.png`, `phone-10-daily-start.png`), so the Daily's date is never visible on a phone. The result panel sits over the middle of the board, covering the threaded constellation that is the visual payoff (`phone-09-level12-result.png`, `desktop-12-daily-result.png`).
Suggested fix: on narrow screens drop the level number or shorten the name and give the name `flex: 1; min-width: 0`; dock the result panel to the bottom third of the screen on portrait phones, or pause 1.5 s on the finished picture before the panel slides up.

### Nit

**R-14 · nit · Documents have drifted from the code.**
Evidence: README says the review "will be in docs/REVIEW_FINDINGS.md (not yet run)"; `PLAN.md` M6 says "not started"; `AI_PROVENANCE.md`'s Agents table says "Not yet run"; PRD §4 says touching a "star's core" ends a throw, when only giants and voids are solid; PRD §7 promises a "seeded parallax star field", but the sky is a static image plus twinkling specks (no parallax); commit `fadf6f9` has a garbled par count in its message (already acknowledged in the provenance log). The review agent may not edit these.
Suggested fix: update README, PLAN (M6 done, fix round), PRD §4 and §7 wording, and the provenance Agents table in the fix round.

**R-15 · nit · The `?test` debug hook ships in the production page.**
Evidence: `window.starloom` (with `start(i)`, `launch(vx, vy)`, `state`, `current()`) is installed whenever `?test` is in the URL. It can start any level without unlocking it and launch at any speed. This is a single-player offline game with no leaderboard, so there is no integrity risk, and the hook is needed by the smoke test. The designed solutions (`witness`) are also in `levels.js` by design.
Suggested fix: leave it, but document it in the README as a test-only hook, or gate it on `localhost`.

**R-16 · nit · The dev server listens on all interfaces and serves the whole repository.**
Evidence: `scripts/serve.mjs` calls `listen(port)` with no host (it showed `*:8080`) and serves any file under the root: `/.git/config` and `/package.json` returned 200. Path traversal (`../`, `%2e%2e`) correctly returned 404. It is a local dev tool, but it exposes the repository to the local network.
Suggested fix: `listen(port, '127.0.0.1')`, and serve only `index.html`, `styles.css` and `src/`.

**R-17 · nit · Daily Loom date semantics, and two untested assumptions.**
Evidence: (a) the title's date label is set once at load. With a faked clock crossing midnight, the label stayed "Dec 9" while clicking the Daily started `daily-2026-12-10` (correct puzzle, stale label). (b) "Same puzzle for everyone" holds per local calendar date, so players in different time zones get different puzzles at the same moment. (c) Layouts come from replaying throws through the simulation, which uses `Math.sin` and `Math.cos`; JavaScript engines may differ in the last bit. I could not test this: only Chromium was available (no Firefox or WebKit), and the tests ran only in Node. The risk is low because layouts are rounded to integers, but it is untested.
Suggested fix: refresh the label on `visibilitychange`; word the hint "today's puzzle in your time zone"; if cross-browser sameness matters, add a smoke run on Firefox and WebKit, or generate the Daily from a precomputed date table.

**R-18 · nit · Rendering cost has about 4× headroom, not more.**
Evidence: Chrome task time per frame was 3.3 to 3.9 ms at 1×, 14 to 15 ms at 4× CPU throttle, and 20 to 24 ms at 6× (frames then drop, p95 33 ms). Script time is small (0.35 ms); most of the time is canvas painting. `glowDot` calls `createRadialGradient` for every star, giant and void on every frame. A mid-range phone is probably fine, but this was not measured on a phone.
Suggested fix: pre-render the glow sprites once per size to an offscreen canvas and `drawImage` them; skip the full-screen sky blit when nothing moved.

**R-19 · nit · Pressing Enter during the 1.1 s win delay jumps past the result panel.**
Evidence: win level 1, press Enter 150 ms later: the state is `{mode: 'play', phase: 'aiming', level: 'the-bend'}` and no panel was shown (`data/edges.json` → `enter_during_win_delay`). The Enter handler clicks `#btn-next`, which is not yet visible but exists. The win is recorded before this, so no progress is lost; the player just skips the score screen. After a previous *loss* the same Enter would click Retry and wipe the win from the screen (progress already saved).
Suggested fix: in the Enter handler, do nothing until `#panel-result` is visible.

**R-20 · nit · HUD icon buttons are 40 × 40 px.**
Evidence: `data/phone.json` → `phone_tap_targets`: menu, restart and mute are 40×40 CSS px; result buttons are 48 px high. That meets WCAG 2.5.8 (24 px) but is below the common 44 px guideline, and the restart button sits next to mute.
Suggested fix: 44 px minimum and a larger gap between restart and mute.

## Gameplay assessment (against the rubric: gameplay 40, creativity 30, polish 20, technical 10)

These are one reviewer's estimates from instrumented play and measurement, not from human playtests. PWR publishes no separate rubric detail, so the weights are the ones given to this review.

**Gameplay (est. 26 to 30 of 40).** The core loop is clear in ten seconds: drag back, release, watch the path bend, stars light and thread. The twist that separates it from a generic slingshot game is the power duality, which the tests enforce: some levels are won only by a hard throw that escapes a giant, others only by a soft throw that bends around one. The level curve introduces one idea at a time and the hints are short and useful. Strengths: solver-verified par, every level winnable at par by a measurable margin (100+ distinct winning pixel drags on every par-1 level), generous launch count (par + 2), no frustration from unreachable aim. Weaknesses: (1) the player cannot easily learn from a miss (R-06); (2) the campaign is short (12 levels, probably 15 to 30 minutes) and the score carries little signal, because with launches fixed at par + 2 a par win is nearly always 1,100 to 2,000 points and three marks, so there is little reason to replay a level you have won; (3) the Daily Loom, which should carry the long-term replay value, is mostly an easy two or three star puzzle (R-05) with no streak or completion surface (R-04); (4) the felt difficulty is not a smooth ramp: level 9 (gatekeepers, par 1) is the tightest single-throw target in the campaign (0.25 % of the launch circle, against 0.83 to 3.3 % for levels 1 to 6) and arrives straight after two par-2 levels, so it may feel like a spike.
Concrete suggestions, in order of value: ghost of the last throw and a longer preview (R-06); a "closest approach" or near-miss hint on the last throw ("passed 6 px outside star 2"); a second scoring axis that rewards skill, such as a bonus for a single throw lighting several stars, a "no crash" bonus, or ghost-line "perfect" par badges; harder and more varied Daily days (R-05); a Daily streak and today's-result card; 6 to 8 more levels that use the existing pieces in new ways (two voids framing a gate, a moving giant, a star that can only be lit by a bounce off a void's push) for a stronger finale. Moving bodies would be a new mechanic, so I would only add it after the above.

**Creativity (est. 18 to 22 of 30).** Gravity-assist puzzles are a known genre, so the originality sits in the framing and the pairing: the "weave" theme (threads between stars, constellation as the reward), the shuttle-of-light fiction, voids that push, power as a puzzle dimension, the seeded Daily Loom with a link-free share string, and a fully procedural look and sound (pentatonic chimes that climb the chain). It is coherent and has a recognisable identity. It does not yet have a second mechanic that surprises an experienced player.

**Polish (est. 14 to 16 of 20).** It looks good: glowing stars, luminous threads, particle bursts, a lively (static, not parallax) sky, a soft screen shake, a consistent type and colour system, hint toasts, and a result panel with ratings. Sound is synthesised and respects the browser's autoplay rule. Touch, mouse and keyboard all work, and the portrait-first layout suits a phone. What holds it back: the landscape-phone menu problem (R-01), the cramped phone HUD and a result panel that hides the payoff (R-13), faint target rings (R-10), only half-implemented reduced motion (R-09), and the dead-ends in navigation (R-03, R-04).

**Technical (est. 7 to 8 of 10).** This is the strongest area. The core is pure and deterministic with a fixed 1/120 s step, 307 tests (94 % line coverage outside the wiring file, 98 to 100 % on `src/core`), a brute-force solver that proves each level, modules that take their dependencies as arguments, no runtime dependencies, no network, safe handling of `localStorage` failures, clean provenance and trailers on every commit, and honest "known limitations". Deductions: no deployment or CI (R-02), the untested wiring file where the real bugs are (R-08), only Chromium was exercised, and some doc drift (R-14).

Rough total: about 65 to 76 out of 100. The most direct gains are R-02 (it is a requirement), R-01, R-03/R-04, R-05/R-06.

## Verdict

**Conditionally ready: fix R-01 and R-02, and ideally R-03, R-04, R-06, R-07 and the doc drift in R-14, then re-run this review on the fix commit before submitting.** There are no blockers: nothing crashes, no data is lost, no network or security problem was found, and the repository evidence the rules ask for is otherwise in place. The game is competent and honest about its limits. It would be materially stronger with a feedback aid for missed throws (R-06), a better Daily Loom (R-05), and a deployed link (R-02).

This review checked the build at one commit. It does not certify the game as fun, accessible to screen-reader users, correct on Firefox or Safari, or smooth on a real phone; those need a human playtest and device testing, which the README already lists as outstanding.

## Reproducing this review

```sh
npm test && npm run coverage          # then: git checkout -- docs/coverage-report   (the run rewrites the committed report)
python3 scripts/smoke.py docs/review/smoke-rerun
node docs/review/tools/fine.mjs       # 1° / 0.02 solver re-run
node docs/review/tools/daily.mjs      # 365-day Daily Loom distribution
node docs/review/tools/pixels.mjs     # winning integer-pixel drags
node docs/review/tools/preview2.mjs   # preview vs real flight (R-07)
python3 docs/review/tools/play_desktop.py && python3 docs/review/tools/play_phone.py && python3 docs/review/tools/edges.py && python3 docs/review/tools/perf.py
```
Evidence files: `docs/review/*.png`, `docs/review/data/*`, `docs/review/smoke-rerun/`.
