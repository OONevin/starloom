import { describe, it, expect, afterEach } from 'vitest';
import { createAppLifecycle } from '../src/app/lifecycle.js';
import { applyNativeChrome, bindNativeAppState, NATIVE_BACKGROUND } from '../src/app/native.js';
import { installViewportGuards, shouldPreventTouchMove } from '../src/input/viewport.js';
import { insetsFromCss, readSafeArea } from '../src/ui/safe-area.js';

function el(matches) {
  return { closest: (sel) => (matches.has(sel) ? {} : null) };
}

function page() {
  let hidden = false;
  const doc = new EventTarget();
  const win = new EventTarget();
  Object.defineProperty(doc, 'hidden', { get: () => hidden });
  return {
    doc,
    win,
    hide() {
      hidden = true;
      doc.dispatchEvent(new Event('visibilitychange'));
    },
    show() {
      hidden = false;
      doc.dispatchEvent(new Event('visibilitychange'));
    },
    setHidden(v) {
      hidden = v;
    },
  };
}

describe('app lifecycle', () => {
  it('pauses when hidden and resumes when shown, once each', () => {
    const host = page();
    const log = [];
    const life = createAppLifecycle({
      document: host.doc,
      window: host.win,
      onPause: () => log.push('pause'),
      onResume: () => log.push('resume'),
      onVisible: () => log.push('visible'),
    });
    expect(life.paused).toBe(false);
    expect(life.pause()).toBe(true);
    expect(life.pause()).toBe(false);
    expect(log).toEqual(['pause']);
    host.show();
    expect(log).toEqual(['pause', 'visible', 'resume']);
    expect(life.resume()).toBe(false);
    host.hide();
    host.hide();
    expect(log).toEqual(['pause', 'visible', 'resume', 'pause']);
    host.setHidden(false);
    host.win.dispatchEvent(new Event('pageshow'));
    expect(life.paused).toBe(false);
    host.win.dispatchEvent(new Event('pagehide'));
    expect(life.paused).toBe(true);
    host.setHidden(true);
    host.win.dispatchEvent(new Event('pageshow'));
    expect(life.paused).toBe(true);
    life.detach();
    host.show();
    expect(life.paused).toBe(true);
  });

  it('starts paused when the document is already hidden', () => {
    const host = page();
    host.setHidden(true);
    const log = [];
    const life = createAppLifecycle({ document: host.doc, window: host.win, onPause: () => log.push('pause') });
    expect(life.paused).toBe(true);
    expect(log).toEqual(['pause']);
    life.detach();
  });

  it('requires a document and a window', () => {
    expect(() => createAppLifecycle()).toThrow(/document and window/);
    expect(() => createAppLifecycle({ document: new EventTarget() })).toThrow(/document and window/);
  });
});

describe('native shell', () => {
  it('styles the status bar only when Capacitor provides one', () => {
    expect(applyNativeChrome(undefined)).toBe(false);
    expect(applyNativeChrome({})).toBe(false);
    const calls = [];
    const cap = {
      Plugins: {
        StatusBar: {
          setOverlaysWebView: (o) => calls.push(['overlay', o]),
          setStyle: (o) => calls.push(['style', o]),
          setBackgroundColor: (o) => calls.push(['bg', o]),
        },
      },
    };
    expect(applyNativeChrome(cap)).toBe(true);
    expect(calls).toEqual([
      ['overlay', { overlay: true }],
      ['style', { style: 'DARK' }],
      ['bg', { color: NATIVE_BACKGROUND }],
    ]);
    cap.Plugins.StatusBar.setStyle = () => {
      throw new Error('nope');
    };
    expect(applyNativeChrome(cap)).toBe(false);
  });

  it('pauses with the native app and ignores a missing bridge', () => {
    expect(bindNativeAppState(undefined, {})).toBe(false);
    expect(bindNativeAppState({ Plugins: { App: {} } }, { pause() {}, resume() {} })).toBe(false);
    const log = [];
    let listener;
    const cap = { Plugins: { App: { addListener: (name, fn) => { listener = { name, fn }; } } } };
    expect(bindNativeAppState(cap, { pause: () => log.push('pause'), resume: () => log.push('resume') })).toBe(true);
    expect(listener.name).toBe('appStateChange');
    listener.fn({ isActive: false });
    listener.fn({ isActive: true });
    listener.fn({});
    expect(log).toEqual(['pause', 'resume', 'pause']);
  });
});

describe('viewport guards', () => {
  it('lets menus scroll and locks the playfield', () => {
    expect(shouldPreventTouchMove(null)).toBe(true);
    expect(shouldPreventTouchMove({})).toBe(true);
    expect(shouldPreventTouchMove(el(new Set(['#stage'])))).toBe(true);
    expect(shouldPreventTouchMove(el(new Set(['.screen, .toast'])))).toBe(false);
    expect(shouldPreventTouchMove(el(new Set()))).toBe(true);
  });

  it('cancels pinch gestures and the canvas context menu', () => {
    const doc = {
      listeners: {},
      addEventListener(type, fn) {
        this.listeners[type] = fn;
      },
      removeEventListener(type, fn) {
        if (this.listeners[type] === fn) delete this.listeners[type];
      },
    };
    const calls = [];
    const ctl = installViewportGuards(doc);
    doc.listeners.touchmove({ target: el(new Set(['#stage'])), preventDefault: () => calls.push('move') });
    doc.listeners.touchmove({ target: el(new Set(['.screen, .toast'])), preventDefault: () => calls.push('scroll') });
    doc.listeners.gesturestart({ preventDefault: () => calls.push('pinch') });
    doc.listeners.gesturechange({ preventDefault: () => calls.push('pinch') });
    doc.listeners.contextmenu({ target: el(new Set(['#stage'])), preventDefault: () => calls.push('menu') });
    doc.listeners.contextmenu({ target: el(new Set()), preventDefault: () => calls.push('other') });
    doc.listeners.contextmenu({ preventDefault: () => calls.push('bare') });
    expect(calls).toEqual(['move', 'pinch', 'pinch', 'menu']);
    ctl.detach();
    expect(doc.listeners).toEqual({});
  });
});

describe('safe area', () => {
  const saved = globalThis.getComputedStyle;
  afterEach(() => {
    globalThis.getComputedStyle = saved;
  });

  it('parses CSS pixel values and ignores the rest', () => {
    expect(insetsFromCss({ top: '47px', right: '0px', bottom: '34.5px', left: 'env(safe-area-inset-left)' })).toEqual({
      top: 47,
      right: 0,
      bottom: 34.5,
      left: 0,
    });
    expect(insetsFromCss()).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    expect(insetsFromCss({ top: '-4px' }).top).toBe(0);
  });

  it('reads the larger of the probe and the custom properties', () => {
    const probe = { style: {}, setAttribute() {}, remove() {} };
    const doc = {
      body: { appendChild() {} },
      documentElement: {},
      createElement: () => probe,
    };
    globalThis.getComputedStyle = (node) => {
      if (node === probe) return { paddingTop: '20px', paddingRight: '0px', paddingBottom: '8px', paddingLeft: '0px' };
      return { getPropertyValue: (name) => ({ '--sat': '47px', '--sar': '3px', '--sab': '0px', '--sal': '' })[name] ?? '' };
    };
    expect(readSafeArea(doc)).toEqual({ top: 47, right: 3, bottom: 8, left: 0 });
  });

  it('returns zeros when insets cannot be read', () => {
    expect(readSafeArea(undefined)).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    expect(readSafeArea({})).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    const doc = {
      body: { appendChild() { throw new Error('nope'); } },
      documentElement: {},
      createElement: () => ({ setAttribute() {}, style: {} }),
    };
    expect(readSafeArea(doc)).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    let removed = false;
    globalThis.getComputedStyle = () => {
      throw new Error('css');
    };
    const fragile = {
      body: { appendChild() {} },
      documentElement: {},
      createElement: () => ({ setAttribute() {}, style: {}, remove() { removed = true; } }),
    };
    expect(readSafeArea(fragile)).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    expect(removed).toBe(true);
  });
});
