// Coarse brute-force solver used by the Daily Loom generator (review R-05).
// It samples launch angles and powers, records which stars each throw lights, and finds the fewest
// throws that light every star. It is coarse on purpose (about 50 ms per level), so the tests
// re-check generated days with a much finer grid (tests/solver.js).
import { createGame, PHASE } from './game.js';
import { aimToVelocity } from './aim.js';

/** Bitmask of the stars one throw lights on a fresh level. */
export function throwMask(level, vx, vy) {
  const g = createGame(level);
  g.launch(vx, vy);
  g.runThrow();
  let mask = 0;
  for (const i of g.litOrder) mask |= 1 << i;
  return mask;
}

/**
 * Returns { total, oneThrowShare, min } where oneThrowShare is the fraction of sampled throws that
 * win on their own and min is the fewest throws found (Infinity if none within maxThrows).
 */
export const FINE_GRIDS = [
  { angleStep: 5, powerStep: 0.1 },
  { angleStep: 2, powerStep: 0.04 },
  { angleStep: 1, powerStep: 0.02 }, // N-03: catches solutions that fall between the coarser samples
];

/**
 * Like assess, but pools the distinct star sets found by several sampling grids, so a solution that
 * one grid misses can be found by another. Returns the same shape as assess.
 */
export function assessGrids(level, grids = FINE_GRIDS) {
  const full = (1 << level.stars.length) - 1;
  const masks = new Set();
  let total = 0;
  let wins = 0;
  for (const g of grids) {
    const step = g.angleStep ?? 5;
    const pstep = g.powerStep ?? 0.1;
    for (let deg = 0; deg < 360; deg += step) {
      const a = (deg * Math.PI) / 180;
      for (let p = 0; p <= 1.0001; p += pstep) {
        const v = aimToVelocity(a, Math.min(1, p));
        const m = throwMask(level, v.vx, v.vy);
        total += 1;
        if (m === full) wins += 1;
        if (m) masks.add(m);
      }
    }
  }
  let min = wins > 0 ? 1 : Infinity;
  let reach = new Set([0]);
  for (let d = 1; d <= 4 && min === Infinity; d++) {
    const next = new Set(reach);
    for (const r of reach) for (const m of masks) next.add(r | m);
    if (next.has(full)) min = d;
    reach = next;
  }
  return { total, oneThrowShare: total ? wins / total : 0, min };
}

export function assess(level, { angleStep = 5, powerStep = 0.1, maxThrows = 4 } = {}) {
  const full = (1 << level.stars.length) - 1;
  const masks = new Set();
  let total = 0;
  let wins = 0;
  for (let deg = 0; deg < 360; deg += angleStep) {
    const a = (deg * Math.PI) / 180;
    for (let p = 0; p <= 1.0001; p += powerStep) {
      const v = aimToVelocity(a, Math.min(1, p));
      const m = throwMask(level, v.vx, v.vy);
      total += 1;
      if (m === full) wins += 1;
      if (m) masks.add(m);
    }
  }
  let min = wins > 0 ? 1 : Infinity;
  let reach = new Set([0]);
  for (let d = 1; d <= maxThrows && min === Infinity; d++) {
    const next = new Set(reach);
    for (const r of reach) for (const m of masks) next.add(r | m);
    if (next.has(full)) min = d;
    reach = next;
  }
  return { total, oneThrowShare: total ? wins / total : 0, min };
}
