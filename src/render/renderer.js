// Canvas 2D renderer. Reads game state and visual effects; never changes gameplay.
import { WORLD } from '../core/physics.js';
import { PHASE } from '../core/game.js';
import { fitView, screenToWorld as s2w, worldToScreen, viewMatrix } from './particles.js';
import { readSafeArea } from '../ui/safe-area.js';
import { renderSky, makeTwinkles } from './background.js';

const TAU = Math.PI * 2;
const THREAD_GROW = 0.35; // seconds for a new thread to draw in
const easeOut = (t) => 1 - (1 - t) ** 3;

export function createRenderer(canvas, { hudHeight = 56 } = {}) {
  const ctx = canvas.getContext('2d');
  let cssW = 1;
  let cssH = 1;
  let dpr = 1;
  let sky = null;
  let twinkles = [];
  let view = { scale: 1, ox: 0, oy: 0 };
  let reduced = false; // R-09: prefers-reduced-motion

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = canvas.clientWidth || window.innerWidth;
    cssH = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    view = fitView(cssW, cssH, WORLD, hudHeight, 0.97, readSafeArea());
    sky = renderSky(cssW, cssH, dpr);
    twinkles = makeTwinkles(cssW, cssH);
  }

  const screenToWorld = (sx, sy) => s2w(view, sx, sy);

  function glowDot(x, y, r, color, alpha = 1) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawArena(t) {
    ctx.save();
    ctx.strokeStyle = 'rgba(140,160,255,0.10)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 10]);
    ctx.lineDashOffset = reduced ? 0 : -t * 6;
    ctx.strokeRect(0, 0, WORLD.w, WORLD.h);
    ctx.restore();
  }

  function drawGiant(b, t) {
    // corona
    glowDot(b.x, b.y, b.r * 4.2, 'rgba(255,170,80,0.35)');
    for (let i = 1; i <= 3; i++) {
      ctx.strokeStyle = `rgba(255,180,100,${0.06 / i})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * (1.8 + i * 1.1 + (reduced ? 0 : 0.15 * Math.sin(t * 1.2 + i))), 0, TAU);
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.1, b.x, b.y, b.r);
    g.addColorStop(0, '#fff3d6');
    g.addColorStop(0.45, '#ffb259');
    g.addColorStop(1, '#d4572a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.fill();
  }

  function drawMoon(b, t) {
    glowDot(b.x, b.y, b.r * 2.4, 'rgba(180,210,255,0.28)');
    const g = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.1, b.x, b.y, b.r);
    g.addColorStop(0, 'rgba(236,244,255,0.55)');
    g.addColorStop(0.55, 'rgba(150,180,230,0.22)');
    g.addColorStop(1, 'rgba(120,150,210,0.05)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(210,225,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = `rgba(210,225,255,${reduced ? 0.25 : 0.18 + 0.12 * Math.sin(t * 1.4)})`;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 1.35, 0, TAU);
    ctx.stroke();
  }

  function drawNeedle(b, t) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(reduced ? 0.4 : t * 0.6);
    ctx.strokeStyle = 'rgba(220,245,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -b.r * 1.7);
    ctx.lineTo(0, b.r * 1.7);
    ctx.moveTo(-b.r * 1.15, 0);
    ctx.lineTo(b.r * 1.15, 0);
    ctx.stroke();
    ctx.fillStyle = '#f4fbff';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.2, b.r * 0.35), 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawVoid(b, t) {
    glowDot(b.x, b.y, b.r * 3, 'rgba(150,60,255,0.28)');
    // outward chevrons: voids push
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.strokeStyle = 'rgba(190,120,255,0.45)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + (reduced ? 0 : t * 0.3);
      const d = b.r * (1.5 + (((reduced ? 0 : t) * 0.8 + i / 8) % 1) * 1.4);
      ctx.globalAlpha = 1 - (((reduced ? 0 : t) * 0.8 + i / 8) % 1);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.12) * d, Math.sin(a - 0.12) * d);
      ctx.lineTo(Math.cos(a) * (d + 6), Math.sin(a) * (d + 6));
      ctx.lineTo(Math.cos(a + 0.12) * d, Math.sin(a + 0.12) * d);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#07020f';
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#a96bff';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.lineDashOffset = reduced ? 0 : t * 12;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  function drawStar(s, i, lit, litAt, t) {
    const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.7);
    if (!lit) {
      ctx.save();
      // R-10: the link ring is the gameplay target, so it is drawn clearly (was alpha 0.16-0.26, 1.2 px)
      ctx.strokeStyle = `rgba(175,205,255,${0.45 + 0.1 * pulse})`;
      ctx.setLineDash([3, 6]);
      ctx.lineDashOffset = reduced ? 0 : -t * 8;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.link, 0, TAU);
      ctx.stroke();
      ctx.restore();
      glowDot(s.x, s.y, s.r * 2.2, 'rgba(170,200,255,0.5)', 0.7 + 0.3 * pulse);
      ctx.fillStyle = '#cfe0ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 0.38, 0, TAU);
      ctx.fill();
      return;
    }
    const age = t - (litAt ?? -10);
    const pop = age < 0.5 ? 1 + 0.6 * (1 - easeOut(age / 0.5)) : 1;
    glowDot(s.x, s.y, s.r * 4 * pop, 'rgba(255,225,140,0.55)');
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * 0.6 * pop, 0, TAU);
    ctx.fill();
    // four-point sparkle
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate((reduced ? 0 : t) * 0.4 + i);
    ctx.fillStyle = 'rgba(255,240,200,0.85)';
    const L = s.r * 1.6 * pop;
    for (let k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -1.6);
      ctx.lineTo(L, 0);
      ctx.lineTo(0, 1.6);
      ctx.fill();
    }
    ctx.restore();
    if (age < 0.8) {
      ctx.strokeStyle = `rgba(255,230,160,${1 - age / 0.8})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.link * (0.6 + easeOut(age / 0.8) * 1.2), 0, TAU);
      ctx.stroke();
    }
  }

  function drawThreads(game, fx, t) {
    const stars = game.level.stars;
    ctx.save();
    ctx.lineCap = 'round';
    for (const [a, b] of game.threads) {
      const A = stars[a];
      const B = stars[b];
      const born = fx.threadAt.get(`${a}-${b}`) ?? -10;
      const k = easeOut(Math.min(1, Math.max(0, (t - born) / THREAD_GROW)));
      const x = A.x + (B.x - A.x) * k;
      const y = A.y + (B.y - A.y) * k;
      const shimmer = 0.75 + 0.25 * Math.sin(t * 3 + a);
      ctx.strokeStyle = `rgba(255,200,120,${0.18 * shimmer})`;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,236,190,${0.9 * shimmer})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPad(game, t) {
    const p = game.level.pad;
    const ready = game.phase === PHASE.AIMING;
    ctx.save();
    ctx.strokeStyle = ready ? 'rgba(120,230,255,0.8)' : 'rgba(120,230,255,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 14 + (ready && !reduced ? 2 * Math.sin(t * 4) : 0), 0, TAU);
    ctx.stroke();
    ctx.restore();
    if (ready) drawShuttle(p.x, p.y, t);
  }

  function drawShuttle(x, y, t) {
    glowDot(x, y, 22, 'rgba(120,230,255,0.55)');
    ctx.fillStyle = '#eaffff';
    ctx.beginPath();
    ctx.arc(x, y, 4.5 + 0.6 * Math.sin(t * 10), 0, TAU);
    ctx.fill();
  }

  function drawTrail(trail) {
    if (trail.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      const k = i / trail.length;
      ctx.strokeStyle = `rgba(120,230,255,${k * 0.8})`;
      ctx.lineWidth = 1 + k * 4;
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
      ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // R-06: the previous throw stays on screen as a faint dashed ghost until the next launch,
  // with a small mark where it ended, so a miss shows where the line went wrong.
  function drawGhost(game) {
    const pts = game.lastPath;
    if (game.phase !== PHASE.AIMING || !pts || pts.length < 2) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,214,150,0.32)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.setLineDash([]);
    const e = game.lastEnd;
    if (e) {
      ctx.strokeStyle = 'rgba(255,214,150,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(e.x - 5, e.y - 5); ctx.lineTo(e.x + 5, e.y + 5);
      ctx.moveTo(e.x + 5, e.y - 5); ctx.lineTo(e.x - 5, e.y + 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawAim(game, aim, t) {
    if (!aim || game.phase !== PHASE.AIMING) return;
    const p = game.level.pad;
    // rubber band: drawn backwards from the pad, the way the player is pulling
    const back = 30 + aim.power * 70;
    const l = Math.hypot(aim.vx, aim.vy) || 1;
    ctx.save();
    ctx.strokeStyle = 'rgba(120,230,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - (aim.vx / l) * back, p.y - (aim.vy / l) * back);
    ctx.stroke();
    // power arc
    ctx.strokeStyle = `hsla(${190 - aim.power * 150}, 90%, 65%, 0.9)`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 24, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.02, aim.power));
    ctx.stroke();
    // dotted preview of the first second, fading with distance
    const pts = aim.preview || [];
    for (let i = 1; i < pts.length; i++) {
      const k = 1 - i / pts.length;
      ctx.fillStyle = `rgba(200,245,255,${0.12 + 0.73 * k * k})`;
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, 1.2 + 2 * k + (!reduced && i % 3 === Math.floor(t * 8) % 3 ? 0.8 : 0), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles(list) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of list) {
      const k = 1 - p.age / p.life;
      ctx.globalAlpha = k;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * k), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // Popups are drawn in screen space so text stays upright when the world is rotated.
  function drawPopups(list, sh) {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, dpr * sh.x, dpr * sh.y);
    ctx.textAlign = 'center';
    ctx.font = '600 17px system-ui, -apple-system, "Segoe UI", sans-serif';
    for (const p of list) {
      const k = p.age / p.life;
      const q = worldToScreen(view, p.x, p.y);
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = p.color || '#ffe9b0';
      ctx.fillText(p.text, q.x, q.y - 22 - k * 30);
    }
    ctx.restore();
  }

  function draw(game, fx, t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (sky) ctx.drawImage(sky, 0, 0, cssW, cssH);
    for (const s of twinkles) {
      ctx.globalAlpha = reduced ? 0.65 : 0.3 + 0.7 * Math.max(0, Math.sin(t * s.speed + s.phase));
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    if (!game) return;
    const sh = fx.shake.offset();
    const m = viewMatrix(view, sh.x, sh.y);
    ctx.setTransform(...m.map((v) => v * dpr));
    drawArena(t);
    drawThreads(game, fx, t);
    for (const m of game.level.moons) drawMoon(m, t);
    for (const g of game.level.giants) drawGiant(g, t);
    for (const v of game.level.voids) drawVoid(v, t);
    for (const n of game.level.needles) drawNeedle(n, t);
    game.level.stars.forEach((s, i) => drawStar(s, i, game.lit[i], fx.litAt.get(i), t));
    drawTrail(game.phase === PHASE.FLIGHT ? game.trail : fx.fadingTrail);
    drawGhost(game);
    drawPad(game, t);
    drawAim(game, fx.aim, t);
    if (game.shuttle) drawShuttle(game.shuttle.x, game.shuttle.y, t);
    drawParticles(fx.particles.list);
    drawPopups(fx.popups, sh);
  }

  return { setReducedMotion: (on) => { reduced = !!on; }, resize, draw, screenToWorld, get view() { return view; } };
}
