import { describe, it, expect } from 'vitest';
import { dailyLevel, dateKey, dailySeed, shareText } from '../src/core/daily.js';
import { normalizeLevel } from '../src/core/level.js';
import { replay, spacing } from '../src/core/weave.js';
import { WORLD } from '../src/core/physics.js';
import { assess, assessGrids } from '../src/core/solver.js';
import { MAX_ONE_THROW_SHARE } from '../src/core/daily.js';
import { solve } from './solver.js';

// 120 consecutive days starting 2027-01-01
const KEYS = Array.from({ length: 120 }, (_, i) => dateKey(new Date(2027, 0, 1 + i)));

describe('dateKey', () => {
  it('formats the local date as YYYY-MM-DD', () => {
    expect(dateKey(new Date(2026, 11, 9, 23, 30))).toBe('2026-12-09');
    expect(dateKey(new Date(2027, 0, 1))).toBe('2027-01-01');
    expect(dateKey()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it('gives each day its own seed', () => {
    expect(new Set(KEYS.map(dailySeed)).size).toBe(KEYS.length);
  });
});

describe('dailyLevel', () => {
  it('is deterministic for a date', () => {
    expect(JSON.parse(JSON.stringify(dailyLevel('2027-03-14')))).toEqual(JSON.parse(JSON.stringify(dailyLevel('2027-03-14', 800))));
  });
  it('differs between days', () => {
    const layouts = new Set(KEYS.slice(0, 30).map((k) => JSON.stringify(dailyLevel(k).stars)));
    expect(layouts.size).toBe(30);
  }, 240000);
  it('names the day and is marked as a daily', () => {
    const l = dailyLevel('2027-03-14');
    expect(l.id).toBe('daily-2027-03-14');
    expect(l.name).toBe('Daily Loom · Mar 14');
    expect(l.daily).toBe('2027-03-14');
  });
  it.each(KEYS.map((k) => [k]))('%s is valid, well spaced and winnable within par by its witness', (k) => {
    const l = dailyLevel(k);
    expect(l.fallback).toBeUndefined();
    const n = normalizeLevel(l);
    expect(n.launches).toBe(n.par + 2);
    expect(l.witness.length).toBe(n.par);
    const used = replay(l, l.witness);
    expect(used).toBeGreaterThan(0);
    expect(used).toBeLessThanOrEqual(n.par);
    const sp = spacing(l);
    expect(sp.minPair).toBeGreaterThanOrEqual(70);
    expect(sp.minPad).toBeGreaterThanOrEqual(90);
    for (const s of n.stars) {
      expect(s.x).toBeGreaterThanOrEqual(40);
      expect(s.x).toBeLessThanOrEqual(WORLD.w - 40);
    }
  });
  it('keeps the days hard: most days need 2+ throws and have 4-9 stars (R-05)', () => {
    const ls = KEYS.map((k) => dailyLevel(k));
    const count = (f) => ls.filter(f).length;
    expect(count((l) => l.par >= 2)).toBeGreaterThanOrEqual(KEYS.length * 0.6);
    expect(count((l) => l.par === 1)).toBeGreaterThanOrEqual(KEYS.length * 0.15); // still some easy days
    expect(count((l) => l.par === 3)).toBeGreaterThanOrEqual(8);
    for (const l of ls) {
      expect(l.stars.length).toBeGreaterThanOrEqual(4);
      expect(l.stars.length).toBeLessThanOrEqual(9);
      expect(l.launches).toBe(l.par + 2);
    }
    const stars = ls.reduce((a, l) => a + l.stars.length, 0) / ls.length;
    expect(stars).toBeGreaterThanOrEqual(5.5); // the old generator averaged about 3
  }, 60000);
  it('rejects par-1 days that a lucky throw can win (coarse grid)', () => {
    for (const k of KEYS.filter((_, i) => i % 6 === 0)) {
      const l = dailyLevel(k);
      if (l.par === 1) expect(assess(l).oneThrowShare).toBeLessThanOrEqual(MAX_ONE_THROW_SHARE);
    }
  }, 60000);
  it('has no cheaper solution than par on an independent finer grid, every 8th day', () => {
    for (const k of KEYS.filter((_, i) => i % 8 === 0)) {
      const l = dailyLevel(k);
      const r = solve(l, { angleStepDeg: 1, powerStep: 0.025 });
      expect(r.min, k).toBe(l.par);
      if (l.par === 1) expect(r.oneThrowCount / (r.samples * 41), k).toBeLessThan(0.04);
    }
  }, 120000);
  it('regenerates the day the re-review found solvable below par (2027-05-05, N-03)', () => {
    const l = dailyLevel('2027-05-05');
    expect(assessGrids(l).min).toBe(l.par);
  }, 60000);
  it('returns the identical object when asked again (the answer is cached)', () => {
    expect(dailyLevel('2027-02-02')).toBe(dailyLevel('2027-02-02'));
  });
  it('falls back to a safe level if no layout passes within the attempt budget', () => {
    const l = dailyLevel('2027-01-05', 0);
    expect(l.fallback).toBe(true);
    expect(replay(l, l.witness)).toBe(1);
  });
});

describe('shareText', () => {
  it('summarises a result without links', () => {
    expect(shareText('2027-01-02', 2, 1500, 2)).toBe('Starloom Daily Loom 2027-01-02\n✦✦· 1,500 pts in 2 throws');
    expect(shareText('2027-01-02', 3, 900, 1)).toMatch(/in 1 throw$/);
    expect(shareText('x', 1, 0, 1)).not.toMatch(/http/);
  });
});
