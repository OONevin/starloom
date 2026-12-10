// Daily Loom: one seeded puzzle per calendar day, the same for every player.
import { mulberry32, hashString } from './rng.js';
import { WORLD } from './physics.js';
import { buildLevel } from './weave.js';
import { assess, assessGrids } from './solver.js';

// R-05 difficulty targets: about 30% one-throw days, 45% two-throw days, 25% three-throw days.
export const MAX_ONE_THROW_SHARE = 0.03; // at most 3% of sampled throws may win a par-1 day by themselves

/** Local calendar date as YYYY-MM-DD. */
export function dateKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export const dailySeed = (key) => hashString(`starloom-daily-${key}`);

// Used only if no layout passes the checks within the attempt budget (the tests check this never happens).
const FALLBACK = {
  pad: { x: 300, y: 900 },
  stars: [
    { x: 300, y: 700 },
    { x: 300, y: 500 },
    { x: 300, y: 300 },
  ],
  witness: [{ deg: 270, power: 0.5 }],
};

function attempt(rnd) {
  const r = (lo, hi) => lo + rnd() * (hi - lo);
  const pad = { x: Math.round(r(140, 460)), y: Math.round(r(860, 910)) };
  const giants = [];
  const voids = [];
  const nG = 1 + Math.floor(rnd() * 2);
  for (let i = 0; i < nG; i++) giants.push({ x: Math.round(r(110, 490)), y: Math.round(r(180, 650)), mass: +r(4, 9).toFixed(1), r: Math.round(r(18, 26)) });
  if (rnd() < 0.5) voids.push({ x: Math.round(r(120, 480)), y: Math.round(r(220, 700)), mass: -+r(2, 3.5).toFixed(1), r: Math.round(r(18, 24)) });
  const roll = rnd();
  const nThrows = roll < 0.3 ? 1 : roll < 0.75 ? 2 : 3;
  const throws = [];
  for (let t = 0; t < nThrows; t++) {
    // 4-5 stars on a par-1 day, 3-4 per throw at par 2, 2-3 per throw at par 3 (more stars, harder to fluke)
    const k = nThrows === 1 ? 4 + Math.floor(rnd() * 2) : nThrows === 2 ? 3 + Math.floor(rnd() * 2) : 2 + Math.floor(rnd() * 2);
    const fracs = Array.from({ length: k }, (_, i) => +(0.15 + (0.7 * (i + 0.5 * rnd())) / k).toFixed(3));
    throws.push({ deg: Math.round(r(205, 335)), power: +r(0.05, 0.95).toFixed(2), fracs });
  }
  const base = { pad, giants, voids };
  // keep the bodies apart from each other and from the pad before placing stars
  const bodies = [...giants, ...voids];
  for (let i = 0; i < bodies.length; i++) {
    if (Math.hypot(bodies[i].x - pad.x, bodies[i].y - pad.y) < 160) return null;
    for (let j = i + 1; j < bodies.length; j++) if (Math.hypot(bodies[i].x - bodies[j].x, bodies[i].y - bodies[j].y) < 150) return null;
  }
  const built = buildLevel(base, throws);
  if (!built) return null;
  const level = { ...built, par: throws.length, launches: throws.length + 2 };
  // Reject layouts a player could beat with luck or with fewer throws than par.
  // A cheap coarse pass first, then a finer grid for the few layouts that survive it.
  for (const grid of [{}, { angleStep: 2, powerStep: 0.04 }]) {
    const a = assess(level, grid);
    if (level.par === 1 ? a.oneThrowShare > MAX_ONE_THROW_SHARE : a.min < level.par) return null;
  }
  // N-03: a last pass that pools three grids (down to 1 degree x 0.02 power). If it finds a solution
  // cheaper than par, the layout is rejected and the next one is tried (regenerated).
  if (level.par > 1 && assessGrids(level).min < level.par) return null;
  return level;
}

/** The Daily Loom level for a date key. Deterministic: the same key always gives the same level. */
const cache = new Map();
export function dailyLevel(key = dateKey(), maxAttempts = 800) {
  const id = `${key}/${maxAttempts}`;
  if (!cache.has(id)) cache.set(id, makeDaily(key, maxAttempts));
  return cache.get(id);
}

function makeDaily(key, maxAttempts) {
  const rnd = mulberry32(dailySeed(key));
  const pretty = new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  for (let a = 0; a < maxAttempts; a++) {
    const lvl = attempt(rnd);
    if (lvl) {
      return {
        ...lvl,
        id: `daily-${key}`,
        name: `Daily Loom · ${pretty}`,
        hint: 'Today’s loom. Everyone on the same local date gets this puzzle; a new one tomorrow.',
        launches: lvl.par + 2,
        daily: key,
        attempts: a + 1,
      };
    }
  }
  return { id: `daily-${key}`, name: `Daily Loom · ${pretty}`, hint: 'Today’s loom.', ...FALLBACK, launches: 3, par: 1, daily: key, attempts: maxAttempts, fallback: true };
}

/** Text a player can paste to share a Daily Loom result (no links, no tracking). */
export function shareText(key, rating, score, launchesUsed) {
  const marks = '✦'.repeat(rating) + '·'.repeat(3 - rating);
  return `Starloom Daily Loom ${key}\n${marks} ${score.toLocaleString('en-US')} pts in ${launchesUsed} ${launchesUsed === 1 ? 'throw' : 'throws'}`;
}
