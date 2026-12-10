// Entry point: wires the pure game core to the renderer, input, audio and DOM overlay.
import { createGame, PHASE } from './core/game.js';
import { DT } from './core/physics.js';
import { dragToVelocity, aimToVelocity } from './core/aim.js';
import { createProgress } from './core/progress.js';
import { mulberry32 } from './core/rng.js';
import { LEVELS } from './levels/levels.js';
import { createRenderer } from './render/renderer.js';
import { createParticles, createShake, screenVecToWorld } from './render/particles.js';
import { attachPointerAim, attachKeyboard } from './input/input.js';
import { installViewportGuards } from './input/viewport.js';
import { createAppLifecycle } from './app/lifecycle.js';
import { applyNativeChrome, bindNativeAppState } from './app/native.js';
import { registerServiceWorker } from './pwa/register.js';
import { createAudio } from './audio/audio.js';
import { createUI } from './ui/ui.js';
import { reasonText } from './ui/text.js';
import { dailyLevel, dateKey, shareText } from './core/daily.js';

const MAX_STEPS_PER_FRAME = 24;
const KEY_TURN = 1.6; // radians per second
const KEY_POWER = 0.7; // power per second

const canvas = document.getElementById('stage');
const renderer = createRenderer(canvas);
const ui = createUI();
const audio = createAudio();
const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
})();
const progress = createProgress(storage);
const rng = mulberry32(2026);

// R-09: honour prefers-reduced-motion: no shake, fewer particles, no drifting dashes or pulses
const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const motion = { reduced: !!motionQuery?.matches };
renderer.setReducedMotion(motion.reduced);
motionQuery?.addEventListener?.('change', (e) => {
  motion.reduced = e.matches;
  renderer.setReducedMotion(e.matches);
});
const burstCount = (n) => (motion.reduced ? Math.max(3, Math.round(n * 0.35)) : n);

const fx = {
  particles: createParticles(rng),
  shake: createShake(rng),
  popups: [],
  litAt: new Map(),
  threadAt: new Map(),
  fadingTrail: [],
  aim: null,
};

const state = {
  lastResult: null,
  mode: 'title', // title | levels | play | result
  levelIndex: 0,
  game: null,
  kb: { angle: -Math.PI / 2, power: 0.35, used: false },
  dragging: false,
  pendingPanel: 0,
};

let time = 0;
let acc = 0;
let last = performance.now();
let holdClock = false;

audio.setMuted(progress.muted);
ui.setMuted(progress.muted);

function resetFx() {
  fx.particles.clear();
  fx.popups.length = 0;
  fx.litAt.clear();
  fx.threadAt.clear();
  fx.fadingTrail = [];
  fx.aim = null;
}

function startLevel(i) {
  state.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, i));
  state.daily = null;
  play(LEVELS[state.levelIndex], state.levelIndex);
}

function startDaily() {
  const key = dateKey();
  state.daily = key;
  play(dailyLevel(key), -1);
}

function play(lvl, index) {
  state.rawLevel = lvl;
  state.game = createGame(lvl);
  state.mode = 'play';
  state.kb = { angle: -Math.PI / 2, power: 0.35, used: false };
  clearTimeout(state.pendingPanel);
  resetFx();
  ui.show(null);
  ui.hud(true);
  ui.setLevel(index, lvl.name);
  updateStats();
  ui.toast(lvl.hint, 4200);
}

function restart() {
  if (!state.game) return;
  clearTimeout(state.pendingPanel);
  pointer.cancel();
  state.game.restart();
  resetFx();
  state.mode = 'play';
  ui.show(null);
  updateStats();
}

function updateStats() {
  const g = state.game;
  if (g) ui.setStats(g.launchesLeft(), g.level.launches, g.score);
}

function dailyTileInfo() {
  const key = dateKey();
  const pretty = new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return { name: pretty, done: progress.get(`daily-${key}`), onPick: () => { audio.ensure(); audio.click(); startDaily(); } };
}

function refreshDailyLabel() {
  document.getElementById('daily-date').textContent = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function showTitle() {
  state.mode = 'title';
  refreshDailyLabel();
  ui.hud(false);
  ui.show('screen-title');
}

function openLevels() {
  state.mode = 'levels';
  pointer.cancel();
  clearTimeout(state.pendingPanel);
  ui.renderLevels(LEVELS, progress, (i) => {
    audio.ensure();
    audio.click();
    startLevel(i);
  }, dailyTileInfo());
  ui.show('screen-levels');
}

function canAim() {
  return state.mode === 'play' && state.game?.phase === PHASE.AIMING;
}

function setAim(v) {
  fx.aim = v ? { ...v, preview: state.game.preview(v.vx, v.vy) } : null;
}

function launch(v) {
  if (v && canAim()) state.game.launch(v.vx, v.vy);
  fx.aim = null;
}

const pointer = attachPointerAim(canvas, {
  getScale: () => renderer.view.scale,
  enabled: canAim,
  onStart() {
    audio.ensure();
    state.dragging = true;
  },
  onAim(dx, dy) {
    const w = screenVecToWorld(renderer.view, dx, dy);
    setAim(dragToVelocity(w.x, w.y));
  },
  onRelease(dx, dy) {
    state.dragging = false;
    const w = screenVecToWorld(renderer.view, dx, dy);
    launch(dragToVelocity(w.x, w.y));
  },
  onCancel() {
    state.dragging = false;
    fx.aim = null;
  },
});

const keyboard = attachKeyboard(window, (code, e) => {
  audio.ensure();
  if (code === 'KeyM') return toggleMute();
  if (state.mode === 'play' || state.mode === 'result') {
    if (code === 'KeyR') return restart();
  }
  if (state.mode === 'play' && canAim()) {
    if (code === 'Space') {
      e.preventDefault();
      if (!state.kb.used) {
        state.kb.used = true;
        setAim(aimToVelocity(state.kb.angle, state.kb.power));
        return;
      }
      return launch(aimToVelocity(state.kb.angle, state.kb.power));
    }
    if (code.startsWith('Arrow')) {
      e.preventDefault();
      state.kb.used = true;
    }
  }
  // R-19: Enter only acts once the result panel is actually on screen
  if (state.mode === 'result' && code === 'Enter' && !document.getElementById('panel-result').hidden) {
    const next = document.getElementById('btn-next');
    (next.hidden ? document.getElementById('btn-retry') : next).click();
    e.preventDefault();
  }
  if (code === 'Escape' && state.mode === 'play') openLevels();
});

const lifecycle = createAppLifecycle({
  document,
  window,
  onPause() {
    pointer.cancel();
    keyboard.held.clear();
    audio.suspend();
    holdClock = true;
  },
  // R-17: the daily label updates whenever the page is shown, including a visibility
  // event that did not follow a pause (the clock only resets when leaving the paused state).
  onVisible() {
    refreshDailyLabel();
  },
  onResume() {
    audio.resume();
    renderer.resize();
    holdClock = true;
    acc = 0;
  },
});
bindNativeAppState(globalThis.Capacitor, lifecycle);

function toggleMute() {
  const m = !audio.muted;
  audio.setMuted(m);
  progress.setMuted(m);
  ui.setMuted(m);
}

function handleKeyboardAim(dt) {
  if (!canAim() || !state.kb.used || state.dragging) return;
  const h = keyboard.held;
  // R-11: holding Shift slows the keyboard aim to a fifth for fine adjustment
  const fine = h.has('ShiftLeft') || h.has('ShiftRight') ? 0.2 : 1;
  let changed = false;
  if (h.has('ArrowLeft')) (state.kb.angle -= KEY_TURN * fine * dt), (changed = true);
  if (h.has('ArrowRight')) (state.kb.angle += KEY_TURN * fine * dt), (changed = true);
  if (h.has('ArrowUp')) (state.kb.power = Math.min(1, state.kb.power + KEY_POWER * fine * dt)), (changed = true);
  if (h.has('ArrowDown')) (state.kb.power = Math.max(0, state.kb.power - KEY_POWER * fine * dt)), (changed = true);
  if (changed || !fx.aim) setAim(aimToVelocity(state.kb.angle, state.kb.power));
}

function popup(x, y, text, color) {
  fx.popups.push({ x, y, text, color, age: 0, life: 1.1 });
}

function handleEvents() {
  const g = state.game;
  if (!g) return;
  for (const e of g.drainEvents()) {
    switch (e.type) {
      case 'launch': {
        const p = g.level.pad;
        const power = Math.min(1, Math.hypot(e.vx, e.vy) / 660);
        audio.launch(power);
        fx.particles.burst(p.x, p.y, { count: burstCount(14), speed: 120, life: 0.5, color: '#9cf0ff', dir: Math.atan2(-e.vy, -e.vx), spread: 1.2 });
        fx.fadingTrail = [];
        updateStats();
        break;
      }
      case 'light':
        fx.litAt.set(e.index, time);
        if (e.from !== -1) fx.threadAt.set(`${e.from}-${e.index}`, time);
        fx.particles.burst(e.x, e.y, { count: burstCount(26 + e.chain * 6), speed: 170 + e.chain * 25, life: 0.9, color: '#ffe3a0' });
        popup(e.x, e.y, `+${e.points}`);
        audio.chime(e.chain);
        updateStats();
        break;
      case 'throwEnd':
        fx.fadingTrail = g.trail.slice();
        if (e.reason === 'giant' || e.reason === 'void' || e.reason === 'needle') {
          const color = e.reason === 'void' ? '#b77bff' : e.reason === 'needle' ? '#d7f6ff' : '#ff9a5c';
          fx.particles.burst(e.x, e.y, { count: burstCount(40), speed: 220, life: 0.7, color });
          if (!motion.reduced) fx.shake.add(10);
          audio.crash();
        } else {
          audio.fizzle();
        }
        if (g.phase === PHASE.AIMING) {
          const left = g.launchesLeft();
          // R-11: the toast is a polite live region, so this is also the spoken summary
          ui.toast(`${reasonText(e.reason)} ${g.litCount()} of ${g.level.stars.length} stars lit, ${left} ${left === 1 ? 'launch' : 'launches'} left.`, 2200);
        }
        updateStats();
        break;
      case 'win': {
        fx.particles.burst(e.x, e.y, { count: burstCount(90), speed: 320, life: 1.4, color: '#fff1c4' });
        for (const s of g.level.stars) fx.particles.burst(s.x, s.y, { count: burstCount(12), speed: 140, life: 1.1, color: '#ffd27a' });
        audio.win();
        const improved = progress.record(g.level.id, e.score, e.rating);
        updateStats();
        state.mode = 'result';
        const isLast = !state.daily && state.levelIndex === LEVELS.length - 1;
        const share = state.daily ? shareText(state.daily, e.rating, e.score, e.launchesUsed) : null;
        state.lastResult = { won: true, result: g.result, par: g.level.par, isLast, best: improved ? null : progress.get(g.level.id), share };
        state.pendingPanel = setTimeout(() => ui.showResult(state.lastResult), 1100);
        break;
      }
      case 'lose':
        audio.lose();
        state.mode = 'result';
        state.lastResult = { won: false, result: null, lit: e.lit, total: e.total, par: g.level.par, isLast: false };
        state.pendingPanel = setTimeout(() => ui.showResult(state.lastResult), 900);
        break;
      default:
        break;
    }
  }
}

function frame(now) {
  if (lifecycle.paused) {
    requestAnimationFrame(frame);
    return;
  }
  // The first frame back from the background must not replay the whole gap.
  if (holdClock) {
    holdClock = false;
    last = now;
    acc = 0;
  }
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;
  const g = state.game;
  if (g && (state.mode === 'play' || state.mode === 'result')) {
    acc += dt;
    let n = 0;
    while (acc >= DT && n < MAX_STEPS_PER_FRAME) {
      g.tick();
      acc -= DT;
      n++;
    }
    if (n === MAX_STEPS_PER_FRAME) acc = 0;
    handleEvents();
    handleKeyboardAim(dt);
  }
  fx.particles.update(dt);
  fx.shake.update(dt);
  for (let i = fx.popups.length - 1; i >= 0; i--) {
    fx.popups[i].age += dt;
    if (fx.popups[i].age >= fx.popups[i].life) fx.popups.splice(i, 1);
  }
  if (fx.fadingTrail.length) fx.fadingTrail.splice(0, Math.max(1, Math.round(dt * 120)));
  renderer.draw(g, fx, time);
  requestAnimationFrame(frame);
}

// Buttons
const on = (id, fn) =>
  document.getElementById(id).addEventListener('click', () => {
    audio.ensure();
    audio.click();
    fn();
  });
on('btn-play', () => {
  const firstOpen = LEVELS.findIndex((l) => !progress.isComplete(l.id));
  startLevel(firstOpen === -1 ? 0 : firstOpen);
});
on('btn-levels', openLevels);
on('btn-daily', startDaily);
showTitle(); // R-11: shows the title and puts keyboard focus on Play
on('btn-levels-back', () => {
  const g = state.game;
  if (!g) return showTitle();
  if (g.phase === PHASE.WON || g.phase === PHASE.LOST) {
    // R-03: a finished board goes back to its result panel, not to a bare board
    state.mode = 'result';
    ui.showResult(state.lastResult);
  } else {
    state.mode = 'play';
    ui.show(null);
  }
});
on('btn-home', () => {
  state.game = null;
  fx.aim = null;
  resetFx();
  showTitle();
});
on('btn-menu', openLevels);
on('btn-restart', restart);
on('btn-mute', toggleMute);
on('btn-retry', restart);
on('btn-next', () => startLevel(state.levelIndex + 1));
on('btn-result-levels', openLevels);

window.addEventListener('resize', () => renderer.resize());
renderer.resize();
installViewportGuards(document);
applyNativeChrome(globalThis.Capacitor);
registerServiceWorker(navigator, import.meta.url);
requestAnimationFrame((t) => {
  last = t;
  frame(t);
});

// Test hook for the headless browser smoke check (scripts/smoke.py). Only present with ?test in the URL.
if (new URLSearchParams(location.search).has('test')) {
  window.starloom = {
    levels: LEVELS,
    get state() {
      const g = state.game;
      return g && { mode: state.mode, phase: g.phase, lit: g.litCount(), score: g.score, launchesLeft: g.launchesLeft(), level: g.level.id };
    },
    aim: () => (fx.aim ? Math.atan2(fx.aim.vy, fx.aim.vx) : null),
    particles: () => fx.particles.list.length,
    start: startLevel,
    startDaily,
    daily: (key) => dailyLevel(key),
    launch: (vx, vy) => launch({ vx, vy }),
    restart,
    paused: () => lifecycle.paused,
    view: () => renderer.view,
    current: () => state.rawLevel,
  };
}
