import { describe, it, expect } from 'vitest';
import { accelAt, step, isOutOfBounds, hitBody, predictPath, DT, G, WORLD } from '../src/core/physics.js';

describe('accelAt', () => {
  it('is zero with no bodies', () => {
    expect(accelAt(10, 10, [])).toEqual({ ax: 0, ay: 0 });
  });
  it('points toward an attracting body', () => {
    const { ax, ay } = accelAt(0, 0, [{ x: 100, y: 0, mass: 1 }]);
    expect(ax).toBeGreaterThan(0);
    expect(ay).toBeCloseTo(0);
  });
  it('points away from a repelling (negative mass) body', () => {
    const { ax } = accelAt(0, 0, [{ x: 100, y: 0, mass: -1 }]);
    expect(ax).toBeLessThan(0);
  });
  it('follows the inverse-square law far from the body', () => {
    const a1 = accelAt(0, 0, [{ x: 200, y: 0, mass: 1 }]).ax;
    const a2 = accelAt(0, 0, [{ x: 400, y: 0, mass: 1 }]).ax;
    expect(a1 / a2).toBeCloseTo(4, 1);
    expect(a1).toBeCloseTo(G / 200 ** 2, -1);
  });
  it('stays finite at the centre of a body (softening)', () => {
    const { ax, ay } = accelAt(50, 50, [{ x: 50, y: 50, mass: 10 }]);
    expect(Number.isFinite(ax) && Number.isFinite(ay)).toBe(true);
    expect(ax).toBe(0);
  });
  it('sums contributions (symmetric bodies cancel)', () => {
    const { ax, ay } = accelAt(0, 0, [
      { x: 100, y: 0, mass: 2 },
      { x: -100, y: 0, mass: 2 },
    ]);
    expect(ax).toBeCloseTo(0);
    expect(ay).toBeCloseTo(0);
  });
});

describe('step', () => {
  it('moves in a straight line without bodies', () => {
    const p = { x: 0, y: 0, vx: 120, vy: -60 };
    for (let i = 0; i < 120; i++) step(p, []);
    expect(p.x).toBeCloseTo(120);
    expect(p.y).toBeCloseTo(-60);
  });
  it('is deterministic', () => {
    const bodies = [{ x: 300, y: 300, mass: 4 }];
    const run = () => {
      const p = { x: 100, y: 500, vx: 200, vy: -300 };
      for (let i = 0; i < 500; i++) step(p, bodies);
      return p;
    };
    expect(run()).toEqual(run());
  });
  it('uses the default fixed step', () => {
    const p = step({ x: 0, y: 0, vx: 1 / DT, vy: 0 }, []);
    expect(p.x).toBeCloseTo(1);
  });
  it('keeps a near-circular orbit bound for a full turn', () => {
    const body = { x: 0, y: 0, mass: 4 };
    const r = 120;
    const v = Math.sqrt((G * body.mass) / r);
    const p = { x: r, y: 0, vx: 0, vy: v };
    let minR = Infinity;
    let maxR = 0;
    const period = (2 * Math.PI * r) / v;
    for (let t = 0; t < period; t += DT) {
      step(p, [body]);
      const d = Math.hypot(p.x, p.y);
      minR = Math.min(minR, d);
      maxR = Math.max(maxR, d);
    }
    expect(minR).toBeGreaterThan(r * 0.85);
    expect(maxR).toBeLessThan(r * 1.15);
  });
});

describe('bounds and hits', () => {
  it('detects leaving the world with a margin', () => {
    expect(isOutOfBounds(-10, 10, 0)).toBe(true);
    expect(isOutOfBounds(-10, 10, 20)).toBe(false);
    expect(isOutOfBounds(WORLD.w + 1, 0, 0)).toBe(true);
    expect(isOutOfBounds(0, WORLD.h + 200)).toBe(true);
    expect(isOutOfBounds(360, 360)).toBe(false);
  });
  it('finds the body whose core contains the point', () => {
    const bodies = [
      { x: 0, y: 0, r: 5 },
      { x: 100, y: 100, r: 20 },
    ];
    expect(hitBody(110, 110, bodies)).toBe(1);
    expect(hitBody(3, 4, bodies)).toBe(0);
    expect(hitBody(50, 50, bodies)).toBe(-1);
  });
});

describe('predictPath', () => {
  it('samples a straight path', () => {
    const pts = predictPath(0, 360, 120, 0, [], 1, 12);
    expect(pts[0]).toEqual({ x: 0, y: 360 });
    expect(pts.length).toBe(11);
    expect(pts.at(-1).x).toBeCloseTo(120);
  });
  it('stops at a collision', () => {
    const pts = predictPath(100, 360, 300, 0, [{ x: 200, y: 360, mass: 0, r: 10 }], 2);
    expect(pts.at(-1).x).toBeLessThanOrEqual(200);
    expect(pts.at(-1).x).toBeGreaterThan(185);
  });
  it('stops when leaving the play area', () => {
    const pts = predictPath(700, 360, 600, 0, [], 2);
    expect(pts.length).toBeLessThan(5);
  });
  it('handles zero duration', () => {
    expect(predictPath(1, 2, 3, 4, [], 0)).toEqual([{ x: 1, y: 2 }]);
  });
});
