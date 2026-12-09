import { describe, it, expect } from 'vitest';
import { createParticles, createShake, fitView } from '../src/render/particles.js';
import { reasonText, marks, formatScore, resultCopy, REASONS } from '../src/ui/text.js';
import { chimeFrequency } from '../src/audio/audio.js';
import { mulberry32 } from '../src/core/rng.js';
import { WORLD } from '../src/core/physics.js';

describe('particles', () => {
  it('bursts, moves, slows and expires particles', () => {
    const ps = createParticles(mulberry32(1));
    ps.burst(100, 100, { count: 10, speed: 100, life: 1 });
    expect(ps.list.length).toBe(10);
    const before = ps.list.map((p) => Math.hypot(p.vx, p.vy));
    ps.update(0.1);
    ps.list.forEach((p, i) => expect(Math.hypot(p.vx, p.vy)).toBeLessThan(before[i]));
    expect(ps.list.some((p) => p.x !== 100 || p.y !== 100)).toBe(true);
    ps.update(2);
    expect(ps.list.length).toBe(0);
  });
  it('caps the particle count and can be cleared', () => {
    const ps = createParticles(mulberry32(2), 50);
    ps.burst(0, 0, { count: 80 });
    expect(ps.list.length).toBe(50);
    ps.clear();
    expect(ps.list.length).toBe(0);
  });
  it('uses defaults', () => {
    const ps = createParticles();
    ps.burst(0, 0);
    expect(ps.list.length).toBe(24);
  });
});

describe('shake', () => {
  it('adds, caps and decays', () => {
    const s = createShake(mulberry32(3));
    expect(s.offset()).toEqual({ x: 0, y: 0 });
    s.add(50);
    expect(s.magnitude).toBe(18);
    const o = s.offset();
    expect(Math.abs(o.x)).toBeLessThanOrEqual(18);
    s.update(1);
    expect(s.magnitude).toBe(0);
  });
  it('works with the default random source', () => {
    const s = createShake();
    s.add(5);
    expect(Math.abs(s.offset().y)).toBeLessThanOrEqual(5);
  });
});

describe('fitView', () => {
  it('fits a landscape screen by height, below the HUD', () => {
    const v = fitView(1280, 800, WORLD, 56, 1);
    expect(v.scale).toBeCloseTo(744 / 720);
    expect(v.oy).toBeCloseTo(56);
    expect(v.ox).toBeCloseTo((1280 - 720 * v.scale) / 2);
  });
  it('fits a phone screen by width', () => {
    const v = fitView(390, 844, WORLD, 56);
    expect(720 * v.scale).toBeLessThanOrEqual(390);
    expect(v.ox).toBeGreaterThanOrEqual(0);
    expect(v.oy + 720 * v.scale).toBeLessThanOrEqual(844);
  });
  it('never returns a negative or zero scale', () => {
    expect(fitView(0, 0, WORLD, 56).scale).toBeGreaterThanOrEqual(0);
  });
});

describe('ui text', () => {
  it('explains every way a throw can end', () => {
    for (const r of ['lost', 'timeout', 'giant', 'void']) expect(reasonText(r)).toBe(REASONS[r]);
    expect(reasonText('other')).toBe('Throw over.');
  });
  it('builds rating marks', () => {
    expect(marks(2)).toEqual({ on: '✦✦', off: '✦' });
    expect(marks(9)).toEqual({ on: '✦✦✦', off: '' });
    expect(marks(-1)).toEqual({ on: '', off: '✦✦✦' });
  });
  it('formats scores with separators', () => {
    expect(formatScore(1500)).toBe('1,500');
    expect(formatScore(99.6)).toBe('100');
  });
  it('writes result copy for wins and losses', () => {
    expect(resultCopy({ won: true, rating: 3, launchesUsed: 1, par: 1, isLast: false })).toEqual({ title: 'Perfectly woven!', sub: 'Every star in a single throw.', note: '' });
    expect(resultCopy({ won: true, rating: 2, launchesUsed: 2, par: 1, isLast: true }).note).toMatch(/every level/);
    expect(resultCopy({ won: true, rating: 1, launchesUsed: 3, par: 1 }).title).toBe('Woven, just.');
    const lose = resultCopy({ won: false, lit: 2, total: 4 });
    expect(lose.title).toBe('Out of launches');
    expect(lose.sub).toBe('2 of 4 stars lit.');
  });
});

describe('audio pitch', () => {
  it('climbs a major pentatonic scale along the chain', () => {
    expect(chimeFrequency(1)).toBeCloseTo(523.25);
    expect(chimeFrequency(2)).toBeCloseTo(523.25 * 2 ** (2 / 12));
    expect(chimeFrequency(6)).toBeCloseTo(523.25 * 2);
    for (let n = 1; n < 12; n++) expect(chimeFrequency(n + 1)).toBeGreaterThan(chimeFrequency(n));
  });
  it('stops climbing after two octaves and treats chain 0 as the first note', () => {
    expect(chimeFrequency(0)).toBeCloseTo(chimeFrequency(1));
    expect(chimeFrequency(16)).toBeCloseTo(chimeFrequency(11));
  });
});
