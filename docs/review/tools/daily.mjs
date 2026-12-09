import { dailyLevel } from '/workspace/starloom/src/core/daily.js';
const c={}; let fb=0, t0=Date.now(); const stars={};
for (let i=0;i<365;i++){ const d=new Date(2027,0,1+i); const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; const l=dailyLevel(k); c[l.par]=(c[l.par]||0)+1; stars[l.stars.length]=(stars[l.stars.length]||0)+1; if(l.fallback) fb++; }
console.log('par distribution over 365 days of 2027', c, 'stars', stars, 'fallbacks', fb, 'ms', Date.now()-t0);
