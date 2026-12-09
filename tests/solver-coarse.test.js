import { describe, it, expect } from 'vitest';
import { assess, throwMask } from '../src/core/solver.js';

const line = (extra = {}) => ({
  id: 'line',
  pad: { x: 300, y: 900 },
  stars: [{ x: 300, y: 700, mass: 0 }, { x: 300, y: 500, mass: 0 }, { x: 300, y: 300, mass: 0 }],
  launches: 3,
  ...extra,
});

describe('coarse solver (R-05)', () => {
  it('masks which stars one throw lights', () => {
    const up = throwMask(line(), 0, -600);
    expect(up).toBe(0b111);
    expect(throwMask(line(), -600, 0)).toBe(0);
  });
  it('finds a straight line is a one-throw level, with a small lucky share', () => {
    const a = assess(line());
    expect(a.min).toBe(1);
    expect(a.total).toBe(72 * 11);
    expect(a.oneThrowShare).toBeGreaterThan(0);
    expect(a.oneThrowShare).toBeLessThan(0.1);
  });
  it('finds a two-throw level and reports no cheaper solution', () => {
    // one star straight up, one straight right: no single throw lights both
    const a = assess(line({ stars: [{ x: 300, y: 600, mass: 0 }, { x: 560, y: 900, mass: 0 }] }));
    expect(a.oneThrowShare).toBe(0);
    expect(a.min).toBe(2);
  });
  it('reports Infinity when nothing within maxThrows lights every star', () => {
    const a = assess(line({ stars: [{ x: 300, y: 600, mass: 0 }, { x: 560, y: 900, mass: 0 }] }), { maxThrows: 1 });
    expect(a.min).toBe(Infinity);
  });
});
