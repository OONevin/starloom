// Deterministic point-mass gravity. No DOM, no randomness.
// Canonical play area is portrait. Landscape screens show it rotated 90 degrees (see render/particles.js fitView);
// a rotation is an isometry, so the physics and every level are unchanged by it.
export const WORLD = Object.freeze({ w: 600, h: 960 });
export const DT = 1 / 120; // fixed simulation step (seconds)
export const G = 1.5e6; // gravity constant: mu = G * mass
export const SOFTENING = 12; // avoids infinite acceleration near a body centre
export const OUT_MARGIN = 140; // how far outside the world the shuttle may drift before the throw ends

/** Gravitational acceleration at (x, y) from bodies [{x, y, mass}]. */
export function accelAt(x, y, bodies) {
  let ax = 0;
  let ay = 0;
  const e2 = SOFTENING * SOFTENING;
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    const dx = b.x - x;
    const dy = b.y - y;
    const r2 = dx * dx + dy * dy + e2;
    const inv = (G * b.mass) / (r2 * Math.sqrt(r2));
    ax += dx * inv;
    ay += dy * inv;
  }
  return { ax, ay };
}

/** Advance a body {x, y, vx, vy} by one step (semi-implicit Euler). Mutates and returns it. */
export function step(p, bodies, dt = DT) {
  const { ax, ay } = accelAt(p.x, p.y, bodies);
  p.vx += ax * dt;
  p.vy += ay * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  return p;
}

export function isOutOfBounds(x, y, margin = OUT_MARGIN, world = WORLD) {
  return x < -margin || y < -margin || x > world.w + margin || y > world.h + margin;
}

/** Index of the first body whose core (radius r) contains (x, y), or -1. */
export function hitBody(x, y, bodies) {
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    const dx = b.x - x;
    const dy = b.y - y;
    if (dx * dx + dy * dy <= b.r * b.r) return i;
  }
  return -1;
}

/**
 * Predict the path from (x, y) with velocity (vx, vy) for `seconds`.
 * `bodies` all pull (or push); only `solids` (default: all of them) end the path. Stops early at a collision or
 * when leaving the play area. Returns sampled points.
 */
export function predictPath(x, y, vx, vy, bodies, seconds, sampleEvery = 4, solids = bodies) {
  const p = { x, y, vx, vy };
  const steps = Math.max(0, Math.round(seconds / DT));
  const pts = [{ x, y }];
  for (let i = 1; i <= steps; i++) {
    step(p, bodies);
    if (hitBody(p.x, p.y, solids) !== -1 || isOutOfBounds(p.x, p.y, 0)) {
      pts.push({ x: p.x, y: p.y });
      break;
    }
    if (i % sampleEvery === 0) pts.push({ x: p.x, y: p.y });
  }
  return pts;
}
