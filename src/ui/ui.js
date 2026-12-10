// DOM overlay: HUD, menus, result panel and toasts.
import { marks, formatScore, resultCopy } from './text.js';

const $ = (id) => document.getElementById(id);

export function createUI() {
  const screens = ['screen-title', 'screen-levels', 'panel-result'];
  let toastTimer = 0;

  function show(id) {
    for (const s of screens) $(s).hidden = s !== id;
    const focus = id && $(id).querySelector('.btn.primary:not([hidden]), button:not([disabled])');
    focus?.focus({ preventScroll: true });
  }

  function hud(visible) {
    $('hud').hidden = !visible;
  }

  function setLevel(index, name) {
    $('hud-num').textContent = index < 0 ? '' : String(index + 1);
    $('hud-name').textContent = name;
  }

  function setStats(launchesLeft, launches, score) {
    const pips = $('hud-launches');
    if (pips.childElementCount !== launches) {
      pips.replaceChildren(...Array.from({ length: launches }, () => Object.assign(document.createElement('span'), { className: 'pip' })));
    }
    [...pips.children].forEach((p, i) => p.classList.toggle('used', i >= launchesLeft));
    pips.setAttribute('aria-label', `${launchesLeft} of ${launches} launches left`);
    $('hud-score').textContent = formatScore(score);
  }

  function setMuted(m) {
    $('btn-mute').setAttribute('aria-pressed', String(m));
  }

  function toast(text, ms = 2600) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  /** Daily Loom tile: `daily` = { name, done: {score, rating} | null, onPick }. */
  function dailyTile(daily) {
    const li = document.createElement('li');
    li.className = 'daily-tile';
    const b = document.createElement('button');
    b.innerHTML = '<span class="n">Daily Loom</span><span class="nm"></span><span class="mk"></span>';
    b.querySelector('.nm').textContent = daily.name;
    const m = marks(daily.done?.rating ?? 0);
    b.querySelector('.mk').textContent = daily.done ? `${m.on}${'·'.repeat(m.off.length)} done today` : 'new today';
    b.setAttribute('aria-label', `Daily Loom, ${daily.name}, ${daily.done ? `done, best ${daily.done.rating} of 3` : 'not played yet'}`);
    b.addEventListener('click', daily.onPick);
    li.append(b);
    return li;
  }

  function renderLevels(levels, progress, onPick, daily) {
    const grid = $('level-grid');
    grid.replaceChildren(
      ...(daily ? [dailyTile(daily)] : []),
      ...levels.map((l, i) => {
        const li = document.createElement('li');
        const b = document.createElement('button');
        const unlocked = progress.isUnlocked(levels, i);
        const best = progress.get(l.id);
        const m = marks(best?.rating ?? 0);
        b.disabled = !unlocked;
        b.innerHTML = `<span class="n"><span class="nw">Level </span>${i + 1}</span><span class="nm"></span><span class="mk"></span>`;
        b.querySelector('.nm').textContent = unlocked ? l.name : 'Locked';
        b.querySelector('.mk').textContent = best ? m.on + '·'.repeat(m.off.length) : '';
        b.setAttribute('aria-label', unlocked ? `Level ${i + 1}, ${l.name}${best ? `, best ${best.rating} of 3` : ''}` : `Level ${i + 1}, locked`);
        b.addEventListener('click', () => onPick(i));
        li.append(b);
        return li;
      }),
    );
  }

  function showResult({ won, result, lit, total, par, isLast, best, share }) {
    const rating = won ? result.rating : 0;
    const copy = resultCopy({ won, rating, launchesUsed: result?.launchesUsed ?? 0, par, lit, total, isLast });
    $('result-title').textContent = copy.title;
    const m = marks(rating);
    $('result-marks').innerHTML = '';
    if (won) {
      const on = document.createElement('span');
      on.textContent = m.on;
      const off = document.createElement('span');
      off.className = 'off';
      off.textContent = m.off;
      $('result-marks').append(on, off);
    }
    $('result-sub').textContent = copy.sub;
    const dl = $('result-lines');
    dl.innerHTML = '';
    const line = (k, v, cls = '') => {
      const dt = document.createElement('dt');
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.textContent = v;
      if (cls) dd.className = cls;
      dl.append(dt, dd);
    };
    if (won) {
      line('Stars', formatScore(result.score - result.bonus));
      line('Unused launches', formatScore(result.bonus));
      line('Score', formatScore(result.score), 'total');
      if (best && best.score > result.score) line('Best', formatScore(best.score));
    }
    $('result-note').textContent = copy.note;
    $('btn-next').hidden = !won || isLast || !!share;
    const sb = $('btn-share');
    if (sb) {
      sb.hidden = !(won && share);
      sb.textContent = 'Copy result';
      sb.onclick = share
        ? async () => {
            try {
              await navigator.clipboard.writeText(share);
              sb.textContent = 'Copied';
            } catch {
              sb.textContent = 'Copy failed';
            }
          }
        : null;
    }
    show('panel-result');
  }

  return { show, hud, setLevel, setStats, setMuted, toast, renderLevels, showResult };
}
