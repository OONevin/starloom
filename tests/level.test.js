import { describe, it, expect } from 'vitest';
import { normalizeLevel, DEFAULTS } from '../src/core/level.js';

const base = () => ({
  id: 'x',
  pad: { x: 360, y: 640 },
  stars: [{ x: 360, y: 300 }],
});

describe('normalizeLevel', () => {
  it('fills defaults', () => {
    const l = normalizeLevel(base());
    expect(l.name).toBe('x');
    expect(l.hint).toBe('');
    expect(l.launches).toBe(3);
    expect(l.par).toBe(3);
    expect(l.maxFlight).toBe(DEFAULTS.maxFlight);
    expect(l.giants).toEqual([]);
    expect(l.voids).toEqual([]);
    expect(l.moons).toEqual([]);
    expect(l.needles).toEqual([]);
    expect(l.stars[0]).toEqual({ x: 360, y: 300, mass: DEFAULTS.starMass, r: DEFAULTS.starR, link: DEFAULTS.starR + DEFAULTS.linkPad });
  });
  it('keeps giants and voids with their defaults', () => {
    const l = normalizeLevel({ ...base(), giants: [{ x: 100, y: 100 }], voids: [{ x: 600, y: 100, mass: -1 }] });
    expect(l.giants[0]).toEqual({ x: 100, y: 100, mass: DEFAULTS.giantMass, r: DEFAULTS.giantR });
    expect(l.voids[0].mass).toBe(-1);
    expect(l.voids[0].r).toBe(DEFAULTS.voidR);
  });
  it.each([
    ['null', null, /object/],
    ['missing id', { pad: { x: 1, y: 1 }, stars: [{ x: 1, y: 1 }] }, /id/],
    ['missing pad', { id: 'a', stars: [{ x: 1, y: 1 }] }, /pad/],
    ['pad outside', { id: 'a', pad: { x: -5, y: 1 }, stars: [{ x: 300, y: 300 }] }, /outside/],
    ['no stars', { id: 'a', pad: { x: 1, y: 1 }, stars: [] }, /star/],
    ['star not a number', { ...base(), stars: [{ x: 'a', y: 1 }] }, /finite/],
    ['star outside', { ...base(), stars: [{ x: 900, y: 1 }] }, /outside/],
    ['negative star mass', { ...base(), stars: [{ x: 300, y: 300, mass: -1 }] }, /negative/],
    ['link inside core', { ...base(), stars: [{ x: 300, y: 300, r: 20, link: 10 }] }, /link/],
    ['body on the pad', { ...base(), giants: [{ x: 360, y: 630 }] }, /too close/],
    ['zero radius void', { ...base(), voids: [{ x: 100, y: 100, r: 0 }] }, /radius/],
    ['moon that pushes', { ...base(), moons: [{ x: 100, y: 200, mass: -1 }] }, /positive/],
    ['needle on the pad', { ...base(), needles: [{ x: 360, y: 640, r: 8 }] }, /too close/],
    ['bad launches', { ...base(), launches: 0 }, /launches/],
    ['fractional launches', { ...base(), launches: 1.5 }, /launches/],
    ['par above launches', { ...base(), launches: 2, par: 3 }, /par/],
  ])('rejects %s', (_name, raw, msg) => {
    expect(() => normalizeLevel(raw)).toThrow(msg);
  });
});
