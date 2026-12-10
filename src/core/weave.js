// Star placement along designed throws ("weaving"). Used by the Daily Loom generator and by the
// level design script. A level built this way carries the throws it was designed from (its witness),
// so it is winnable by construction; buildLevel replays the witness in the real game to confirm it.
import { step, hitBody, DT, WORLD } from './physics.js';
import { aimToVelocity } from './aim.js';
import { createGame, PHASE } from './game.js';
import { DEFAULTS } from './level.js';

const withDefaults = (base) => ({
  giants: (base.giants ?? []).map((g) => ({ mass: DEFAULTS.giantMass, r: DEFAULTS.giantR, ...g })),
  voids: (base.voids ?? []).map((v) => ({ mass: DEFAULTS.voidMass, r: DEFAULTS.voidR, ...v })),
  moons: (base.moons ?? []).map((m) => ({ mass: DEFAULTS.moonMass, r: DEFAULTS.moonR, ...m })),
  needles: (base.needles ?? []).map((n) => ({ r: DEFAULTS.needleR, ...n, mass: 0 })),
});

/** Path of a throw from the pad, as points with cumulative arc length `s`. Stops at a solid body, near the edge, or at the flight limit. */
export function tracePath(pad, vx, vy, bodies, solids, { inset = 30, seconds = DEFAULTS.maxFlight } = {}) {
  const p = { x: pad.x, y: pad.y, vx, vy };
  const pts = [{ x: p.x, y: p.y, s: 0 }];
  let s = 0;
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    const ox = p.x;
    const oy = p.y;
    step(p, bodies);
    if (p.x < inset || p.y < inset || p.x > WORLD.w - inset || p.y > WORLD.h - inset) break;
    if (hitBody(p.x, p.y, solids) !== -1) break;
    s += Math.hypot(p.x - ox, p.y - oy);
    pts.push({ x: p.x, y: p.y, s });
  }
  return pts;
}

/**
 * Place stars along each designed throw at the given arc-length fractions.
 * throws: [{ deg, power, fracs: [0..1] }]. Iterates because the new stars' own gravity bends the paths.
 */
export function placeStars(base, throws, { iterations = 8, starMass = DEFAULTS.starMass } = {}) {
  const { giants, voids, moons, needles } = withDefaults(base);
  const solids = [...giants, ...voids, ...needles];
  let stars = [];
  for (let it = 0; it < iterations; it++) {
    const next = [];
    for (const t of throws) {
      const v = aimToVelocity((t.deg * Math.PI) / 180, t.power);
      const pts = tracePath(base.pad, v.vx, v.vy, [...stars, ...giants, ...voids, ...moons], solids);
      const L = pts[pts.length - 1].s;
      if (L < 1) return null;
      for (const f of t.fracs) {
        const q = pts.find((pt) => pt.s >= f * L) ?? pts[pts.length - 1];
        next.push({ x: Math.round(q.x), y: Math.round(q.y), mass: starMass });
      }
    }
    stars = next;
  }
  return stars;
}

/** Smallest distance between any two bodies and from the pad to any body. */
export function spacing(level) {
  const all = [...level.stars, ...(level.giants ?? []), ...(level.voids ?? []), ...(level.moons ?? []), ...(level.needles ?? [])];
  let minPair = Infinity;
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) minPair = Math.min(minPair, Math.hypot(all[i].x - all[j].x, all[i].y - all[j].y));
  }
  const minPad = Math.min(...all.map((b) => Math.hypot(b.x - level.pad.x, b.y - level.pad.y)));
  return { minPair, minPad };
}

/** Replay witness throws in the real game. Returns the number of launches used to win, or 0 if it does not win. */
export function replay(level, throws) {
  const g = createGame(level);
  for (const t of throws) {
    const v = aimToVelocity((t.deg * Math.PI) / 180, t.power);
    if (!g.launch(v.vx, v.vy)) break;
    g.runThrow();
    if (g.phase === PHASE.WON) return g.launchesUsed;
  }
  return 0;
}

/**
 * Build a level from a base layout and designed throws. Returns null if the result breaks the layout
 * rules (stars too close together, too near the edge or the pad) or if the witness does not win.
 */
export function buildLevel(base, throws, { minPair = 70, minPad = 90, edge = 40 } = {}) {
  const stars = placeStars(base, throws);
  if (!stars) return null;
  if (stars.some((s) => s.x < edge || s.y < edge || s.x > WORLD.w - edge || s.y > WORLD.h - edge)) return null;
  const level = { id: 'woven', ...base, ...withDefaults(base), stars, witness: throws.map(({ deg, power }) => ({ deg, power })) };
  const sp = spacing(level);
  if (sp.minPair < minPair || sp.minPad < minPad) return null;
  let used;
  try {
    used = replay(level, throws);
  } catch {
    return null;
  }
  if (!used) return null;
  return level;
}
