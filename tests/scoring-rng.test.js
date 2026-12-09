import { describe, it, expect } from 'vitest';
import { chainPoints, launchBonus, rating, STAR_POINTS, LAUNCH_BONUS } from '../src/core/scoring.js';
import { mulberry32, hashString } from '../src/core/rng.js';
import { len, dist, dist2, clamp, lerp } from '../src/core/vec.js';

describe('scoring', () => {
  it('rewards longer chains', () => {
    expect(chainPoints(1)).toBe(STAR_POINTS);
    expect(chainPoints(3)).toBe(3 * STAR_POINTS);
    expect(chainPoints(0)).toBe(STAR_POINTS);
  });
  it('gives a bonus per unused launch', () => {
    expect(launchBonus(2)).toBe(2 * LAUNCH_BONUS);
    expect(launchBonus(-1)).toBe(0);
  });
  it('rates against par', () => {
    expect(rating(1, 1)).toBe(3);
    expect(rating(2, 1)).toBe(2);
    expect(rating(3, 1)).toBe(1);
    expect(rating(2, 2)).toBe(3);
  });
});

describe('rng', () => {
  it('is reproducible for a seed and in [0, 1)', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
  it('differs between seeds', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
  it('hashes strings stably', () => {
    expect(hashString('starloom')).toBe(hashString('starloom'));
    expect(hashString('a')).not.toBe(hashString('b'));
    expect(hashString('')).toBe(0x811c9dc5);
  });
});

describe('vec helpers', () => {
  it('computes lengths and distances', () => {
    expect(len(3, 4)).toBe(5);
    expect(dist(0, 0, 3, 4)).toBe(5);
    expect(dist2(0, 0, 3, 4)).toBe(25);
  });
  it('clamps and interpolates', () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(0.5, 0, 1)).toBe(0.5);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
  });
});
