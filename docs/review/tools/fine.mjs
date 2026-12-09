import { LEVELS } from '/workspace/starloom/src/levels/levels.js';
import { solve, sampleThrows } from '/workspace/starloom/tests/solver.js';
import { dailyLevel } from '/workspace/starloom/src/core/daily.js';
const out = [];
function analyse(l, step=1, pstep=0.02) {
  const t0 = Date.now();
  const n = l.stars.length, full=(1<<n)-1;
  const throws = sampleThrows(l, {angleStepDeg: step, powerStep: pstep});
  const total = (360/step)*(Math.round(1/pstep)+1);
  const wins = throws.filter(t=>t.mask===full).length;
  const anyLight = throws.length;
  // distinct angle bands (deg) that win in one throw
  const winDegs = [...new Set(throws.filter(t=>t.mask===full).map(t=>t.deg))];
  const r = solve(l,{angleStepDeg: step, powerStep: pstep});
  return {id:l.id, par:l.par, launches:l.launches, stars:n, solverMin:r.min, oneThrowWinShare:+(wins/total*100).toFixed(3), oneThrowWinCells:wins, winDegBands: winDegs.length, lightsAnythingShare:+(anyLight/total*100).toFixed(1), ms: Date.now()-t0};
}
for (const l of LEVELS) { const a = analyse(l); console.log(JSON.stringify(a)); }
// daily sample
const days = ['2026-12-09','2026-12-10','2026-12-11','2026-12-12','2026-12-13','2026-12-14','2026-12-15'];
for (const d of days) { const l = dailyLevel(d); const a = analyse(l); console.log('DAILY', d, JSON.stringify({...a, attempts:l.attempts, fallback:!!l.fallback})); }
