import { LEVELS } from '/workspace/starloom/src/levels/levels.js';
import { createGame, PHASE } from '/workspace/starloom/src/core/game.js';
import { dragToVelocity, MAX_DRAG, MIN_DRAG } from '/workspace/starloom/src/core/aim.js';
for (const scale of [0.6305, 0.667]) {
  console.log('scale', scale);
  for (const l of LEVELS.filter(l=>l.par===1)) {
    let wins=0, valid=0; const R=Math.ceil(MAX_DRAG*scale);
    for (let dx=-R; dx<=R; dx++) for (let dy=-R; dy<=R; dy++) {
      const v=dragToVelocity(dx/scale, dy/scale); if(!v) continue; valid++;
      if (Math.hypot(dx,dy)/scale>MAX_DRAG+30) continue; // beyond cap still allowed (clamped); skip far
      const g=createGame(l); g.launch(v.vx,v.vy); g.runThrow(); if(g.phase===PHASE.WON) wins++;
    }
    console.log(' ', l.id, 'winning integer-pixel drags:', wins, 'of', valid, `(${(wins/valid*100).toFixed(2)}%)`);
  }
}
