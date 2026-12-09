import { LEVELS } from '/workspace/starloom/src/levels/levels.js';
import { createGame } from '/workspace/starloom/src/core/game.js';
import { aimToVelocity } from '/workspace/starloom/src/core/aim.js';
import { normalizeLevel } from '/workspace/starloom/src/core/level.js';
const l=LEVELS[0]; const n=normalizeLevel(l);
console.log('star r/link', n.stars.map(s=>[s.r,s.link]));
const v=aimToVelocity(278*Math.PI/180,0.95); const g=createGame(l);
const pv=g.preview(v.vx,v.vy,0.5); const last=pv[pv.length-1];
console.log('preview points',pv.length,'last',last, 'full-length preview would be 16 points');
for (const [i,s] of n.stars.entries()) console.log('star',i,s.x,s.y,'dist preview-end',Math.hypot(last.x-s.x,last.y-s.y).toFixed(1),'core r',s.r);
// real path
g.launch(v.vx,v.vy); const real=[]; for(let i=0;i<60;i++){g.tick(); real.push({x:g.shuttle?.x,y:g.shuttle?.y}); if(g.phase!=='flight')break;}
console.log('real after 60 steps', real[real.length-1], 'lit', g.litCount(), 'phase', g.phase);
// stats across all levels: previews cut short by a star core while real shuttle goes on
let cut=0,tot=0;
for (const lv of LEVELS){const nn=normalizeLevel(lv); for(let deg=200;deg<=340;deg+=1) for(const p of [0.1,0.4,0.7,0.95]){const vv=aimToVelocity(deg*Math.PI/180,p); const gg=createGame(lv); const pp=gg.preview(vv.vx,vv.vy,0.5); const e=pp[pp.length-1]; tot++; const nearStar=nn.stars.some(s=>Math.hypot(e.x-s.x,e.y-s.y)<=s.r+1.5); if(pp.length<16 && nearStar){cut++;}}}
console.log('previews cut short at a star core:',cut,'of',tot);
