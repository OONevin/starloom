"""Headless browser smoke check and playtest for Starloom.

Starts the local static server, opens the game in headless Chrome via Playwright, plays every
level with real mouse drags (and level 1 with touch on a phone-sized screen), checks for console
errors and horizontal scrolling, and saves screenshots.

Usage: python3 scripts/smoke.py [output_dir] [--video]
Each level is played with its designed witness throws; the Daily Loom for today is played too.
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
SITE = '--site' in sys.argv  # test the built _site folder instead of the repo (review R-02)
PORT = int(os.environ.get('PORT', '8799'))
BASE = os.environ.get('SMOKE_URL')  # e.g. the live GitHub Pages URL; when set, no local server is started
URL = (BASE.rstrip('/') + '/?test') if BASE else f'http://localhost:{PORT}/?test'
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
SHOT_LEVEL = int(os.environ.get('SHOT_LEVEL', '10'))  # level index for the mid-flight screenshot

# Drag lengths for a level's designed witness throws (each level ships the throws it was designed from).
WITNESS_JS = """
async () => {
  const { MIN_DRAG, MAX_DRAG } = await import(new URL('src/core/aim.js', location.href.split('?')[0]).href);
  const level = window.starloom.current();
  return level.witness.map(t => ({ deg: t.deg, power: t.power, dragLen: MIN_DRAG + t.power * (MAX_DRAG - MIN_DRAG) }));
}
"""


def drag_points(page, pick, start=None):
    view = page.evaluate('window.starloom.view()')
    a = math.radians(pick['deg'])
    L = pick['dragLen'] * view['scale']
    vp = page.viewport_size
    sx, sy = start or (vp['width'] / 2, vp['height'] / 2)
    # slingshot: drag opposite to the throw direction, in world units, then into screen space
    wx, wy = -math.cos(a), -math.sin(a)
    dx, dy = (-wy, wx) if view['rot'] else (wx, wy)
    return (sx, sy), (sx + dx * L, sy + dy * L)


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
    if SITE:
        subprocess.run(['node', str(ROOT / 'scripts' / 'build.mjs')], check=True, cwd=ROOT)
    served = ROOT / '_site' if SITE else ROOT
    server = None if BASE else subprocess.Popen(['node', str(ROOT / 'scripts' / 'serve.mjs'), str(served)], env={**os.environ, 'PORT': str(PORT)}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8)
    report = {'servedFrom': BASE or ('_site (built)' if SITE else 'repo root'), 'desktop': [], 'mobile': {}, 'errors': []}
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
                throws = page.evaluate(WITNESS_JS)
                for k, pick in enumerate(throws):
                    wait_phase(page, ['aiming', 'won', 'lost'])
                    page.wait_for_timeout(300)
                    mouse_throw(page, pick, steps=30, hold_ms=500 if VIDEO else 120)
                    if i == SHOT_LEVEL and k == len(throws) - 1:
                        page.wait_for_timeout(1700)
                        page.screenshot(path=str(OUT / '02-flight.png'))
                    page.wait_for_timeout(200)
                st = wait_phase(page, ['won', 'lost'])
                report['desktop'].append({'level': st['level'], 'phase': st['phase'], 'score': st['score'], 'throws': len(throws)})
                page.wait_for_timeout(1500)
                if i == SHOT_LEVEL:
                    page.screenshot(path=str(OUT / '03-result.png'))
                if i < n - 1 and page.is_visible('#btn-next'):
                    page.click('#btn-next')
                    page.wait_for_timeout(1200 if VIDEO else 500)
            # Daily Loom
            page.evaluate('window.starloom.startDaily()')
            page.wait_for_timeout(600)
            for pick in page.evaluate(WITNESS_JS):
                wait_phase(page, ['aiming', 'won', 'lost'])
                page.wait_for_timeout(300)
                mouse_throw(page, pick, steps=30, hold_ms=120)
                page.wait_for_timeout(200)
            st = wait_phase(page, ['won', 'lost'])
            page.wait_for_timeout(1500)
            page.screenshot(path=str(OUT / '05-daily.png'))
            report['daily'] = {'level': st['level'], 'phase': st['phase'], 'score': st['score']}
            # restart resets state
            page.keyboard.press('KeyR')
            page.wait_for_timeout(300)
            report['restart'] = page.evaluate('window.starloom.state')
            ctx.close()

            # Landscape phone: the level select and its Back button must fit the screen (review R-01)
            lp = browser.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True).new_page()
            lp.goto(URL)
            lp.wait_for_timeout(500)
            lp.click('#btn-levels')
            lp.wait_for_timeout(500)
            fits = lp.evaluate('''() => ['btn-levels-back', 'level-grid'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; })''')
            lp.screenshot(path=str(OUT / '06-landscape-levels.png'))
            report['landscapeLevelSelectFits'] = all(fits)
            lp.context.close()
            sp = browser.new_context(viewport={'width': 568, 'height': 320}, is_mobile=True, has_touch=True).new_page()
            sp.goto(URL)
            sp.wait_for_timeout(500)
            sp.click('#btn-levels')
            sp.wait_for_timeout(500)
            fits = sp.evaluate('''() => ['btn-levels-back', 'level-grid'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; })''')
            report['smallLandscapeLevelSelectFits'] = all(fits)
            sp.context.close()

            # N-01/N-04/N-05: the whole level select (every tile, Back, Title) is on screen without scrolling,
            # level numbers are shown, and the Back/Title buttons are at least 44 px tall
            FIT_JS = '''() => {
              const scr = document.getElementById('screen-levels');
              const btns = [...document.querySelectorAll('#level-grid button, #btn-levels-back, #btn-home')];
              const off = btns.filter(b => { const r = b.getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth; }).length;
              const labels = [...document.querySelectorAll('#level-grid li:not(.daily-tile) .n')].filter(n => n.getClientRects().length && getComputedStyle(n).display !== 'none').length;
              const h = id => Math.round(document.getElementById(id).getBoundingClientRect().height);
              return { offscreen: off, scrollable: scr.scrollHeight - scr.clientHeight > 1, levelLabels: labels, backHeight: h('btn-levels-back'), titleHeight: h('btn-home') };
            }'''
            report['levelSelect'] = {}
            for (vw, vh) in [(360, 640), (390, 667), (1280, 720), (1366, 768), (390, 844), (844, 390), (568, 320)]:
                fp = browser.new_context(viewport={'width': vw, 'height': vh}).new_page()
                fp.goto(URL)
                fp.wait_for_timeout(400)
                fp.click('#btn-levels')
                fp.wait_for_timeout(400)
                report['levelSelect'][f'{vw}x{vh}'] = fp.evaluate(FIT_JS)
                if (vw, vh) == (360, 640):
                    fp.screenshot(path=str(OUT / '07-portrait360-levels.png'))
                fp.context.close()

            # Phone-sized screen with touch
            m = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
            mp = m.new_page()
            mp.on('pageerror', lambda e: report['errors'].append(f'mobile pageerror: {e}'))
            mp.goto(URL)
            mp.wait_for_timeout(800)
            mp.tap('#btn-play')
            mp.wait_for_timeout(600)
            cdp = m.new_cdp_session(mp)
            pick = mp.evaluate(WITNESS_JS)[0]
            touch_throw(mp, cdp, pick)
            mp.wait_for_timeout(1000)
            mp.screenshot(path=str(OUT / '04-phone.png'))
            st = wait_phase(mp, ['won', 'lost'])
            report['mobile'] = {
                'phase': st['phase'],
                'scrollWidth': mp.evaluate('document.documentElement.scrollWidth'),
                'scrollHeight': mp.evaluate('document.documentElement.scrollHeight'),
                'view': mp.evaluate('window.starloom.view()'),
                'playAreaWidthShare': mp.evaluate('window.starloom.view().scale * 600 / 390'),
            }
            m.close()
            browser.close()
    finally:
        if server:
            server.terminate()
    (OUT / 'smoke-report.json').write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))
    ok = (not report['errors'] and all(r['phase'] == 'won' for r in report['desktop']) and report['mobile'].get('phase') == 'won' and report['daily']['phase'] == 'won' and report['landscapeLevelSelectFits']
          and report['mobile']['scrollWidth'] <= 390 and report['restart']['score'] == 0 and report['restart']['launchesLeft'] >= 3 and report['smallLandscapeLevelSelectFits']
          and all(v['offscreen'] == 0 and not v['scrollable'] and v['levelLabels'] == 12 and v['backHeight'] >= 44 and v['titleHeight'] >= 44 for v in report['levelSelect'].values()))
    print('SMOKE', 'PASS' if ok else 'FAIL')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
