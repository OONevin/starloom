// Brute-force level solver used by the tests (not shipped in the game).
// It samples launch angles and powers, records which stars each throw lights,
// then finds the fewest throws that light every star (lit stars persist between throws).
import { createGame, PHASE } from '../src/core/game.js';
import { aimToVelocity } from '../src/core/aim.js';

/** Stars lit by one throw on a fresh level (bitmask), plus how the throw ended. */
export function throwMask(rawLevel, vx, vy) {
  const g = createGame(rawLevel);
  g.launch(vx, vy);
  g.runThrow();
  let mask = 0;
  for (const i of g.litOrder) mask |= 1 << i;
  return { mask, won: g.phase === PHASE.WON };
}

export function sampleThrows(rawLevel, { angleStepDeg = 2, powerStep = 0.04 } = {}) {
  const out = [];
  for (let deg = 0; deg < 360; deg += angleStepDeg) {
    const a = (deg * Math.PI) / 180;
    for (let p = 0; p <= 1.0001; p += powerStep) {
      const v = aimToVelocity(a, p);
      const { mask } = throwMask(rawLevel, v.vx, v.vy);
      if (mask) out.push({ deg, power: Math.min(1, p), vx: v.vx, vy: v.vy, mask });
    }
  }
  return out;
}

/** Fewest throws to light all stars, with one witness sequence. Returns {min, seq, oneThrowShare}. */
export function solve(rawLevel, opts) {
  const n = rawLevel.stars.length;
  const full = (1 << n) - 1;
  const throws = sampleThrows(rawLevel, opts);
  const byMask = new Map();
  for (const t of throws) if (!byMask.has(t.mask)) byMask.set(t.mask, t);
  const dist = new Map([[0, { d: 0, seq: [] }]]);
  let frontier = [0];
  for (let d = 1; d <= 8 && !dist.has(full); d++) {
    const next = [];
    for (const m of frontier) {
      for (const [tm, t] of byMask) {
        const nm = m | tm;
        if (!dist.has(nm)) {
          dist.set(nm, { d, seq: [...dist.get(m).seq, t] });
          next.push(nm);
        }
      }
    }
    frontier = next;
  }
  const total = 360 / (opts?.angleStepDeg ?? 2);
  const oneThrow = throws.filter((t) => t.mask === full).length;
  const best = dist.get(full);
  return {
    min: best ? best.d : Infinity,
    seq: best ? best.seq : [],
    oneThrowCount: oneThrow,
    samples: total,
    distinctMasks: byMask.size,
  };
}

/**
 * Difficulty profile of a level, from the same launch samples as `solve`.
 * p: chance that `par` throws picked uniformly at random from the sampled launches light every star
 *    (lower is harder; comparable across levels with different par).
 * winPowers: powers of the single throws that win alone (par 1 levels), to check whether power matters.
 */
export function difficulty(rawLevel, opts = {}) {
  const angleStepDeg = opts.angleStepDeg ?? 2;
  const powerStep = opts.powerStep ?? 0.04;
  const n = rawLevel.stars.length;
  const full = (1 << n) - 1;
  const throws = sampleThrows(rawLevel, { angleStepDeg, powerStep });
  const N = (360 / angleStepDeg) * (Math.floor(1 / powerStep + 1e-9) + 1);
  const counts = new Map();
  for (const t of throws) counts.set(t.mask, (counts.get(t.mask) ?? 0) + 1);
  counts.set(0, N - throws.length + (counts.get(0) ?? 0));
  const entries = [...counts.entries()];
  const par = rawLevel.par ?? 1;
  let ways = 0;
  if (par === 1) {
    ways = counts.get(full) ?? 0;
  } else if (par === 2) {
    for (const [a, ca] of entries) for (const [b, cb] of entries) if ((a | b) === full) ways += ca * cb;
  } else {
    for (const [a, ca] of entries) {
      for (const [b, cb] of entries) {
        const ab = a | b;
        for (const [c, cc] of entries) if ((ab | c) === full) ways += ca * cb * cc;
      }
    }
  }
  const winPowers = throws.filter((t) => t.mask === full).map((t) => t.power);
  return { p: ways / N ** Math.min(par, 3), winPowers, samples: N };
}
