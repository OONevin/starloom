// Seeded sky background, pre-rendered to an offscreen canvas on resize.
import { mulberry32 } from '../core/rng.js';

export function renderSky(w, h, dpr, seed = 7) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.floor(w * dpr));
  c.height = Math.max(1, Math.floor(h * dpr));
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const rnd = mulberry32(seed);
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#05071a');
  bg.addColorStop(1, '#0b1030');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  // soft nebula clouds
  const hues = [265, 220, 190, 300];
  for (let i = 0; i < 6; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = (0.25 + rnd() * 0.35) * Math.max(w, h);
    const hue = hues[i % hues.length];
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `hsla(${hue}, 70%, 45%, 0.10)`);
    grd.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  }
  // distant star specks
  const n = Math.round((w * h) / 2600);
  for (let i = 0; i < n; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const s = rnd() < 0.92 ? 0.6 + rnd() * 0.6 : 1.3 + rnd() * 0.8;
    g.fillStyle = `rgba(${200 + rnd() * 55}, ${210 + rnd() * 45}, 255, ${0.25 + rnd() * 0.6})`;
    g.beginPath();
    g.arc(x, y, s, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

/** A few twinkling specks drawn every frame on top of the static sky. */
export function makeTwinkles(w, h, seed = 11, count = 40) {
  const rnd = mulberry32(seed);
  return Array.from({ length: count }, () => ({ x: rnd() * w, y: rnd() * h, phase: rnd() * Math.PI * 2, speed: 0.6 + rnd() * 1.6, size: 0.8 + rnd() * 1.2 }));
}
