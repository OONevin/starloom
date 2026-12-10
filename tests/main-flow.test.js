// @vitest-environment happy-dom
// @vitest-environment-options {"url": "http://localhost/?test"}
// Flow tests for src/main.js (review R-08): the real index.html and the real main.js run in happy-dom with a
// fake canvas, a manual animation-frame clock and fake timers. Input goes through the page's own buttons,
// keyboard and the ?test hook.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fakeContext } from './fake-canvas.js';
import { aimToVelocity } from '../src/core/aim.js';
import { dateKey } from '../src/core/daily.js';

const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>')).replace(/<script[\s\S]*?<\/script>/g, '');

let frames;
let clock;
const $ = (id) => document.getElementById(id);
const visible = (id) => !$(id).hidden;
const click = (id) => $(id).click();

/** Advance the game by `ms` of simulated time in ~16 ms frames. */
function run(ms) {
  for (let t = 0; t < ms; t += 16) {
    clock += 16;
    vi.advanceTimersByTime(16);
    const cb = frames.shift();
    if (cb) cb(clock);
  }
}

async function boot({ storage, reducedMotion = false } = {}) {
  window.matchMedia = (q) => ({ matches: reducedMotion && /reduced-motion/.test(q), media: q, addEventListener() {}, removeEventListener() {} });
  vi.resetModules();
  vi.useFakeTimers();
  document.body.innerHTML = body;
  window.localStorage.clear();
  for (const [k, v] of Object.entries(storage ?? {})) window.localStorage.setItem(k, v);
  frames = [];
  clock = 0;
  globalThis.requestAnimationFrame = (cb) => frames.push(cb);
  window.HTMLCanvasElement.prototype.getContext = () => fakeContext();
  await import('../src/main.js');
  run(32);
  return window.starloom;
}

/** Throw a level's designed witness throws, waiting for each to end. Returns when the game leaves the flight phase. */
function playWitness(sl) {
  for (const t of sl.current().witness) {
    run(400);
    const v = aimToVelocity((t.deg * Math.PI) / 180, t.power);
    sl.launch(v.vx, v.vy);
    for (let i = 0; i < 400 && sl.state.phase === 'flight'; i++) run(16);
  }
}

function missThrow(sl) {
  run(300);
  sl.launch(0, 600); // straight down off the board
  for (let i = 0; i < 400 && sl.state.phase === 'flight'; i++) run(16);
}

beforeEach(() => {
  delete window.starloom;
});
afterEach(() => {
  vi.useRealTimers();
});

describe('main.js flows', () => {
  it('starts on the title screen with the daily date and Play focusable', async () => {
    await boot();
    expect(visible('screen-title')).toBe(true);
    expect($('daily-date').textContent).toMatch(/^[A-Z][a-z]{2} \d{1,2}$/);
  });

  it('Play starts level 1 and the HUD appears', async () => {
    const sl = await boot();
    click('btn-play');
    expect(sl.state).toMatchObject({ mode: 'play', phase: 'aiming', level: 'first-light', launchesLeft: 3 });
    expect(visible('hud')).toBe(true);
    expect(visible('screen-title')).toBe(false);
  });

  it('a win shows the result panel after a short pause, with Next', async () => {
    const sl = await boot();
    click('btn-play');
    playWitness(sl);
    expect(sl.state.phase).toBe('won');
    expect(visible('panel-result')).toBe(false);
    run(1300);
    expect(visible('panel-result')).toBe(true);
    expect($('result-title').textContent).toMatch(/woven/i);
    expect(visible('btn-next')).toBe(true);
    click('btn-next');
    expect(sl.state.level).toBe('the-bend');
    expect(visible('panel-result')).toBe(false);
  });

  it('R-03: Levels -> Back after a win returns to the result panel, not a bare board', async () => {
    const sl = await boot();
    click('btn-play');
    playWitness(sl);
    run(1300);
    click('btn-result-levels');
    expect(visible('screen-levels')).toBe(true);
    click('btn-levels-back');
    expect(sl.state.mode).toBe('result');
    expect(visible('panel-result')).toBe(true);
    expect(visible('btn-next')).toBe(true);
  });

  it('R-03: the same after a loss, and Back mid-play resumes play', async () => {
    const sl = await boot();
    click('btn-play');
    missThrow(sl);
    missThrow(sl);
    missThrow(sl);
    expect(sl.state.phase).toBe('lost');
    run(1000);
    expect(visible('panel-result')).toBe(true);
    expect($('result-title').textContent).toBe('Out of launches');
    click('btn-result-levels');
    click('btn-levels-back');
    expect(visible('panel-result')).toBe(true);
    // retry, then open levels mid-play and come back
    click('btn-retry');
    expect(sl.state.phase).toBe('aiming');
    click('btn-menu');
    click('btn-levels-back');
    expect(sl.state.mode).toBe('play');
    expect(visible('screen-levels')).toBe(false);
    expect(visible('panel-result')).toBe(false);
  });

  it('opening the menu during the win pause still shows the result when you come back', async () => {
    const sl = await boot();
    click('btn-play');
    playWitness(sl);
    click('btn-menu'); // before the delayed panel appears
    run(1500);
    expect(visible('panel-result')).toBe(false);
    click('btn-levels-back');
    expect(visible('panel-result')).toBe(true);
  });

  it('R-19: Enter during the win pause does nothing; Enter on the panel continues', async () => {
    const sl = await boot();
    click('btn-play');
    playWitness(sl);
    run(150);
    window.dispatchEvent(new window.KeyboardEvent('keydown', { code: 'Enter' }));
    expect(sl.state.level).toBe('first-light');
    run(1300);
    window.dispatchEvent(new window.KeyboardEvent('keydown', { code: 'Enter' }));
    expect(sl.state.level).toBe('the-bend');
  });

  it('R-04: the level select has a Daily Loom tile and a Title button', async () => {
    const sl = await boot();
    click('btn-play');
    click('btn-menu');
    const tile = document.querySelector('.daily-tile button');
    expect(tile).not.toBeNull();
    expect(tile.textContent).toContain('new today');
    click('btn-home');
    expect(visible('screen-title')).toBe(true);
    expect(visible('hud')).toBe(false);
    expect(visible('screen-levels')).toBe(false);
    click('btn-levels');
    expect(document.querySelector('.daily-tile')).not.toBeNull();
    document.querySelector('.daily-tile button').click();
    expect(sl.state.level).toBe(`daily-${dateKey()}`);
  });

  it('R-04: finishing the Daily offers Copy result, and the tile then says done today', async () => {
    const sl = await boot();
    click('btn-daily');
    expect(sl.state.level).toBe(`daily-${dateKey()}`);
    playWitness(sl);
    expect(sl.state.phase).toBe('won');
    run(1300);
    expect(visible('btn-share')).toBe(true);
    expect(visible('btn-next')).toBe(false);
    click('btn-result-levels');
    expect(document.querySelector('.daily-tile button').textContent).toContain('done today');
    click('btn-home');
    expect(visible('screen-title')).toBe(true);
  });

  it('level 2 is locked until level 1 is done, and Retry restarts cleanly', async () => {
    const sl = await boot();
    click('btn-levels');
    const buttons = [...document.querySelectorAll('#level-grid li:not(.daily-tile) button')];
    expect(buttons.length).toBe(24);
    expect(buttons[0].disabled).toBe(false);
    expect(buttons[1].disabled).toBe(true);
    expect(buttons[12].disabled).toBe(true);
    buttons[0].click();
    missThrow(sl);
    expect(sl.state.launchesLeft).toBe(2);
    click('btn-restart');
    expect(sl.state).toMatchObject({ phase: 'aiming', launchesLeft: 3, score: 0, lit: 0 });
  });

  it('R-17: the title date label refreshes when the page becomes visible again', async () => {
    await boot();
    const before = $('daily-date').textContent;
    $('daily-date').textContent = 'Stale';
    document.dispatchEvent(new window.Event('visibilitychange'));
    expect($('daily-date').textContent).toBe(before);
  });

  it('M mutes and the setting is saved', async () => {
    await boot();
    window.dispatchEvent(new window.KeyboardEvent('keydown', { code: 'KeyM' }));
    expect($('btn-mute').getAttribute('aria-pressed')).toBe('true');
    expect(window.localStorage.getItem('starloom.progress.v1')).toContain('"muted":true');
  });
});

describe('reduced motion (R-09)', () => {
  afterEach(() => vi.useRealTimers());
  it('cuts the launch and win bursts down when the system asks for reduced motion', async () => {
    const normal = await boot();
    normal.start(0);
    run(300);
    normal.launch(0, -300);
    run(16);
    const normalLaunch = normal.particles();
    const reduced = await boot({ reducedMotion: true });
    reduced.start(0);
    run(300);
    reduced.launch(0, -300);
    run(16);
    const reducedLaunch = reduced.particles();
    expect(normalLaunch).toBe(14);
    expect(reducedLaunch).toBe(5);
  });

  it('freezes a throw while the page is hidden and continues when it is shown', async () => {
    const sl = await boot();
    click('btn-play');
    run(100);
    sl.launch(0, 600);
    expect(sl.state.phase).toBe('flight');
    let hidden = true;
    const previous = Object.getOwnPropertyDescriptor(document, 'hidden');
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    try {
      document.dispatchEvent(new Event('visibilitychange'));
      expect(sl.paused()).toBe(true);
      run(2000);
      expect(sl.state.phase).toBe('flight');
      hidden = false;
      document.dispatchEvent(new Event('visibilitychange'));
      expect(sl.paused()).toBe(false);
      for (let i = 0; i < 400 && sl.state.phase === 'flight'; i++) run(16);
      expect(sl.state.phase).not.toBe('flight');
    } finally {
      if (previous) Object.defineProperty(document, 'hidden', previous);
      else delete document.hidden;
    }
  });
});

describe('keyboard (R-11)', () => {
  afterEach(() => vi.useRealTimers());
  const key = (type, code) => window.dispatchEvent(new window.KeyboardEvent(type, { code }));
  it('puts focus on Play when the title is shown', async () => {
    await boot();
    expect(document.activeElement.id).toBe('btn-play');
  });
  it('Shift slows the keyboard aim to a fifth', async () => {
    const angleAfter = async (shift) => {
      const sl = await boot();
      sl.start(0);
      run(300);
      key('keydown', 'ArrowRight'); // arms the keyboard aim
      if (shift) key('keydown', 'ShiftRight');
      run(500);
      const a = sl.aim();
      key('keyup', 'ArrowRight');
      key('keyup', 'ShiftRight');
      return a;
    };
    const normal = await angleAfter(false);
    const fine = await angleAfter(true);
    expect(normal).not.toBeNull();
    const up = -Math.PI / 2;
    expect(normal - up).toBeGreaterThan(0.3);
    expect((fine - up) / (normal - up)).toBeCloseTo(0.2, 1);
  });
});
