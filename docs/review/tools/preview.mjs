import { LEVELS } from '/workspace/starloom/src/levels/levels.js';
import { createGame } from '/workspace/starloom/src/core/game.js';
import { aimToVelocity } from '/workspace/starloom/src/core/aim.js';
// compare preview (0.5s) vs actual trajectory for each level's witness first throw, and dense scan for mismatch
let mism=0,total=0, worst=0; const bad=[];
for (const l of LEVELS) {
  for (let deg=190; deg<=350; deg+=2) for (const power of [0.05,0.3,0.6,0.95]) {
    const v=aimToVelocity(deg*Math.PI/180,power);
    const g=createGame(l); const pv=g.preview(v.vx,v.vy,0.5);
    g.launch(v.vx,v.vy); const pts=[]; for(let i=0;i<60 && g.phase==='flight';i++){g.tick(); if(g.shuttle) pts.push({x:g.shuttle.x,y:g.shuttle.y});}
    total++;
    const last=pv[pv.length-1]; const expectedEnd = g.shuttle? null : 'ended';
    // preview should reach ~0.5s unless the real shuttle's throw ended before
    const realSteps = g.flightSteps;
    const previewTruncated = pv.length < 14 && realSteps>=60; // preview stopped early but real flight went on 0.5s
    if (previewTruncated) { mism++; if(bad.length<5) bad.push({level:l.id,deg,power,previewPts:pv.length,realSteps}); }
  }
}
console.log({total,mism,bad});
console.log('star r values', LEVELS[0].stars[0]);
