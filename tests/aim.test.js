import { describe, it, expect } from 'vitest';
import { dragToVelocity, aimToVelocity, velocityToAim, speedForPower, MIN_DRAG, MAX_DRAG, MIN_SPEED, MAX_SPEED } from '../src/core/aim.js';

describe('dragToVelocity', () => {
  it('cancels very short drags', () => {
    expect(dragToVelocity(0, 0)).toBeNull();
    expect(dragToVelocity(MIN_DRAG - 1, 0)).toBeNull();
  });
  it('throws opposite to the drag (slingshot)', () => {
    const v = dragToVelocity(0, 100);
    expect(v.vy).toBeLessThan(0);
    expect(v.vx).toBeCloseTo(0);
  });
  it('maps the minimum drag to the minimum speed', () => {
    const v = dragToVelocity(-MIN_DRAG, 0);
    expect(v.vx).toBeCloseTo(MIN_SPEED);
    expect(v.power).toBe(0);
  });
  it('caps power at the maximum drag', () => {
    const v = dragToVelocity(-MAX_DRAG * 3, 0);
    expect(v.power).toBe(1);
    expect(Math.hypot(v.vx, v.vy)).toBeCloseTo(MAX_SPEED);
  });
});

describe('keyboard aim', () => {
  it('converts angle and power to velocity', () => {
    const v = aimToVelocity(-Math.PI / 2, 1);
    expect(v.vx).toBeCloseTo(0);
    expect(v.vy).toBeCloseTo(-MAX_SPEED);
  });
  it('clamps power', () => {
    expect(aimToVelocity(0, 5).power).toBe(1);
    expect(aimToVelocity(0, -1).vx).toBeCloseTo(MIN_SPEED);
  });
  it('round-trips through velocityToAim', () => {
    const v = aimToVelocity(1.1, 0.37);
    const a = velocityToAim(v.vx, v.vy);
    expect(a.angle).toBeCloseTo(1.1);
    expect(a.power).toBeCloseTo(0.37);
  });
  it('speedForPower is monotonic', () => {
    expect(speedForPower(0)).toBe(MIN_SPEED);
    expect(speedForPower(0.5)).toBeGreaterThan(speedForPower(0.25));
  });
});
