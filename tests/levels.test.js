import { describe, it, expect } from 'vitest';
import { LEVELS } from '../src/levels/levels.js';
import { normalizeLevel } from '../src/core/level.js';
import { createGame, PHASE } from '../src/core/game.js';
import { solve, sampleThrows, throwMask, difficulty } from './solver.js';
import { replay } from '../src/core/weave.js';

describe('level data', () => {
  it('ships 24 levels with unique ids', () => {
    expect(LEVELS.length).toBe(24);
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);
    expect(LEVELS[12].id).toBe('the-needle');
    expect(LEVELS.at(-1).id).toBe('night-loom');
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
    // par is exactly the fewest throws the solver can find: reachable, and not beatable at sampling resolution
    expect(r.min).toBe(l.par);
    expect(l.launches).toBe(l.par + 2);
  });

  it.each(LEVELS.map((l) => [l.id, l]))('%s: its designed witness throws win at par', (_id, l) => {
    expect(replay(l, l.witness)).toBe(l.par);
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

  const profiles = new Map();
  const prof = (l) => {
    if (!profiles.has(l.id)) profiles.set(l.id, difficulty(l));
    return profiles.get(l.id);
  };

  it('has a real difficulty curve: the first campaign falls, then the new pack teaches and climbs', () => {
    const p = LEVELS.map((l) => prof(l).p);
    const first = p.slice(0, 12);
    for (let i = 1; i < first.length; i++) expect(first[i], LEVELS[i].id).toBeLessThanOrEqual(first[i - 1] * 1.5);
    expect(first.at(-1)).toBeLessThan(first[0] / 50);
    const pack = p.slice(12);
    // A new chapter, easier than the first finale, then harder again aside from two breathers.
    expect(pack[0]).toBeGreaterThan(first.at(-1) * 5);
    const breathers = new Set(['quiet-sky', 'open-hands']);
    for (let i = 1; i < pack.length; i++) {
      const id = LEVELS[12 + i].id;
      if (breathers.has(id)) expect(pack[i], id).toBeGreaterThan(pack[i - 1]);
      else expect(pack[i], id).toBeLessThanOrEqual(pack[i - 1] * 1.5);
    }
    expect(pack.at(-1)).toBeLessThan(pack[0] / 8);
    expect(p.at(-1)).toBeLessThan(p[0] / 50);
    expect(p.every((x) => x > 0)).toBe(true);
  });

  it('mixes par 1, 2 and 3 levels, with harder pars later', () => {
    const pars = LEVELS.map((l) => l.par);
    expect(new Set(pars)).toEqual(new Set([1, 2, 3]));
    expect(pars.slice(0, 4).every((p) => p === 1)).toBe(true);
    expect(pars.slice(12, 17).every((p) => p === 1)).toBe(true);
    expect(pars.slice(-2).every((p) => p === 3)).toBe(true);
  });

  it('makes power matter: some levels need a hard throw, others a soft one', () => {
    const single = LEVELS.filter((l) => l.par === 1).map((l) => ({ id: l.id, w: prof(l).winPowers }));
    const hard = single.filter((x) => Math.min(...x.w) >= 0.4);
    const soft = single.filter((x) => Math.max(...x.w) <= 0.45);
    expect(hard.length).toBeGreaterThanOrEqual(3);
    expect(soft.length).toBeGreaterThanOrEqual(2);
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
