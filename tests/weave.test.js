import { describe, it, expect } from 'vitest';
import { tracePath, placeStars, spacing, replay, buildLevel } from '../src/core/weave.js';
import { WORLD } from '../src/core/physics.js';

const pad = { x: 300, y: 900 };

describe('tracePath', () => {
  it('follows a straight throw and stops near the edge', () => {
    const pts = tracePath(pad, 0, -500, [], []);
    expect(pts[0]).toEqual({ x: 300, y: 900, s: 0 });
    const last = pts.at(-1);
    expect(last.y).toBeGreaterThanOrEqual(30);
    expect(last.y).toBeLessThan(40);
    expect(last.s).toBeCloseTo(900 - last.y);
  });
  it('stops at a solid body', () => {
    const solid = [{ x: 300, y: 600, r: 20, mass: 0 }];
    const pts = tracePath(pad, 0, -500, solid, solid);
    expect(pts.at(-1).y).toBeGreaterThan(600);
  });
});

describe('placeStars and buildLevel', () => {
  it('places stars along the throw at the given fractions', () => {
    const stars = placeStars({ pad }, [{ deg: 270, power: 0.5, fracs: [0.25, 0.5, 0.75] }], { starMass: 0 });
    expect(stars.length).toBe(3);
    for (const s of stars) expect(s.x).toBe(300);
    expect(stars[0].y).toBeGreaterThan(stars[1].y);
  });
  it('returns null for a throw that cannot move', () => {
    const blocked = { pad, giants: [{ x: 300, y: 880, mass: 0, r: 40 }] };
    expect(placeStars(blocked, [{ deg: 270, power: 0.5, fracs: [0.5] }])).toBeNull();
    expect(buildLevel(blocked, [{ deg: 270, power: 0.5, fracs: [0.5] }])).toBeNull();
  });
  it('builds a winnable level that carries its witness', () => {
    const base = { pad, giants: [{ x: 200, y: 500, mass: 6, r: 22 }] };
    const throws = [{ deg: 290, power: 0.5, fracs: [0.2, 0.5, 0.8] }];
    const lvl = buildLevel(base, throws);
    expect(lvl.witness).toEqual([{ deg: 290, power: 0.5 }]);
    expect(lvl.id).toBe('woven');
    expect(replay(lvl, lvl.witness)).toBe(1);
  });
  it('rejects layouts with stars too close, near the pad or near the edge', () => {
    const base = { pad };
    expect(buildLevel(base, [{ deg: 270, power: 0.5, fracs: [0.4, 0.42] }])).toBeNull();
    expect(buildLevel(base, [{ deg: 270, power: 0.5, fracs: [0.02, 0.5] }])).toBeNull();
    expect(buildLevel(base, [{ deg: 270, power: 0.5, fracs: [0.5, 0.995] }], { edge: 60 })).toBeNull();
  });
  it('rejects a witness that does not win', () => {
    // a void right after the second star ends the throw before the third star can be lit
    const base = { pad, voids: [{ x: 300, y: 420, mass: 0, r: 15 }] };
    const lvl = { id: 'v', ...base, stars: [{ x: 300, y: 700 }, { x: 300, y: 300 }] };
    expect(replay(lvl, [{ deg: 270, power: 0.5 }])).toBe(0);
  });
  it('replay stops when out of launches', () => {
    const lvl = { id: 'z', pad, stars: [{ x: 30, y: 30 }], launches: 1 };
    expect(replay(lvl, [{ deg: 270, power: 0.5 }, { deg: 270, power: 0.5 }])).toBe(0);
  });
  it('builds a level that fails to normalise as null', () => {
    const base = { pad: { x: -10, y: 900 } };
    expect(buildLevel(base, [{ deg: 300, power: 0.5, fracs: [0.3, 0.7] }])).toBeNull();
  });
});

describe('spacing', () => {
  it('measures the closest pair and the closest body to the pad', () => {
    const sp = spacing({ pad, stars: [{ x: 300, y: 700 }, { x: 300, y: 600 }], giants: [{ x: 100, y: 600 }] });
    expect(sp.minPair).toBe(100);
    expect(sp.minPad).toBe(200);
    expect(WORLD.w).toBe(600);
  });
});
