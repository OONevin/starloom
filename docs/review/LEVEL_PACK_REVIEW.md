# Level pack review (levels 13–24)

Reviewed commit `e01d0ce` on branch `app`. Role: review. No production code was changed in this pass.

The pack adds moons (gravity, no solid core) and needles (a solid point, no gravity) after the original 12 levels. Quiet Sky and Open Hands are the two easier breaths.

## How it was checked

- Solver (`tests/solver.js`, 2° × 0.04 power) on every new level: `min` equals the shipped `par`, and `replay` of the designed witness wins in that many throws. The unit suite asserts this for all 24 levels.
- Headless Chrome smoke (`scripts/smoke.py`) on the same commit's tree: all 24 levels won with the witness drags, today's Daily Loom won, the phone touch throw won, no console errors. Level select showed all 24 level numbers, did not scroll, and Back/Title were at least 44 px at 360×640, 390×667, 1280×720, 1366×768, 390×844, 844×390 and 568×320.
- For each new level, the witness path was traced and the closest approach to every moon and needle was measured (core radius subtracted).

## Path check

| Level | Par | Witness vs moons | Witness vs needles (clearance outside the core) |
| --- | --- | --- | --- |
| The Needle | 1 | — | 79 px |
| Needle Gate | 1 | — | 82 px and 92 px |
| The Eye | 1 | crosses the moon | 81 px |
| Moonrise | 1 | crosses the moon | — |
| Quiet Sky | 1 | crosses the moon | — |
| Sling and Pin | 2 | — | 16 px |
| Two Moons | 2 | crosses both moons | — |
| The Briar | 2 | crosses the moon | 73 px and 82 px |
| Open Hands | 1 | — (giant only, the late breather) | — |
| Moonwell | 2 | crosses the moon | — |
| Constellation | 3 | crosses the moon | 40 px |
| Night Loom | 3 | crosses the moon | 33 px |

Moons that the hints tell you to fly through are actually on the winning throws, including both moons of Two Moons.

## Findings

### LP-01 minor — the first needles sit well clear of the winning line

The Needle's designed throw passes 79 px outside the needle (radius 16). Needle Gate's throws pass 82 px and 92 px outside two needles, and the throws that win alone use every power from 0 to 1. The stars of Needle Gate do lie between the needles, so it looks like a corridor, but the corridor is wide enough that following the stars never threatens a touch. The lesson "touch one and the thread snaps" is easy to miss on these two levels. Later levels close in (Sling and Pin 16 px, Constellation 40 px, Night Loom 33 px).

### LP-02 nit — Quiet Sky into Sling and Pin is a steep step

Random-throw win chance drops from about 0.027 on Quiet Sky to about 0.004 on Sling and Pin, the largest step down in the chapter. It still obeys the rule that a level may get harder without a cap, and Sling and Pin gives par + 2 launches. Not a defect. Noted so the curve is not described as even.

## Responses (development, after this review)

### LP-01 — fixed

The Needle moved from (378, 534) to (330, 520). The designed throw now clears the core by 32 px instead of 79 px, still wins in one throw, and the solver's minimum stays 1. Needle Gate's needles moved from x = 199 and 401 to x = 230 and 360, beside the same star line. Clearance outside the cores is 51 px instead of 82–92 px. Spacing stays above 60 px, the witness still wins, and par stays 1. Later levels were already closer (Sling and Pin 16 px, Night Loom 33 px) and were left as they were.

### LP-02 — no code change

The step from Quiet Sky into Sling and Pin is the first par-2 combination after the breaths, and that level still has two spare launches. Making Quiet Sky harder would remove the breather. Left as designed.

## What checked out

- No blocker. Every new level is winnable at its shipped par, and the smoke playtest won all 24.
- An old save that has finished The Loom unlocks The Needle and does not unlock Needle Gate. Ids are unchanged, so existing progress is not rewritten.
- At 568×320 the word "Level" is hidden and the number plus the name remain; measured name boxes were not ellipsized, and every tile, Back and Title stayed on screen at 44 px or taller.
- Offline cache name is `starloom-v2` and the precache list includes `src/levels/pack.js`.
