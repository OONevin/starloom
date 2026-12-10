// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { attachPointerAim, attachKeyboard } from '../src/input/input.js';
import { createUI } from '../src/ui/ui.js';
import { createRenderer } from '../src/render/renderer.js';
import { renderSky, makeTwinkles } from '../src/render/background.js';
import { createAudio } from '../src/audio/audio.js';
import { createGame } from '../src/core/game.js';
import { createProgress } from '../src/core/progress.js';
import { createParticles, createShake } from '../src/render/particles.js';
import { LEVELS } from '../src/levels/levels.js';
import { fakeContext } from './fake-canvas.js';

const pe = (type, init) => {
  const e = new window.Event(type, { bubbles: true, cancelable: true });
  Object.assign(e, { pointerId: 1, pointerType: 'mouse', button: 0, ...init });
  return e;
};

describe('pointer aim', () => {
  let el;
  let log;
  let enabled;
  let ctl;
  beforeEach(() => {
    el = document.createElement('div');
    log = [];
    enabled = true;
    ctl = attachPointerAim(el, {
      getScale: () => 2,
      enabled: () => enabled,
      onStart: () => log.push(['start']),
      onAim: (dx, dy) => log.push(['aim', dx, dy]),
      onRelease: (dx, dy) => log.push(['release', dx, dy]),
      onCancel: () => log.push(['cancel']),
    });
  });

  it('reports drags in world units (screen px / scale)', () => {
    el.dispatchEvent(pe('pointerdown', { clientX: 100, clientY: 100 }));
    expect(ctl.dragging).toBe(true);
    el.dispatchEvent(pe('pointermove', { clientX: 140, clientY: 80 }));
    el.dispatchEvent(pe('pointerup', { clientX: 160, clientY: 100 }));
    expect(log).toEqual([['start'], ['aim', 0, 0], ['aim', 20, -10], ['release', 30, 0]]);
    expect(ctl.dragging).toBe(false);
  });
  it('ignores input while disabled, other pointers and non-primary mouse buttons', () => {
    enabled = false;
    el.dispatchEvent(pe('pointerdown', { clientX: 0, clientY: 0 }));
    enabled = true;
    el.dispatchEvent(pe('pointerdown', { clientX: 0, clientY: 0, button: 2 }));
    expect(log).toEqual([]);
    el.dispatchEvent(pe('pointerdown', { clientX: 0, clientY: 0, pointerType: 'touch', pointerId: 7 }));
    el.dispatchEvent(pe('pointermove', { clientX: 50, clientY: 0, pointerId: 8 }));
    el.dispatchEvent(pe('pointerup', { clientX: 50, clientY: 0, pointerId: 8 }));
    el.dispatchEvent(pe('pointercancel', { pointerId: 8 }));
    el.dispatchEvent(pe('pointerdown', { clientX: 9, clientY: 9, pointerId: 9 }));
    expect(log).toEqual([['start'], ['aim', 0, 0]]);
  });
  it('cancels on pointercancel and on demand', () => {
    el.dispatchEvent(pe('pointerdown', { clientX: 0, clientY: 0 }));
    el.dispatchEvent(pe('pointercancel', {}));
    expect(log.at(-1)).toEqual(['cancel']);
    el.dispatchEvent(pe('pointermove', { clientX: 5, clientY: 5 }));
    el.dispatchEvent(pe('pointerup', { clientX: 5, clientY: 5 }));
    expect(log.at(-1)).toEqual(['cancel']);
    el.dispatchEvent(pe('pointerdown', { clientX: 0, clientY: 0 }));
    ctl.cancel();
    ctl.cancel();
    expect(log.filter((l) => l[0] === 'cancel').length).toBe(2);
  });
  it('detaches', () => {
    ctl.detach();
    el.dispatchEvent(pe('pointerdown', { clientX: 0, clientY: 0 }));
    expect(log).toEqual([]);
  });
});

describe('keyboard', () => {
  it('reports presses once, tracks held keys and ignores form fields', () => {
    const t = document.createElement('div');
    document.body.append(t);
    const pressed = [];
    const kb = attachKeyboard(t, (code) => pressed.push(code));
    const key = (type, code, extra = {}) => {
      const e = new window.KeyboardEvent(type, { code, bubbles: true, ...extra });
      t.dispatchEvent(e);
    };
    key('keydown', 'ArrowLeft');
    key('keydown', 'ArrowLeft', { repeat: true });
    expect(pressed).toEqual(['ArrowLeft']);
    expect(kb.held.has('ArrowLeft')).toBe(true);
    key('keyup', 'ArrowLeft');
    expect(kb.held.has('ArrowLeft')).toBe(false);
    key('keydown', 'Space');
    t.dispatchEvent(new window.Event('blur'));
    expect(kb.held.size).toBe(0);
    const input = document.createElement('input');
    t.append(input);
    input.dispatchEvent(new window.KeyboardEvent('keydown', { code: 'KeyR', bubbles: true }));
    expect(pressed).toEqual(['ArrowLeft', 'Space']);
    kb.detach();
    key('keydown', 'KeyM');
    expect(pressed).toEqual(['ArrowLeft', 'Space']);
  });
});

function mountShell() {
  document.body.innerHTML = `
    <header id="hud" hidden><span id="hud-num"></span><strong id="hud-name"></strong><span id="hud-launches"></span><span id="hud-score"></span><button id="btn-mute"></button></header>
    <div id="toast"></div>
    <section id="screen-title"><button class="btn primary">Play</button></section>
    <section id="screen-levels" hidden><ol id="level-grid"></ol></section>
    <section id="panel-result" hidden>
      <h2 id="result-title"></h2><p id="result-marks"></p><p id="result-sub"></p><dl id="result-lines"></dl><p id="result-note"></p>
      <button id="btn-next" class="btn primary">Next</button><button id="btn-retry" class="btn">Retry</button>
    </section>`;
}

describe('ui overlay', () => {
  beforeEach(mountShell);
  const $ = (id) => document.getElementById(id);

  it('switches screens and the HUD', () => {
    const ui = createUI();
    ui.show('screen-levels');
    expect($('screen-title').hidden).toBe(true);
    expect($('screen-levels').hidden).toBe(false);
    ui.show(null);
    expect($('screen-levels').hidden).toBe(true);
    ui.hud(true);
    expect($('hud').hidden).toBe(false);
  });
  it('shows level, launch pips, score and mute state', () => {
    const ui = createUI();
    ui.setLevel(1, 'The Bend');
    expect($('hud-num').textContent).toBe('2');
    expect($('hud-name').textContent).toBe('The Bend');
    ui.setStats(2, 3, 1234);
    const pips = [...$('hud-launches').children];
    expect(pips.length).toBe(3);
    expect(pips.map((p) => p.classList.contains('used'))).toEqual([false, false, true]);
    expect($('hud-launches').getAttribute('aria-label')).toBe('2 of 3 launches left');
    expect($('hud-score').textContent).toBe('1,234');
    ui.setMuted(true);
    expect($('btn-mute').getAttribute('aria-pressed')).toBe('true');
  });
  it('shows and hides toasts', () => {
    vi.useFakeTimers();
    const ui = createUI();
    ui.toast('hello', 1000);
    expect($('toast').textContent).toBe('hello');
    expect($('toast').classList.contains('show')).toBe(true);
    vi.advanceTimersByTime(1100);
    expect($('toast').classList.contains('show')).toBe(false);
    vi.useRealTimers();
  });
  it('lists levels with locks and best marks, and picks one', () => {
    const ui = createUI();
    const mem = new Map();
    const progress = createProgress({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) });
    progress.record(LEVELS[0].id, 900, 2);
    const picked = [];
    ui.renderLevels(LEVELS, progress, (i) => picked.push(i));
    const buttons = [...$('level-grid').querySelectorAll('button')];
    expect(buttons.length).toBe(LEVELS.length);
    expect(buttons[0].disabled).toBe(false);
    expect(buttons[0].querySelector('.mk').textContent).toBe('✦✦·');
    expect(buttons[1].disabled).toBe(false);
    expect(buttons[2].disabled).toBe(true);
    expect(buttons[2].querySelector('.nm').textContent).toBe('Locked');
    buttons[1].click();
    expect(picked).toEqual([1]);
  });
  it('renders a win and a loss', () => {
    const ui = createUI();
    ui.showResult({ won: true, result: { score: 1500, bonus: 500, rating: 3, launchesUsed: 1 }, par: 1, isLast: false, best: { score: 2000 } });
    expect($('panel-result').hidden).toBe(false);
    expect($('result-title').textContent).toBe('Perfectly woven!');
    expect($('result-lines').textContent).toContain('1,500');
    expect($('result-lines').textContent).toContain('2,000');
    expect($('btn-next').hidden).toBe(false);
    ui.showResult({ won: true, result: { score: 900, bonus: 0, rating: 1, launchesUsed: 3 }, par: 1, isLast: true });
    expect($('btn-next').hidden).toBe(true);
    expect($('result-note').textContent).toMatch(/every level/);
    ui.showResult({ won: false, result: null, lit: 1, total: 3, par: 1 });
    expect($('result-title').textContent).toBe('Out of launches');
    expect($('result-marks').textContent).toBe('');
    expect($('result-lines').textContent).toBe('');
  });
});

describe('renderer', () => {
  it('draws every phase of a level without errors and maps screen to world', () => {
    const ctx = fakeContext();
    window.HTMLCanvasElement.prototype.getContext = () => fakeContext();
    const canvas = { getContext: () => ctx, clientWidth: 1280, clientHeight: 800, width: 0, height: 0 };
    const r = createRenderer(canvas);
    r.resize();
    expect(canvas.width).toBeGreaterThan(0);
    const v = r.view;
    expect(v.rot).toBe(true);
    const w = r.screenToWorld(v.ox + (v.H - 100) * v.scale, v.oy + 360 * v.scale);
    expect(w.x).toBeCloseTo(360);
    expect(w.y).toBeCloseTo(100);

    const g = createGame(LEVELS[2]); // has giants and a void
    const fx = { particles: createParticles(), shake: createShake(), popups: [{ x: 1, y: 1, text: '+100', age: 0.2, life: 1 }], litAt: new Map(), threadAt: new Map(), fadingTrail: [{ x: 0, y: 0 }, { x: 5, y: 5 }], aim: null };
    r.draw(null, fx, 0); // title screen: sky only
    const pv = g.preview(0, -400);
    fx.aim = { vx: 0, vy: -400, power: 0.4, preview: pv };
    r.draw(g, fx, 0.5);
    g.launch(-40, -300);
    for (let i = 0; i < 200 && g.phase === 'flight'; i++) g.tick();
    for (const e of g.drainEvents()) if (e.type === 'light') fx.litAt.set(e.index, 0.4);
    fx.particles.burst(10, 10);
    fx.shake.add(5);
    r.draw(g, fx, 0.6);
    r.draw(g, fx, 3);
    // R-06: after a missed throw the ghost of its path is drawn while aiming
    const g2 = createGame(LEVELS[0]);
    g2.launch(-600, 0);
    for (let i = 0; i < 4000 && g2.phase === 'flight'; i++) g2.tick();
    expect(g2.phase).toBe('aiming');
    const dashes = ctx.calls.setLineDash ?? 0;
    r.draw(g2, fx, 1);
    expect(ctx.calls.setLineDash).toBeGreaterThan(dashes);
    expect(ctx.calls.arc).toBeGreaterThan(20);
    expect(ctx.calls.fillText).toBeGreaterThan(0);
    // Chapter 2: moons (pass-through) and needles (a cross of strokes) both draw.
    const arcs = ctx.calls.arc;
    r.draw(createGame(LEVELS.find((l) => l.id === 'the-eye')), fx, 1);
    r.draw(createGame(LEVELS.find((l) => l.id === 'two-moons')), fx, 1.4);
    expect(ctx.calls.arc).toBeGreaterThan(arcs);
  });
  it('pre-renders a seeded sky and twinkles', () => {
    window.HTMLCanvasElement.prototype.getContext = () => fakeContext();
    const c = renderSky(300, 200, 2);
    expect(c.width).toBe(600);
    const a = makeTwinkles(300, 200, 5, 10);
    expect(a).toEqual(makeTwinkles(300, 200, 5, 10));
    expect(a.length).toBe(10);
  });
});

describe('audio', () => {
  function fakeAudioContext() {
    const made = { osc: 0, noise: 0 };
    const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
    const node = () => ({ connect() {}, gain: param(), frequency: param(), delayTime: param(), Q: param(), type: '' });
    class AC {
      constructor() {
        this.state = 'suspended';
        this.currentTime = 0;
        this.sampleRate = 8000;
        this.destination = {};
        AC.instances.push(this);
      }
      resume() {
        this.state = 'running';
      }
      suspend() {
        this.state = 'suspended';
        return Promise.resolve();
      }
      createGain() {
        return node();
      }
      createDelay() {
        return node();
      }
      createBiquadFilter() {
        return node();
      }
      createOscillator() {
        made.osc++;
        return { ...node(), start() {}, stop() {} };
      }
      createBuffer(_c, len) {
        return { getChannelData: () => new Float32Array(len) };
      }
      createBufferSource() {
        made.noise++;
        return { ...node(), start() {} };
      }
    }
    AC.instances = [];
    return { AC, made };
  }

  it('does nothing before a user gesture and without Web Audio', () => {
    const a = createAudio();
    a.chime(1);
    a.win();
    const saved = globalThis.AudioContext;
    delete globalThis.AudioContext;
    expect(a.ensure()).toBe(false);
    globalThis.AudioContext = saved;
  });
  it('synthesises every sound once started, and respects mute', () => {
    const { AC, made } = fakeAudioContext();
    globalThis.AudioContext = AC;
    const a = createAudio();
    expect(a.ensure()).toBe(true);
    expect(a.ensure()).toBe(true); // resumes a suspended context
    expect(AC.instances.length).toBe(1);
    expect(AC.instances[0].state).toBe('running');
    a.chime(3);
    a.launch(0.5);
    a.crash();
    a.fizzle();
    a.win();
    a.lose();
    a.click();
    expect(made.osc).toBe(2 + 1 + 1 + 1 + 5 + 3 + 1);
    expect(made.noise).toBe(2);
    a.setMuted(true);
    expect(a.muted).toBe(true);
    a.chime(1);
    expect(made.osc).toBe(14);
    delete globalThis.AudioContext;
  });
  it('suspends in the background and resumes when shown again', async () => {
    const { AC } = fakeAudioContext();
    globalThis.AudioContext = AC;
    const a = createAudio();
    await expect(a.suspend()).resolves.toBe(false);
    await expect(a.resume()).resolves.toBe(false);
    a.ensure();
    a.ensure(); // the first call creates a suspended context; the next resumes it
    expect(AC.instances[0].state).toBe('running');
    await expect(a.suspend()).resolves.toBe(true);
    expect(AC.instances[0].state).toBe('suspended');
    await expect(a.resume()).resolves.toBe(true);
    expect(AC.instances[0].state).toBe('running');
    await expect(a.resume()).resolves.toBe(true);
    await expect(a.suspend()).resolves.toBe(true);
    await expect(a.suspend()).resolves.toBe(false);
    AC.instances[0].state = 'running';
    AC.instances[0].suspend = () => Promise.reject(new Error('busy'));
    await expect(a.suspend()).resolves.toBe(false);
    AC.instances[0].suspend = undefined;
    await expect(a.suspend()).resolves.toBe(false);
    AC.instances[0].state = 'suspended';
    AC.instances[0].resume = () => {
      throw new Error('needs a gesture');
    };
    await expect(a.resume()).resolves.toBe(false);
    AC.instances[0].state = 'closed';
    await expect(a.resume()).resolves.toBe(false);
    delete globalThis.AudioContext;
  });
  it('can be muted before it starts', () => {
    const { AC } = fakeAudioContext();
    globalThis.AudioContext = AC;
    const a = createAudio();
    a.setMuted(true);
    a.ensure();
    expect(a.muted).toBe(true);
    delete globalThis.AudioContext;
  });
});

describe('level select with a Daily Loom tile (R-04)', () => {
  beforeEach(mountShell);
  it('adds a full-width Daily tile first, showing new or done', () => {
    const ui = createUI();
    const mem = new Map();
    const progress = createProgress({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) });
    let picked = 0;
    ui.renderLevels(LEVELS, progress, () => {}, { name: 'Dec 9', done: null, onPick: () => picked++ });
    const grid = document.getElementById('level-grid');
    expect(grid.firstElementChild.className).toBe('daily-tile');
    expect(grid.firstElementChild.textContent).toContain('new today');
    grid.firstElementChild.querySelector('button').click();
    expect(picked).toBe(1);
    ui.renderLevels(LEVELS, progress, () => {}, { name: 'Dec 9', done: { score: 900, rating: 2 }, onPick() {} });
    const t = grid.firstElementChild;
    expect(t.textContent).toContain('done today');
    expect(t.textContent).toContain('✦✦·');
    expect(t.querySelector('button').getAttribute('aria-label')).toContain('best 2 of 3');
    expect(grid.children.length).toBe(LEVELS.length + 1);
  });
});
