import { describe, it, expect } from 'vitest';
import { createParticles, createShake, fitView, worldToScreen, screenToWorld, screenVecToWorld, worldVecToScreen, viewMatrix } from '../src/render/particles.js';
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

describe('fitView and view transforms', () => {
  it('rotates the portrait world on landscape screens to fill them', () => {
    const v = fitView(1280, 800, WORLD, 56, 1);
    expect(v.rot).toBe(true);
    expect(v.scale).toBeCloseTo(Math.min(1280 / WORLD.h, 744 / WORLD.w));
    expect(WORLD.h * v.scale).toBeLessThanOrEqual(1280 + 1e-9);
  });
  it('keeps the world upright on a phone and fills its width', () => {
    const v = fitView(390, 844, WORLD, 56, 1);
    expect(v.rot).toBe(false);
    expect(WORLD.w * v.scale).toBeCloseTo(390);
    expect(v.oy + WORLD.h * v.scale).toBeLessThanOrEqual(844);
  });
  it.each([[false], [true]])('round-trips points and vectors (rotated: %s)', (rot) => {
    const v = rot ? fitView(1280, 720, WORLD, 56) : fitView(390, 844, WORLD, 56);
    expect(v.rot).toBe(rot);
    const p = worldToScreen(v, 123, 456);
    const w = screenToWorld(v, p.x, p.y);
    expect(w.x).toBeCloseTo(123);
    expect(w.y).toBeCloseTo(456);
    const sv = worldVecToScreen(v, 3, -4);
    expect(screenVecToWorld(v, sv.x, sv.y)).toEqual({ x: 3, y: -4 });
    // the canvas matrix agrees with worldToScreen
    const [a, b, c, d, e, f] = viewMatrix(v);
    expect(a * 123 + c * 456 + e).toBeCloseTo(p.x);
    expect(b * 123 + d * 456 + f).toBeCloseTo(p.y);
  });
  it('puts the pad on the left when rotated (throwing up becomes throwing right)', () => {
    const v = fitView(1280, 720, WORLD, 56);
    const padS = worldToScreen(v, 300, 900);
    const topS = worldToScreen(v, 300, 100);
    expect(padS.x).toBeLessThan(topS.x);
  });
  it('never returns a negative scale', () => {
    expect(fitView(0, 0, WORLD, 56).scale).toBeGreaterThanOrEqual(0);
  });
  it('keeps the world below the HUD and inside safe-area insets', () => {
    const plain = fitView(390, 844, WORLD, 56, 1);
    const same = fitView(390, 844, WORLD, 56, 1, { top: 0, right: 0, bottom: 0, left: 0 });
    expect(same).toEqual(plain);
    const inset = fitView(390, 844, WORLD, 56, 1, { top: 47, right: 0, bottom: 34, left: 0 });
    expect(inset.rot).toBe(false);
    expect(inset.oy).toBeGreaterThanOrEqual(56 + 47);
    expect(inset.oy + WORLD.h * inset.scale).toBeLessThanOrEqual(844 - 34 + 1e-6);
    const side = fitView(800, 400, WORLD, 0, 1, { top: 0, right: 20, bottom: 0, left: 40 });
    expect(side.ox).toBeGreaterThanOrEqual(40);
    expect(side.ox + WORLD.h * side.scale).toBeLessThanOrEqual(800 - 20 + 1e-6);
  });
});

describe('ui text', () => {
  it('explains every way a throw can end', () => {
    for (const r of ['lost', 'timeout', 'giant', 'void', 'needle']) expect(reasonText(r)).toBe(REASONS[r]);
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
