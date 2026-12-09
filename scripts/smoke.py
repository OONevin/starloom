"""Headless browser smoke check and playtest for Starloom.

Starts the local static server, opens the game in headless Chrome via Playwright, plays every
level with real mouse drags (and level 1 with touch on a phone-sized screen), checks for console
errors and horizontal scrolling, and saves screenshots.

Usage: python3 scripts/smoke.py [output_dir] [--video]
Requires: Playwright for Python and a Chrome/Chromium binary (CHROME env var to override).
"""
import json
import math
import os
import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else ROOT / 'docs' / 'smoke'
VIDEO = '--video' in sys.argv
PORT = int(os.environ.get('PORT', '8799'))
URL = f'http://localhost:{PORT}/?test'
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')

# Finds, for a level, the one-throw launch with the most winning neighbours (the most forgiving aim).
PICK_JS = """
async (i) => {
  const { sampleThrows } = await import('/tests/solver.js');
  const { speedForPower, MIN_DRAG, MAX_DRAG } = await import('/src/core/aim.js');
  const level = window.starloom.levels[i];
  const full = (1 << level.stars.length) - 1;
  const wins = sampleThrows(level, { angleStepDeg: 1, powerStep: 0.02 }).filter(t => t.mask === full);
  const key = (d, p) => `${d}|${Math.round(p * 50)}`;
  const set = new Set(wins.map(t => key(t.deg, t.power)));
  let best = null, bestN = -1;
  for (const t of wins) {
    let n = 0;
    for (let dd = -2; dd <= 2; dd++) for (let dp = -2; dp <= 2; dp++) if (set.has(key((t.deg + dd + 360) % 360, t.power + dp * 0.02))) n++;
    if (n > bestN) { bestN = n; best = t; }
  }
  const dragLen = MIN_DRAG + best.power * (MAX_DRAG - MIN_DRAG);
  return { deg: best.deg, power: best.power, neighbours: bestN, dragLen, count: wins.length };
}
"""


def drag_points(page, pick, start=None):
    view = page.evaluate('window.starloom.view()')
    a = math.radians(pick['deg'])
    L = pick['dragLen'] * view['scale']
    vp = page.viewport_size
    sx, sy = start or (vp['width'] / 2, vp['height'] / 2)
    # slingshot: drag opposite to the throw direction
    return (sx, sy), (sx - math.cos(a) * L, sy - math.sin(a) * L)


def mouse_throw(page, pick, steps=20, hold_ms=0):
    (sx, sy), (ex, ey) = drag_points(page, pick)
    page.mouse.move(sx, sy)
    page.mouse.down()
    if VIDEO:
        # slow, visible drag for the recording
        for k in range(1, steps + 1):
            t = k / steps
            page.mouse.move(sx + (ex - sx) * t, sy + (ey - sy) * t)
            page.wait_for_timeout(25)
    else:
        page.mouse.move(ex, ey, steps=steps)
    if hold_ms:
        page.wait_for_timeout(hold_ms)
    page.mouse.up()


def touch_throw(page, cdp, pick):
    (sx, sy), (ex, ey) = drag_points(page, pick)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': sx, 'y': sy}]})
    for k in range(1, 13):
        t = k / 12
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': sx + (ex - sx) * t, 'y': sy + (ey - sy) * t}]})
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})


def wait_phase(page, phases, timeout=12):
    end = time.time() + timeout
    while time.time() < end:
        st = page.evaluate('window.starloom.state')
        if st and st['phase'] in phases:
            return st
        page.wait_for_timeout(50)
    return page.evaluate('window.starloom.state')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    server = subprocess.Popen(['node', str(ROOT / 'scripts' / 'serve.mjs'), str(ROOT)], env={**os.environ, 'PORT': str(PORT)}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8)
    report = {'desktop': [], 'mobile': {}, 'errors': []}
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
            ctx_args = {'viewport': {'width': 1280, 'height': 720}}
            if VIDEO:
                ctx_args['record_video_dir'] = str(OUT / 'video')
                ctx_args['record_video_size'] = {'width': 1280, 'height': 720}
            ctx = browser.new_context(**ctx_args)
            page = ctx.new_page()
            page.on('console', lambda m: report['errors'].append(f'{m.type}: {m.text}') if m.type == 'error' else None)
            page.on('pageerror', lambda e: report['errors'].append(f'pageerror: {e}'))
            page.goto(URL)
            page.wait_for_timeout(1200)
            page.screenshot(path=str(OUT / '01-title.png'))
            page.click('#btn-play')
            page.wait_for_timeout(700)
            n = page.evaluate('window.starloom.levels.length')
            for i in range(n):
                st = page.evaluate('window.starloom.state')
                assert st['level'] == page.evaluate(f'window.starloom.levels[{i}].id'), st
                pick = page.evaluate(PICK_JS, i)
                page.wait_for_timeout(400)
                mouse_throw(page, pick, steps=30, hold_ms=500 if VIDEO else 120)
                if i == n - 1:
                    page.wait_for_timeout(1500)
                    page.screenshot(path=str(OUT / '02-flight.png'))
                st = wait_phase(page, ['won', 'lost'])
                report['desktop'].append({'level': st['level'], 'phase': st['phase'], 'score': st['score'], 'pick': pick})
                page.wait_for_timeout(1500)
                if i == n - 1:
                    page.screenshot(path=str(OUT / '03-result.png'))
                if i < n - 1 and page.is_visible('#btn-next'):
                    page.click('#btn-next')
                    page.wait_for_timeout(1200 if VIDEO else 500)
            # restart resets state
            page.keyboard.press('KeyR')
            page.wait_for_timeout(300)
            report['restart'] = page.evaluate('window.starloom.state')
            ctx.close()

            # Phone-sized screen with touch
            m = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
            mp = m.new_page()
            mp.on('pageerror', lambda e: report['errors'].append(f'mobile pageerror: {e}'))
            mp.goto(URL)
            mp.wait_for_timeout(800)
            mp.tap('#btn-play')
            mp.wait_for_timeout(600)
            cdp = m.new_cdp_session(mp)
            pick = mp.evaluate(PICK_JS, 0)
            touch_throw(mp, cdp, pick)
            mp.wait_for_timeout(1000)
            mp.screenshot(path=str(OUT / '04-phone.png'))
            st = wait_phase(mp, ['won', 'lost'])
            report['mobile'] = {
                'phase': st['phase'],
                'scrollWidth': mp.evaluate('document.documentElement.scrollWidth'),
                'scrollHeight': mp.evaluate('document.documentElement.scrollHeight'),
                'view': mp.evaluate('window.starloom.view()'),
            }
            m.close()
            browser.close()
    finally:
        server.terminate()
    (OUT / 'smoke-report.json').write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))
    ok = (not report['errors'] and all(r['phase'] == 'won' for r in report['desktop']) and report['mobile'].get('phase') == 'won'
          and report['mobile']['scrollWidth'] <= 390 and report['restart']['score'] == 0 and report['restart']['launchesLeft'] == 3)
    print('SMOKE', 'PASS' if ok else 'FAIL')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
