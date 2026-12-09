import { describe, it, expect } from 'vitest';
import { LEVELS } from '../src/levels/levels.js';
import { normalizeLevel } from '../src/core/level.js';
import { createGame, PHASE } from '../src/core/game.js';
import { solve, sampleThrows, throwMask } from './solver.js';

describe('level data', () => {
  it('ships at least 4 levels with unique ids', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(4);
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);
  });
  it.each(LEVELS.map((l) => [l.id, l]))('%s is valid and has a name and hint', (_id, l) => {
    const n = normalizeLevel(l);
    expect(n.name.length).toBeGreaterThan(0);
    expect(n.hint.length).toBeGreaterThan(0);
    expect(n.stars.length).toBeGreaterThanOrEqual(3);
  });
  it.each(LEVELS.map((l) => [l.id, l]))('%s keeps bodies apart so stars are readable', (_id, l) => {
    const n = normalizeLevel(l);
    const all = [...n.stars, ...n.giants, ...n.voids];
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        expect(Math.hypot(all[i].x - all[j].x, all[i].y - all[j].y)).toBeGreaterThan(60);
      }
    }
  });
});

describe('level solvability (brute-force solver)', () => {
  const results = new Map();
  const get = (l) => {
    if (!results.has(l.id)) results.set(l.id, solve(l));
    return results.get(l.id);
  };

  it.each(LEVELS.map((l) => [l.id, l]))('%s is winnable within its launches and par is reachable', (_id, l) => {
    const r = get(l);
    expect(r.min).toBeLessThanOrEqual(l.launches);
    expect(r.min).toBeLessThanOrEqual(l.par);
  });

  it.each(LEVELS.map((l) => [l.id, l]))('%s: the solver witness wins when replayed in the real game', (_id, l) => {
    const r = get(l);
    const g = createGame(l);
    for (const t of r.seq) {
      expect(g.launch(t.vx, t.vy)).toBe(true);
      g.runThrow();
    }
    expect(g.phase).toBe(PHASE.WON);
    expect(g.result.rating).toBe(3);
  });

  it('levels get harder: one-throw solutions are rarer in the last level than the first', () => {
    const first = get(LEVELS[0]).oneThrowCount;
    const last = get(LEVELS[LEVELS.length - 1]).oneThrowCount;
    expect(last).toBeLessThan(first);
    expect(last).toBeGreaterThan(0);
  });
});

describe('solver helpers', () => {
  const tiny = { id: 't', pad: { x: 360, y: 640 }, stars: [{ x: 360, y: 300, mass: 0 }], launches: 1 };
  it('throwMask reports the stars a throw lights', () => {
    expect(throwMask(tiny, 0, -600)).toEqual({ mask: 1, won: true });
    expect(throwMask(tiny, 600, 0)).toEqual({ mask: 0, won: false });
  });
  it('sampleThrows only returns throws that light something', () => {
    const t = sampleThrows(tiny, { angleStepDeg: 10, powerStep: 0.5 });
    expect(t.length).toBeGreaterThan(0);
    expect(t.every((x) => x.mask > 0)).toBe(true);
  });
  it('solve reports Infinity for an impossible level', () => {
    // The only star sits in a corner, hidden behind a massless giant that blocks every line to it.
    const blocked = { ...tiny, stars: [{ x: 5, y: 5, mass: 0, r: 2, link: 6 }], giants: [{ x: 60, y: 60, mass: 0, r: 50 }] };
    const r = solve(blocked, { angleStepDeg: 30, powerStep: 0.5 });
    expect(r.min).toBe(Infinity);
    expect(r.seq).toEqual([]);
  });
});
