import { describe, it, expect } from 'vitest';
import { createProgress, STORAGE_KEY } from '../src/core/progress.js';

const memStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m };
};
const levels = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

describe('progress', () => {
  it('starts empty with only the first level unlocked', () => {
    const p = createProgress(memStorage());
    expect(p.get('a')).toBeNull();
    expect(p.isUnlocked(levels, 0)).toBe(true);
    expect(p.isUnlocked(levels, 1)).toBe(false);
  });
  it('records best results and unlocks the next level', () => {
    const s = memStorage();
    const p = createProgress(s);
    expect(p.record('a', 500, 2)).toBe(true);
    expect(p.record('a', 300, 1)).toBe(false);
    expect(p.record('a', 400, 3)).toBe(true);
    expect(p.get('a')).toEqual({ score: 500, rating: 3 });
    expect(p.isComplete('a')).toBe(true);
    expect(p.isUnlocked(levels, 1)).toBe(true);
    expect(p.isUnlocked(levels, 2)).toBe(false);
    // persisted
    const again = createProgress(s);
    expect(again.get('a')).toEqual({ score: 500, rating: 3 });
  });
  it('remembers mute and survives reset', () => {
    const s = memStorage();
    const p = createProgress(s);
    p.setMuted(true);
    p.record('a', 1, 1);
    p.reset();
    expect(p.get('a')).toBeNull();
    expect(createProgress(s).muted).toBe(true);
  });
  it('keeps an old save working when new levels are added after it', () => {
    const campaign = [{ id: 'the-loom' }, { id: 'the-needle' }, { id: 'needle-gate' }];
    const saved = JSON.stringify({ levels: { 'the-loom': { score: 2000, rating: 3 }, 'first-light': { score: 100, rating: 1 } }, muted: true });
    const p = createProgress(memStorage({ [STORAGE_KEY]: saved }));
    expect(p.get('the-loom')).toEqual({ score: 2000, rating: 3 });
    expect(p.get('the-needle')).toBeNull();
    expect(p.isUnlocked(campaign, 1)).toBe(true);
    expect(p.isUnlocked(campaign, 2)).toBe(false);
    expect(p.muted).toBe(true);
  });
  it('ignores corrupt data', () => {
    const p = createProgress(memStorage({ [STORAGE_KEY]: '{not json' }));
    expect(p.get('a')).toBeNull();
    const q = createProgress(memStorage({ [STORAGE_KEY]: '{"levels": 5}' }));
    expect(q.get('a')).toBeNull();
  });
  it('works without storage or when storage throws', () => {
    const p = createProgress(undefined);
    expect(p.record('a', 1, 1)).toBe(true);
    const throwing = {
      getItem() {
        throw new Error('denied');
      },
      setItem() {
        throw new Error('quota');
      },
    };
    const q = createProgress(throwing);
    expect(q.record('a', 10, 2)).toBe(true);
    expect(q.get('a')).toEqual({ score: 10, rating: 2 });
  });
});
