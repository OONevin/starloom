import { describe, it, expect } from 'vitest';
import { createGame, PHASE, TRAIL_MAX, PREVIEW_SECONDS } from '../src/core/game.js';
import { LAUNCH_BONUS } from '../src/core/scoring.js';

// Massless stars so the shuttle flies straight and the outcomes are easy to reason about.
const lineLevel = (extra = {}) => ({
  id: 'line',
  pad: { x: 360, y: 640 },
  stars: [
    { x: 360, y: 420, mass: 0 },
    { x: 360, y: 200, mass: 0 },
  ],
  launches: 3,
  par: 1,
  ...extra,
});
const UP = [0, -600];
const LEFT = [-600, 0];

describe('createGame', () => {
  it('starts in the aiming phase with all launches', () => {
    const g = createGame(lineLevel());
    expect(g.phase).toBe(PHASE.AIMING);
    expect(g.launchesLeft()).toBe(3);
    expect(g.litCount()).toBe(0);
    expect(g.score).toBe(0);
  });

  it('rejects invalid level data', () => {
    expect(() => createGame({ id: 'bad' })).toThrow();
  });

  it('wins in one throw, scoring the chain and unused launches', () => {
    const g = createGame(lineLevel());
    expect(g.launch(...UP)).toBe(true);
    expect(g.phase).toBe(PHASE.FLIGHT);
    g.runThrow();
    expect(g.phase).toBe(PHASE.WON);
    expect(g.litOrder).toEqual([0, 1]);
    expect(g.threads).toEqual([[0, 1]]);
    expect(g.result).toEqual({ score: 100 + 200 + 2 * LAUNCH_BONUS, bonus: 2 * LAUNCH_BONUS, rating: 3, launchesUsed: 1 });
    expect(g.score).toBe(g.result.score);
    const types = g.drainEvents().map((e) => e.type);
    expect(types).toEqual(['launch', 'light', 'light', 'win']);
    expect(g.drainEvents()).toEqual([]);
    expect(g.shuttle).toBeNull();
  });

  it('reports chain position and the previous star on each light event', () => {
    const g = createGame(lineLevel());
    g.launch(...UP);
    g.runThrow();
    const lights = g.drainEvents().filter((e) => e.type === 'light');
    expect(lights[0]).toMatchObject({ index: 0, chain: 1, points: 100, from: -1 });
    expect(lights[1]).toMatchObject({ index: 1, chain: 2, points: 200, from: 0 });
  });

  it('returns to aiming after a miss and keeps lit stars and threads across throws', () => {
    const g = createGame({
      id: 'two',
      pad: { x: 360, y: 640 },
      stars: [
        { x: 360, y: 400, mass: 0 },
        { x: 100, y: 640, mass: 0 },
      ],
      launches: 3,
      par: 2,
    });
    g.launch(...UP);
    g.runThrow();
    expect(g.phase).toBe(PHASE.AIMING);
    expect(g.litOrder).toEqual([0]);
    const ev = g.drainEvents();
    expect(ev.at(-1)).toMatchObject({ type: 'throwEnd', reason: 'lost', chain: 1 });
    g.launch(...LEFT);
    g.runThrow();
    expect(g.phase).toBe(PHASE.WON);
    expect(g.threads).toEqual([[0, 1]]);
    // second throw's first star is chain 1 again
    expect(g.score).toBe(100 + 100 + LAUNCH_BONUS);
    expect(g.result.rating).toBe(3);
  });

  it('loses when launches run out, and refuses further launches', () => {
    const g = createGame(lineLevel({ launches: 2, par: 1 }));
    g.launch(...LEFT);
    g.runThrow();
    g.launch(...LEFT);
    g.runThrow();
    expect(g.phase).toBe(PHASE.LOST);
    const ev = g.drainEvents();
    expect(ev.at(-1)).toEqual({ type: 'lose', lit: 0, total: 2 });
    expect(g.launch(...UP)).toBe(false);
  });

  it('ends the throw on a giant core', () => {
    const g = createGame(lineLevel({ giants: [{ x: 360, y: 520, mass: 0, r: 20 }] }));
    g.launch(...UP);
    g.runThrow();
    expect(g.drainEvents().at(-1)).toMatchObject({ type: 'throwEnd', reason: 'giant' });
    expect(g.litCount()).toBe(0);
  });

  it('ends the throw on a void', () => {
    const g = createGame(lineLevel({ voids: [{ x: 360, y: 520, mass: 0, r: 20 }] }));
    g.launch(...UP);
    g.runThrow();
    expect(g.drainEvents().at(-1)).toMatchObject({ type: 'throwEnd', reason: 'void' });
  });

  it('flies through a moon and the moon bends the throw', () => {
    const straight = createGame(lineLevel());
    straight.launch(...UP);
    for (let i = 0; i < 80; i++) straight.tick();
    const bent = createGame(lineLevel({ moons: [{ x: 430, y: 500, mass: 8, r: 30 }] }));
    bent.launch(...UP);
    for (let i = 0; i < 80; i++) bent.tick();
    expect(bent.phase).toBe(PHASE.FLIGHT);
    expect(bent.shuttle.x).toBeGreaterThan(straight.shuttle.x);
  });

  it('ends the throw on a needle and the needle does not pull', () => {
    const g = createGame(lineLevel({ needles: [{ x: 360, y: 520, r: 14 }] }));
    g.launch(...UP);
    g.runThrow();
    expect(g.drainEvents().at(-1)).toMatchObject({ type: 'throwEnd', reason: 'needle' });
    const past = createGame(lineLevel({ needles: [{ x: 520, y: 400, r: 10 }] }));
    past.launch(...UP);
    for (let i = 0; i < 40; i++) past.tick();
    expect(past.shuttle.x).toBeCloseTo(360, 0);
  });

  it('a void pushes the shuttle away', () => {
    const g = createGame(lineLevel({ voids: [{ x: 400, y: 400, mass: -3, r: 10 }] }));
    g.launch(...UP);
    for (let i = 0; i < 40; i++) g.tick();
    expect(g.shuttle.x).toBeLessThan(360);
  });

  it('ends the throw after the maximum flight time', () => {
    const g = createGame(lineLevel({ maxFlight: 0.1 }));
    g.launch(...UP);
    const steps = g.runThrow();
    expect(steps).toBe(12);
    expect(g.drainEvents().at(-1)).toMatchObject({ type: 'throwEnd', reason: 'timeout' });
  });

  it('caps the trail length', () => {
    const g = createGame(lineLevel({ stars: [{ x: 50, y: 50, mass: 0 }] }));
    g.launch(1, -1);
    for (let i = 0; i < TRAIL_MAX + 50; i++) g.tick();
    expect(g.trail.length).toBe(TRAIL_MAX);
  });

  it('ignores launches during flight and non-finite input', () => {
    const g = createGame(lineLevel());
    expect(g.launch(NaN, 0)).toBe(false);
    expect(g.launch(0, Infinity)).toBe(false);
    g.launch(...UP);
    expect(g.launch(...UP)).toBe(false);
    expect(g.launchesUsed).toBe(1);
  });

  it('tick does nothing outside flight', () => {
    const g = createGame(lineLevel());
    g.tick();
    expect(g.phase).toBe(PHASE.AIMING);
    expect(g.events).toEqual([]);
  });

  it('runThrow respects maxSteps', () => {
    const g = createGame(lineLevel());
    g.launch(...UP);
    expect(g.runThrow(3)).toBe(3);
    expect(g.phase).toBe(PHASE.FLIGHT);
  });

  it('restart resets score, launches, lit stars and threads', () => {
    const g = createGame(lineLevel());
    g.launch(...UP);
    g.runThrow();
    g.drainEvents();
    g.restart();
    expect(g.phase).toBe(PHASE.AIMING);
    expect(g.score).toBe(0);
    expect(g.launchesLeft()).toBe(3);
    expect(g.lit.every((l) => !l)).toBe(true);
    expect(g.litOrder).toEqual([]);
    expect(g.threads).toEqual([]);
    expect(g.result).toBeNull();
    expect(g.trail).toEqual([]);
    expect(g.drainEvents()).toEqual([{ type: 'restart' }]);
  });

  it('restart works mid-flight', () => {
    const g = createGame(lineLevel());
    g.launch(...UP);
    g.tick();
    g.restart();
    expect(g.shuttle).toBeNull();
    expect(g.phase).toBe(PHASE.AIMING);
  });

  it('previews the path from the pad', () => {
    const g = createGame(lineLevel());
    const pts = g.preview(...UP, 0.2);
    expect(pts[0]).toEqual({ x: 360, y: 640 });
    expect(pts.at(-1).y).toBeLessThan(640);
    expect(g.preview(...UP).length).toBeGreaterThan(pts.length);
  });
});

describe('preview matches the real flight (R-07)', () => {
  const lvl = { id: 'p', pad: { x: 360, y: 640 }, stars: [{ x: 360, y: 400, mass: 0 }, { x: 360, y: 200, mass: 0 }], launches: 1 };
  it('flies through a star core instead of stopping at it', () => {
    const g = createGame(lvl);
    const pts = g.preview(0, -400, 1.5);
    expect(pts.at(-1).y).toBeLessThan(400); // passed the star at y = 400 (core radius 13)
    expect(pts.some((p) => Math.abs(p.y - 400) < 13)).toBe(true);
  });
  it('still stops at a giant core', () => {
    const g = createGame({ ...lvl, giants: [{ x: 360, y: 500, mass: 0, r: 20 }] });
    const pts = g.preview(0, -400, 1.5);
    expect(pts.at(-1).y).toBeGreaterThan(470);
  });
  it('ends at the same place as the real flight on a real level', async () => {
    const { LEVELS } = await import('../src/levels/levels.js');
    for (const l of LEVELS.slice(0, 6)) {
      const g = createGame(l);
      const v = { vx: 40, vy: -300 };
      const pts = g.preview(v.vx, v.vy, 0.4);
      g.launch(v.vx, v.vy);
      for (let i = 0; i < Math.round(0.4 / (1 / 120)) && g.phase === 'flight'; i++) g.tick();
      if (g.phase !== 'flight') continue;
      const last = pts.at(-1);
      expect(Math.hypot(last.x - g.shuttle.x, last.y - g.shuttle.y)).toBeLessThan(8);
    }
  });
});

describe('feedback on a miss (R-06)', () => {
  const run = (g) => { for (let i = 0; i < 4000 && g.phase === PHASE.FLIGHT; i++) g.tick(); };
  it('remembers the whole path of the last throw, not just the tail of the trail', () => {
    const g = createGame(lineLevel({ giants: [] }));
    g.launch(...LEFT); // flies off the left edge
    run(g);
    expect(g.phase).toBe(PHASE.AIMING);
    expect(g.lastPath.length).toBeGreaterThan(5);
    expect(g.lastPath[0]).toEqual({ x: 360, y: 640 });
    expect(g.lastEnd.reason).toBe('lost');
    expect(g.lastPath.at(-1)).toEqual({ x: g.lastEnd.x, y: g.lastEnd.y });
    expect(g.lastPath.length).toBeGreaterThanOrEqual(g.trail.length / 3);
  });
  it('clears the ghost on the next launch and on restart', () => {
    const g = createGame(lineLevel());
    g.launch(...LEFT);
    run(g);
    expect(g.lastPath.length).toBeGreaterThan(0);
    g.launch(...UP);
    expect(g.lastPath).toEqual([]);
    g.restart();
    expect(g.lastPath).toEqual([]);
    expect(g.lastEnd).toBeNull();
  });
  it('previews one second, still far short of a whole throw', () => {
    expect(PREVIEW_SECONDS).toBe(1);
    const g = createGame(lineLevel());
    const pts = g.preview(0, -230);
    const steps = (pts.length - 1) * 4;
    expect(steps).toBeLessThanOrEqual(Math.round(PREVIEW_SECONDS * 120));
    expect(steps).toBeLessThan(Math.round(g.level.maxFlight * 120) / 2);
  });
});
