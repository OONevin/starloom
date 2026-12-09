// Player-facing strings, kept pure so they can be tested.
export const REASONS = Object.freeze({
  lost: 'Drifted into the dark.',
  timeout: 'The thread ran out.',
  giant: 'Burned up in a giant.',
  void: 'Swallowed by a void.',
});

export const reasonText = (reason) => REASONS[reason] ?? 'Throw over.';

export function marks(rating, max = 3) {
  const r = Math.max(0, Math.min(max, rating | 0));
  return { on: '✦'.repeat(r), off: '✦'.repeat(max - r) };
}

export const formatScore = (n) => Math.round(n).toLocaleString('en-US');

export function resultCopy({ won, rating, launchesUsed, par, lit, total, isLast }) {
  if (won) {
    const title = rating === 3 ? 'Perfectly woven!' : rating === 2 ? 'Woven!' : 'Woven, just.';
    const sub = launchesUsed === 1 ? 'Every star in a single throw.' : `${launchesUsed} throws (par ${par}).`;
    const note = isLast ? 'That is every level in this preview. More constellations are on the way.' : '';
    return { title, sub, note };
  }
  return { title: 'Out of launches', sub: `${lit} of ${total} stars lit.`, note: 'Tip: a slower throw bends more.' };
}
