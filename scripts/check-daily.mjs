// N-03: checks every Daily Loom of 365 consecutive days against the pooled solver grids (down to 1 degree x 0.02 power).
// Usage: node scripts/check-daily.mjs [days] [startDate]   (exit 1 if any day can be solved in fewer throws than its par)
import { dailyLevel, dateKey } from '../src/core/daily.js';
import { assessGrids } from '../src/core/solver.js';

const days = Number(process.argv[2] ?? 365);
const start = process.argv[3] ?? '2027-01-01';
const [y, m, d] = start.split('-').map(Number);
const pars = {};
const bad = [];
let fallbacks = 0;
for (let i = 0; i < days; i++) {
  const key = dateKey(new Date(y, m - 1, d + i));
  const level = dailyLevel(key);
  pars[level.par] = (pars[level.par] ?? 0) + 1;
  if (level.fallback) fallbacks++;
  const a = assessGrids(level);
  if (a.min !== level.par) bad.push(`${key}: par ${level.par}, solver ${a.min}`);
}
console.log(JSON.stringify({ days, start, pars, fallbacks, daysSolvableBelowPar: bad.length }));
if (bad.length) {
  console.log(bad.join('\n'));
  process.exit(1);
}
