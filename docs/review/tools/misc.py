import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from playwright.sync_api import sync_playwright
srv=start_server(); log={}
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME)
    c=b.new_context(viewport={'width':1280,'height':720}); pg=c.new_page()
    try:
        pg.clock.install(time='2026-12-09T23:59:00-06:00')
        pg.goto(URL+'?test'); pg.wait_for_timeout(500)
        log['label_before']=pg.inner_text('#daily-date')
        pg.clock.run_for(120000)   # cross midnight
        pg.wait_for_timeout(200)
        log['label_after_midnight_no_reload']=pg.inner_text('#daily-date')
        pg.click('#btn-daily'); pg.wait_for_timeout(500)
        log['daily_level_after_midnight']=pg.evaluate('window.starloom.state')['level']
    except Exception as e: log['clock_err']=str(e)[:200]
    # navigation: after Play, which buttons exist to reach daily/title?
    c2=b.new_context(viewport={'width':1280,'height':720}); pg=c2.new_page(); pg.goto(URL+'?test'); pg.wait_for_timeout(500)
    pg.click('#btn-play'); pg.wait_for_timeout(400); pg.click('#btn-menu'); pg.wait_for_timeout(300)
    log['levels_screen_buttons']=pg.evaluate("[...document.querySelectorAll('#screen-levels button')].filter(b=>!b.disabled).map(b=>b.id||b.textContent.trim().slice(0,30))")
    log['title_visible_possible']=pg.evaluate("document.getElementById('btn-daily').offsetParent!==null")
    # focus order on title via Tab
    pg.reload(); pg.wait_for_timeout(500)
    log['title_initial_focus']=pg.evaluate('document.activeElement.id||document.activeElement.tagName')
    # level locked screen: fresh profile has levels 2..12 locked; check Daily/Play w/ keyboard only
    pg.keyboard.press('Enter'); pg.wait_for_timeout(500); log['enter_on_title_starts']=pg.evaluate('window.starloom.state')
    # title screen after win of last level: no next
    b.close()
finally: srv.terminate()
print(json.dumps(log,indent=1))
