// Level design search used by the AI development agent (not shipped in the game).
// For one level spec it samples designed throws, weaves stars along them (src/core/weave.js),
// and keeps a candidate only if the brute-force solver agrees on par, the difficulty p is in range,
// and the power rule holds. Usage: node scripts/design-levels.mjs <spec-id> [seed] [tries]
import { buildLevel, tracePath } from '../src/core/weave.js';
import { aimToVelocity } from '../src/core/aim.js';
import { mulberry32 } from '../src/core/rng.js';
import { solve, difficulty } from '../tests/solver.js';
import { SPECS } from './level-specs.mjs';

/** Closest a witness throw comes to a body. */
function witnessClearance(level, body) {
  let best = Infinity;
  const gravity = [...level.stars, ...(level.giants ?? []), ...(level.voids ?? []), ...(level.moons ?? [])];
  const solids = [...(level.giants ?? []), ...(level.voids ?? []), ...(level.needles ?? [])];
  for (const t of level.witness) {
    const v = aimToVelocity((t.deg * Math.PI) / 180, t.power);
    for (const p of tracePath(level.pad, v.vx, v.vy, gravity, solids)) {
      best = Math.min(best, Math.hypot(p.x - body.x, p.y - body.y));
    }
  }
  return best;
}

const [id, seedArg, triesArg] = process.argv.slice(2);
const spec = SPECS.find((s) => s.id === id);
if (!spec) throw new Error(`unknown spec ${id}`);
const rnd = mulberry32(Number(seedArg ?? 1));
const r = (lo, hi) => lo + rnd() * (hi - lo);
const tries = Number(triesArg ?? 400);
const jitter = (b, j) => ({ ...b, x: Math.round(b.x + r(-j, j)), y: Math.round(b.y + r(-j, j)) });

const why = {};
const no = (k) => (why[k] = (why[k] ?? 0) + 1);
for (let i = 0; i < tries; i++) {
  const base = {
    id: spec.id,
    pad: spec.pad,
    giants: (spec.giants ?? []).map((g) => jitter(g, spec.jitter ?? 30)),
    voids: (spec.voids ?? []).map((v) => jitter(v, spec.jitter ?? 30)),
    moons: (spec.moons ?? []).map((m) => jitter(m, spec.jitter ?? 30)),
    needles: (spec.needles ?? []).map((n) => jitter(n, spec.jitter ?? 24)),
  };
  const throws = spec.throws.map((t) => {
    const k = t.k;
    const fracs = Array.from({ length: k }, (_, j) => +(t.from + ((t.to - t.from) * (j + r(0.2, 0.8))) / k).toFixed(3));
    return { deg: Math.round(r(...t.deg)), power: +r(...t.power).toFixed(2), fracs };
  });
  const lvl = buildLevel(base, throws);
  if (!lvl) {
    no('layout');
    continue;
  }
  const level = { ...lvl, launches: spec.par + 2, par: spec.par };
  const s = solve(level);
  if (s.min !== spec.par) {
    no(`min${s.min}`);
    continue;
  }
  const d = difficulty(level);
  if (d.p < spec.p[0] || d.p > spec.p[1]) {
    no(d.p < spec.p[0] ? 'tooHard' : 'tooEasy');
    continue;
  }
  if (spec.minWinPower != null && Math.min(...d.winPowers) < spec.minWinPower) {
    no('softWins');
    continue;
  }
  if (spec.maxWinPower != null && Math.max(...d.winPowers) > spec.maxWinPower) {
    no('hardWins');
    continue;
  }
  if (spec.skimNeedles) {
    const skim = (level.needles ?? []).every((n) => {
      const c = witnessClearance(level, n);
      return c > n.r + 8 && c < n.r + 96;
    });
    if (!skim) {
      no('needleFar');
      continue;
    }
  }
  if (spec.throughMoon) {
    const through = (level.moons ?? []).every((m) => witnessClearance(level, m) < m.r * 0.95);
    if (!through) {
      no('missedMoon');
      continue;
    }
  }
  const out = {
    id: spec.id,
    name: spec.name,
    hint: spec.hint,
    pad: level.pad,
    stars: level.stars.map(({ x, y }) => ({ x, y })),
    giants: level.giants,
    voids: level.voids,
    moons: level.moons,
    needles: level.needles,
    launches: level.launches,
    par: level.par,
    witness: level.witness,
  };
  console.log(JSON.stringify({ try: i, p: d.p, winPowers: d.winPowers.length ? [Math.min(...d.winPowers), Math.max(...d.winPowers)] : null, level: out }));
  process.exit(0);
}
console.log(JSON.stringify({ id, failed: true, why }));
