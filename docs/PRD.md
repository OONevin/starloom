# Starloom: Product Requirements Document

Status: v0.3 (24 levels + Daily Loom). Written by the development agent from the concept the entrant approved.

## 1. Summary
Starloom is a small browser arcade puzzle. You are a weaver of light. Drag back to fling a glowing shuttle into a field of stars. Each star's gravity bends the shuttle's path, and every star the shuttle grazes lights up and is threaded to the previous one. Thread every star in the level within a limited number of launches.

One-sentence pitch: **slingshot physics used as a threading puzzle: bend your throw around stars to stitch them all together.**

## 2. Goals
- G1. Satisfying in the first 10 seconds: one drag, one release, visible curved flight, immediate audiovisual feedback when a star lights.
- G2. A distinct twist: gravity assists are the puzzle, not just an obstacle.
- G3. Plays in any modern browser on desktop (mouse or keyboard) and phone (touch), with no install and no network calls.
- G4. Deterministic core logic, fully unit-tested, separate from rendering.
- G5. No third-party assets: art is drawn in code, sound is synthesised at runtime.

## 3. Non-goals (for this season)
- Online leaderboards, accounts, analytics, ads, or any network traffic.
- Level editor.
- Native/mobile app builds were out of scope for the first season. A later session added an installable PWA and a Capacitor Android shell around the same web build (see the README). The game still makes no network calls of its own.

## 4. Core rules
| Element | Rule |
| --- | --- |
| Launch pad | Every throw starts at the level's launch pad. |
| Aim | Press anywhere and drag *away* from the throw direction (slingshot). Power is proportional to drag length, capped. A short preview of the path is shown while aiming. Releasing below a minimum drag cancels. |
| Flight | The shuttle moves under the summed, softened gravity of every star (fixed time step, deterministic). |
| Lighting | Passing within a star's *link radius* lights it. Lit stars stay lit for the rest of the level. |
| Threads | Each newly lit star is joined by a thread to the star lit just before it (the thread carries across throws). |
| Hazards | A *void* is a dark body with gravity that must never be touched. Touching a giant's or a void's core ends the throw; stars are passed through and lit from their link radius. |
| Throw end | The throw ends when the shuttle leaves the play area, collides with a core or void, exceeds the maximum flight time, or the last star lights. |
| Win | All stars lit before launches run out. |
| Lose | Launches run out with stars still unlit. |
| Restart | Restart the level at any time (button, or R). Score, launches and lit stars reset. |

## 5. Scoring
- Each star lit during a throw scores 100 × its position in that throw's chain (1st = 100, 2nd = 200, ...). This rewards lighting many stars in one throw.
- Unused launches at the win add 250 each.
- Rating: 3 marks if launches used ≤ par, 2 if ≤ par + 1, otherwise 1.
- The best score and best rating per level are saved locally (localStorage). If storage is unavailable, the game still works.

## 6. Content
- 24 levels. The first 12 (7 at par 1, 3 at par 2, 2 at par 3) introduce, in order: a straight throw; a soft throw bending round a giant; a hard throw escaping one; a void; a gap between two giants; a slingshot; two-throw plans; voids guarding a gate; an orbit; three-throw finales.
- Levels 13–24 are a second chapter. A **moon** pulls like a giant and can be flown through. A **needle** has no gravity and ends the throw on contact. Each is taught on its own, then combined with giants and voids. Two levels (Quiet Sky, Open Hands) are easier breaths. The chapter ends on two par-3 levels.
- Power must matter: some levels are won only by hard throws, others only by soft ones (enforced by tests).
- Difficulty rises across the campaign, measured as the chance that par random throws win (enforced by tests).
- Daily Loom: one seeded level per local calendar day, winnable at par by construction.
- Every level is verified by an automated solver in the test suite; par equals the solver's minimum.

## 7. Presentation
- Dark sky with a pre-rendered static star field that twinkles (no parallax), glowing stars, lit rings, luminous threads, a fading shuttle trail, particle bursts and a light screen shake on a crash.
- Title screen, level select (unlocked progressively), level intro hint, win and lose panels, pause-free restart.
- Pentatonic chime per lit star (pitch rises along the chain), launch swoosh, crash thump, win arpeggio. Sound starts only after the first user gesture. Mute toggle (button or M).
- Responsive: a portrait 600 × 960 play area fills a phone upright and is rotated 90° on landscape screens, without scrolling.

## 8. Controls
| Input | Action |
| --- | --- |
| Mouse / touch drag | Aim and set power; release to launch |
| Arrow keys | Rotate aim (←/→), change power (↑/↓) |
| Space | Launch with keyboard aim |
| R | Restart level |
| M | Mute / unmute |
| Enter | Continue on panels |

## 9. Acceptance criteria (vertical slice)
1. Opening `index.html` through a static server shows the title screen without console errors.
2. A level can be played with a mouse, with touch, and with the keyboard.
3. Lighting a star produces a visual burst and a chime; threads connect stars in lighting order.
4. Winning shows score and rating; losing offers retry. Restart fully resets score, launches and lit stars.
5. Every shipped level is solvable within its launch limit (automated test).
6. Core logic (`src/core`, `src/levels`) has ≥ 90 % line coverage.

## 10. Later milestones
- Independent review agent pass and fixes.
- CI workflow and GitHub Pages deployment.
