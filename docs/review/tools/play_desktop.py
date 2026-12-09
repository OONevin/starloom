from pathlib import Path
import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from playwright.sync_api import sync_playwright
srv = start_server(); log={'requests':[], 'errors':[], 'levels':[]}
try:
  with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required','--enable-precise-memory-info'])
    ctx = b.new_context(viewport={'width':1280,'height':720})
    page = ctx.new_page()
    page.on('request', lambda r: log['requests'].append(r.url))
    page.on('console', lambda m: log['errors'].append(f'{m.type}: {m.text}') if m.type in ('error','warning') else None)
    page.on('pageerror', lambda e: log['errors'].append(f'pageerror {e}'))
    page.goto(URL+'?test'); page.wait_for_timeout(1000)
    page.screenshot(path=str(SHOTS/'desktop-01-title.png'))
    page.click('#btn-levels'); page.wait_for_timeout(500)
    page.screenshot(path=str(SHOTS/'desktop-02-levelselect-fresh.png'))
    page.click('#btn-levels-back'); page.wait_for_timeout(300)
    page.click('#btn-play'); page.wait_for_timeout(800)
    page.screenshot(path=str(SHOTS/'desktop-03-level1-start.png'))
    # aim (hold) screenshot
    pick = page.evaluate(WITNESS_JS)[0]
    mouse_throw(page,pick,hold=True); page.wait_for_timeout(300)
    page.screenshot(path=str(SHOTS/'desktop-04-level1-aiming.png'))
    page.mouse.up(); page.wait_for_timeout(500)
    page.screenshot(path=str(SHOTS/'desktop-05-level1-flight.png'))
    st = wait_phase(page,['won','lost']); page.wait_for_timeout(1700)
    page.screenshot(path=str(SHOTS/'desktop-06-level1-result.png')); log['levels'].append(('first-light', st))
    # a deliberately bad play on level 2: three throws straight up weak -> lose panel
    page.click('#btn-next'); page.wait_for_timeout(700)
    bad = {'deg': 200, 'power': 0.9, 'dragLen': 14+0.9*156}
    for i in range(3):
        wait_phase(page,['aiming','lost']); page.wait_for_timeout(250)
        mouse_throw(page,bad); page.wait_for_timeout(300)
        if i==0:
            page.wait_for_timeout(300); page.screenshot(path=str(SHOTS/'desktop-07-level2-badthrow.png'))
    st=wait_phase(page,['lost']); page.wait_for_timeout(1400)
    page.screenshot(path=str(SHOTS/'desktop-08-level2-lose.png')); log['levels'].append(('the-bend (bad throws)', st))
    # retry and win
    page.click('#btn-retry'); page.wait_for_timeout(500)
    st=play_witness(page); page.wait_for_timeout(1500); log['levels'].append(('the-bend', st))
    # go through levels 3..12, shot on 4,7,10,12
    for idx in range(2,12):
        page.click('#btn-next'); page.wait_for_timeout(700)
        n = idx+1
        if n in (4,7,10,12):
            page.screenshot(path=str(SHOTS/f'desktop-level{n:02d}-start.png'))
        st=play_witness(page); page.wait_for_timeout(1500)
        log['levels'].append((f'level{n}', st))
        if n in (7,10,12):
            page.screenshot(path=str(SHOTS/f'desktop-level{n:02d}-result.png'))
    page.click('#btn-result-levels'); page.wait_for_timeout(500)
    page.screenshot(path=str(SHOTS/'desktop-09-levelselect-complete.png'))
    page.click('#btn-levels-back'); page.wait_for_timeout(400)
    page.screenshot(path=str(SHOTS/'desktop-10-after-levels-back.png'))
    log['after_back_state']=page.evaluate('window.starloom.state')
    log['after_back_visible_panels']=page.evaluate("[...document.querySelectorAll('.screen')].filter(e=>!e.hidden).map(e=>e.id)")
    # daily
    page.reload(); page.wait_for_timeout(800)
    page.click('#btn-daily'); page.wait_for_timeout(800)
    page.screenshot(path=str(SHOTS/'desktop-11-daily-start.png'))
    st=play_witness(page); page.wait_for_timeout(1500)
    page.screenshot(path=str(SHOTS/'desktop-12-daily-result.png')); log['daily']=st
    log['share_visible']=page.is_visible('#btn-share')
    log['stored']=page.evaluate("localStorage.getItem('starloom.progress.v1')")
    b.close()
finally:
  srv.terminate()
ext=[u for u in log['requests'] if not u.startswith(URL)]
log['external_requests']=ext; log['request_count']=len(log['requests']); del log['requests']
print(json.dumps(log,indent=1))
json.dump(log, open(str(Path(__file__).resolve().parent.parent/'data/desktop.json'),'w'), indent=1)
