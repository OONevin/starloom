// Scoring rules (see docs/PRD.md section 5).
export const STAR_POINTS = 100;
export const LAUNCH_BONUS = 250;

/** Points for the n-th star lit in a single throw (n starts at 1). */
export const chainPoints = (n) => STAR_POINTS * Math.max(1, n);

export const launchBonus = (unused) => LAUNCH_BONUS * Math.max(0, unused);

/** 3 marks at or under par, 2 at par + 1, otherwise 1. */
export function rating(launchesUsed, par) {
  if (launchesUsed <= par) return 3;
  if (launchesUsed <= par + 1) return 2;
  return 1;
}
