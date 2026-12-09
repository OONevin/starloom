// Saved progress (best score and rating per level). Storage is injectable and failures are tolerated.
export const STORAGE_KEY = 'starloom.progress.v1';

export function createProgress(storage) {
  let data = { levels: {}, muted: false };
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.levels && typeof parsed.levels === 'object') {
        data = { levels: parsed.levels, muted: !!parsed.muted };
      }
    }
  } catch {
    // corrupt or unavailable storage: start fresh
  }

  function save() {
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  return {
    get: (id) => data.levels[id] ?? null,
    isComplete: (id) => !!data.levels[id],
    /** Level i is unlocked if it is the first, or the previous level is complete. */
    isUnlocked(levels, i) {
      if (i <= 0) return true;
      return !!data.levels[levels[i - 1]?.id];
    },
    record(id, score, rating) {
      const prev = data.levels[id];
      const best = {
        score: Math.max(prev?.score ?? 0, score),
        rating: Math.max(prev?.rating ?? 0, rating),
      };
      const improved = !prev || best.score > prev.score || best.rating > prev.rating;
      data.levels[id] = best;
      save();
      return improved;
    },
    get muted() {
      return data.muted;
    },
    setMuted(m) {
      data.muted = !!m;
      save();
    },
    reset() {
      data = { levels: {}, muted: data.muted };
      save();
    },
  };
}
