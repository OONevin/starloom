// Game state machine for one level. Pure logic: renderer, audio and input only read state and events.
import { DT, step, hitBody, isOutOfBounds, predictPath } from './physics.js';
import { normalizeLevel } from './level.js';
import { chainPoints, launchBonus, rating } from './scoring.js';

export const PHASE = Object.freeze({ AIMING: 'aiming', FLIGHT: 'flight', WON: 'won', LOST: 'lost' });
export const TRAIL_MAX = 90;
export const PREVIEW_SECONDS = 1.0; // R-06: twice as far as before, with a distance fade in the renderer
const PATH_EVERY = 3; // the remembered path keeps every 3rd step

export function createGame(rawLevel) {
  const level = normalizeLevel(rawLevel);
  const bodies = [...level.stars, ...level.giants, ...level.voids, ...level.moons]; // needles have no gravity
  const solid = [...level.giants, ...level.voids, ...level.needles]; // moons and stars are flown through
  const game = {
    level,
    phase: PHASE.AIMING,
    launchesUsed: 0,
    score: 0,
    lit: new Array(level.stars.length).fill(false),
    litOrder: [], // star indices in the order they were lit
    threads: [], // [fromIndex, toIndex]
    shuttle: null, // {x, y, vx, vy}
    trail: [],
    path: [], // sampled full path of the throw in flight
    lastPath: [], // R-06: full path of the previous throw, shown as a ghost while aiming
    lastEnd: null, // {x, y, reason} where it ended
    chain: 0,
    flightTime: 0,
    flightSteps: 0,
    result: null, // {score, bonus, rating} once won
    events: [],
  };

  // Flight time limit counted in whole steps so it never depends on floating-point accumulation.
  const maxFlightSteps = Math.round(level.maxFlight / DT);
  const emit = (type, data = {}) => game.events.push({ type, ...data });

  game.launchesLeft = () => level.launches - game.launchesUsed;
  game.litCount = () => game.litOrder.length;

  game.reset = function reset() {
    game.phase = PHASE.AIMING;
    game.launchesUsed = 0;
    game.score = 0;
    game.lit.fill(false);
    game.litOrder = [];
    game.threads = [];
    game.shuttle = null;
    game.trail = [];
    game.path = [];
    game.lastPath = [];
    game.lastEnd = null;
    game.chain = 0;
    game.flightTime = 0;
    game.flightSteps = 0;
    game.result = null;
  };

  game.restart = function restart() {
    game.reset();
    emit('restart');
  };

  /** Launch from the pad. Returns false if not allowed. */
  game.launch = function launch(vx, vy) {
    if (game.phase !== PHASE.AIMING || game.launchesLeft() <= 0) return false;
    if (!Number.isFinite(vx) || !Number.isFinite(vy)) return false;
    game.launchesUsed += 1;
    game.shuttle = { x: level.pad.x, y: level.pad.y, vx, vy };
    game.trail = [{ x: level.pad.x, y: level.pad.y }];
    game.path = [{ x: level.pad.x, y: level.pad.y }];
    game.lastPath = [];
    game.lastEnd = null;
    game.chain = 0;
    game.flightTime = 0;
    game.flightSteps = 0;
    game.phase = PHASE.FLIGHT;
    emit('launch', { vx, vy, launch: game.launchesUsed });
    return true;
  };

  game.preview = function preview(vx, vy, seconds = PREVIEW_SECONDS) {
    // R-07: stars and moons are flown through, so only solids stop the preview
    return predictPath(level.pad.x, level.pad.y, vx, vy, bodies, seconds, 4, solid);
  };

  function lightStar(i) {
    game.lit[i] = true;
    const prev = game.litOrder.length ? game.litOrder[game.litOrder.length - 1] : -1;
    game.litOrder.push(i);
    if (prev !== -1) game.threads.push([prev, i]);
    game.chain += 1;
    const points = chainPoints(game.chain);
    game.score += points;
    emit('light', { index: i, chain: game.chain, points, from: prev, x: level.stars[i].x, y: level.stars[i].y });
  }

  function endThrow(reason) {
    const s = game.shuttle;
    emit('throwEnd', { reason, x: s.x, y: s.y, chain: game.chain });
    game.path.push({ x: s.x, y: s.y });
    game.lastPath = game.path;
    game.lastEnd = { x: s.x, y: s.y, reason };
    game.path = [];
    game.shuttle = null;
    if (game.launchesLeft() > 0) {
      game.phase = PHASE.AIMING;
    } else {
      game.phase = PHASE.LOST;
      emit('lose', { lit: game.litCount(), total: level.stars.length });
    }
  }

  function win() {
    const s = game.shuttle;
    const bonus = launchBonus(game.launchesLeft());
    game.score += bonus;
    game.result = { score: game.score, bonus, rating: rating(game.launchesUsed, level.par), launchesUsed: game.launchesUsed };
    game.phase = PHASE.WON;
    emit('win', { ...game.result, x: s.x, y: s.y });
    game.shuttle = null;
  }

  /** Advance one fixed simulation step. */
  game.tick = function tick(dt = DT) {
    if (game.phase !== PHASE.FLIGHT) return;
    const s = game.shuttle;
    step(s, bodies, dt);
    game.flightSteps += 1;
    game.flightTime += dt;
    game.trail.push({ x: s.x, y: s.y });
    if (game.trail.length > TRAIL_MAX) game.trail.shift();
    if (game.flightSteps % PATH_EVERY === 0) game.path.push({ x: s.x, y: s.y });

    for (let i = 0; i < level.stars.length; i++) {
      if (game.lit[i]) continue;
      const st = level.stars[i];
      const dx = st.x - s.x;
      const dy = st.y - s.y;
      if (dx * dx + dy * dy <= st.link * st.link) lightStar(i);
    }
    if (game.litOrder.length === level.stars.length) return win();

    const hit = hitBody(s.x, s.y, solid);
    if (hit !== -1) {
      const reason = hit < level.giants.length ? 'giant' : hit < level.giants.length + level.voids.length ? 'void' : 'needle';
      return endThrow(reason);
    }
    if (isOutOfBounds(s.x, s.y)) return endThrow('lost');
    if (game.flightSteps >= maxFlightSteps) return endThrow('timeout');
  };

  /** Run until the current throw ends (used by tests and the solver). */
  game.runThrow = function runThrow(maxSteps = 100000) {
    let n = 0;
    while (game.phase === PHASE.FLIGHT && n < maxSteps) {
      game.tick();
      n++;
    }
    return n;
  };

  game.drainEvents = function drainEvents() {
    const e = game.events;
    game.events = [];
    return e;
  };

  return game;
}
