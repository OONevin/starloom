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

async function boot({ storage } = {}) {
  vi.resetModules();
  vi.useFakeTimers();
  document.body.innerHTML = body;
  window.localStorage.clear();
  for (const [k, v] of Object.entries(storage ?? {})) window.localStorage.setItem(k, v);
  frames = [];
  clock = 0;
  globalThis.requestAnimationFrame = (cb) => frames.push(cb);
  window.HTMLCanvasElement.prototype.getContext = () => fakeContext();
  window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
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
});
