import { LEVELS } from '/workspace/starloom/src/levels/levels.js';
import { createGame, PHASE } from '/workspace/starloom/src/core/game.js';
import { aimToVelocity } from '/workspace/starloom/src/core/aim.js';
function throwsWin(l, seq){ const g=createGame(l); for(const t of seq){ const v=aimToVelocity(t.deg*Math.PI/180,t.power); g.launch(v.vx,v.vy); g.runThrow(); } return g.phase===PHASE.WON; }
for (const l of LEVELS) {
  // vary each throw index individually around the witness
  const out=[];
  l.witness.forEach((w,k)=>{
    const win=(d,p)=>{const s=l.witness.map((x,i)=>i===k?{deg:d,power:p}:x); return throwsWin(l,s);};
    // contiguous angular window around witness (0.1 deg steps)
    let lo=0,hi=0; while(win(w.deg-(lo+1)*0.1,w.power)&&lo<400)lo++; while(win(w.deg+(hi+1)*0.1,w.power)&&hi<400)hi++;
    let plo=0,phi=0; while(win(w.deg,w.power-(plo+1)*0.005)&&plo<200&&w.power-(plo+1)*0.005>=0)plo++; while(win(w.deg,w.power+(phi+1)*0.005)&&phi<200&&w.power+(phi+1)*0.005<=1)phi++;
    out.push({throw:k+1, deg:w.deg,power:w.power, angleWindowDeg:+((lo+hi+1)*0.1).toFixed(1), powerWindow:+((plo+phi+1)*0.005).toFixed(3)});
  });
  console.log(l.id, 'par',l.par, JSON.stringify(out));
}
