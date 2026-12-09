from pathlib import Path
import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from playwright.sync_api import sync_playwright
def touch_throw(page, cdp, pick, hold=False):
    (sx,sy),(ex,ey)=drag_pts(page,pick)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':sx,'y':sy}]})
    for k in range(1,13):
        t=k/12; cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':sx+(ex-sx)*t,'y':sy+(ey-sy)*t}]})
    if not hold: cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
log={'errors':[], 'requests':[], 'checks':{}}
srv=start_server()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME)
    def new(vw,vh,mobile=True,**kw):
        c=b.new_context(viewport={'width':vw,'height':vh},is_mobile=mobile,has_touch=mobile,device_scale_factor=2 if mobile else 1,**kw)
        pg=c.new_page()
        pg.on('pageerror',lambda e: log['errors'].append(f'{vw}x{vh} pageerror {e}'))
        pg.on('console',lambda m: log['errors'].append(f'{vw}x{vh} {m.type}: {m.text}') if m.type=='error' else None)
        pg.on('request',lambda r: log['requests'].append(r.url))
        return c,pg
    # ---- portrait phone
    c,pg=new(390,844); pg.goto(URL+'?test'); pg.wait_for_timeout(900)
    pg.screenshot(path=str(SHOTS/'phone-01-title.png'))
    log['checks']['phone_title_card_fits']=pg.evaluate("(()=>{const r=document.querySelector('#screen-title .card').getBoundingClientRect();return {top:r.top,bottom:r.bottom,h:innerHeight}})()")
    pg.tap('#btn-levels'); pg.wait_for_timeout(400); pg.screenshot(path=str(SHOTS/'phone-02-levelselect.png'))
    log['checks']['phone_levels_card']=pg.evaluate("(()=>{const r=document.querySelector('#screen-levels .card').getBoundingClientRect();return {top:r.top,bottom:r.bottom,h:innerHeight}})()")
    pg.tap('#btn-levels-back'); pg.wait_for_timeout(300)
    pg.tap('#btn-play'); pg.wait_for_timeout(700)
    cdp=c.new_cdp_session(pg)
    pg.screenshot(path=str(SHOTS/'phone-03-level1-start.png'))
    pick=pg.evaluate(WITNESS_JS)[0]
    touch_throw(pg,cdp,pick,hold=True); pg.wait_for_timeout(300)
    pg.screenshot(path=str(SHOTS/'phone-04-level1-aiming.png'))
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); pg.wait_for_timeout(500)
    pg.screenshot(path=str(SHOTS/'phone-05-level1-flight.png'))
    st=wait_phase(pg,['won','lost']); pg.wait_for_timeout(1700)
    pg.screenshot(path=str(SHOTS/'phone-06-level1-result.png')); log['checks']['phone_l1']=st
    # go to level 12 via start hook and look
    pg.evaluate('window.starloom.start(11)'); pg.wait_for_timeout(600)
    pg.screenshot(path=str(SHOTS/'phone-07-level12-start.png'))
    # play level 12 with touch witness
    for pick in pg.evaluate(WITNESS_JS):
        wait_phase(pg,['aiming','won','lost']); pg.wait_for_timeout(250)
        touch_throw(pg,cdp,pick); pg.wait_for_timeout(200)
    st=wait_phase(pg,['won','lost']); pg.wait_for_timeout(500)
    pg.screenshot(path=str(SHOTS/'phone-08-level12-threaded.png')); pg.wait_for_timeout(1200)
    pg.screenshot(path=str(SHOTS/'phone-09-level12-result.png')); log['checks']['phone_l12']=st
    # Daily on phone
    pg.evaluate('window.starloom.startDaily()'); pg.wait_for_timeout(600)
    pg.screenshot(path=str(SHOTS/'phone-10-daily-start.png'))
    for pick in pg.evaluate(WITNESS_JS):
        wait_phase(pg,['aiming','won','lost']); pg.wait_for_timeout(250)
        touch_throw(pg,cdp,pick); pg.wait_for_timeout(200)
    st=wait_phase(pg,['won','lost']); pg.wait_for_timeout(1700)
    pg.screenshot(path=str(SHOTS/'phone-11-daily-result.png')); log['checks']['phone_daily']=st
    log['checks']['phone_scroll']=pg.evaluate("[document.documentElement.scrollWidth,document.documentElement.scrollHeight]")
    # tap target sizes
    log['checks']['phone_tap_targets']=pg.evaluate("[...document.querySelectorAll('.icon-btn, .btn')].filter(e=>e.offsetParent).map(e=>({id:e.id,w:Math.round(e.getBoundingClientRect().width),h:Math.round(e.getBoundingClientRect().height)}))")
    c.close()
    # ---- landscape phone sizes
    for (w,h,tag) in [(844,390,'land844'),(568,320,'land568')]:
        c,pg=new(w,h); pg.goto(URL+'?test'); pg.wait_for_timeout(800)
        pg.screenshot(path=str(SHOTS/f'phone-{tag}-01-title.png'))
        log['checks'][tag+'_title_card']=pg.evaluate("(()=>{const r=document.querySelector('#screen-title .card').getBoundingClientRect();return {top:Math.round(r.top),bottom:Math.round(r.bottom),h:innerHeight}})()")
        log['checks'][tag+'_play_btn_in_view']=pg.evaluate("(()=>{const r=document.querySelector('#btn-play').getBoundingClientRect();return {top:Math.round(r.top),bottom:Math.round(r.bottom),h:innerHeight}})()")
        log['checks'][tag+'_daily_btn']=pg.evaluate("(()=>{const r=document.querySelector('#btn-daily').getBoundingClientRect();return {top:Math.round(r.top),bottom:Math.round(r.bottom),h:innerHeight}})()")
        pg.evaluate("document.getElementById('btn-levels').click()"); pg.wait_for_timeout(400)
        pg.screenshot(path=str(SHOTS/f'phone-{tag}-02-levelselect.png'))
        log['checks'][tag+'_levels_card']=pg.evaluate("(()=>{const r=document.querySelector('#screen-levels .card').getBoundingClientRect();const b=document.querySelector('#btn-levels-back').getBoundingClientRect();return {cardTop:Math.round(r.top),cardBottom:Math.round(r.bottom),backBottom:Math.round(b.bottom),h:innerHeight}})()")
        pg.evaluate('window.starloom.start(0)'); pg.wait_for_timeout(600)
        cdp=c.new_cdp_session(pg)
        pg.screenshot(path=str(SHOTS/f'phone-{tag}-03-play.png'))
        st=play_witness_touch=None
        pick=pg.evaluate(WITNESS_JS)[0]; touch_throw(pg,cdp,pick); st=wait_phase(pg,['won','lost']); pg.wait_for_timeout(1700)
        pg.screenshot(path=str(SHOTS/f'phone-{tag}-04-result.png')); log['checks'][tag+'_play']=st
        log['checks'][tag+'_result_card']=pg.evaluate("(()=>{const r=document.querySelector('#panel-result .card').getBoundingClientRect();const bs=[...document.querySelectorAll('#panel-result .btn')].filter(e=>e.offsetParent).map(e=>Math.round(e.getBoundingClientRect().bottom));return {top:Math.round(r.top),bottom:Math.round(r.bottom),btnBottoms:bs,h:innerHeight}})()")
        c.close()
    b.close()
finally: srv.terminate()
log['external']=[u for u in log['requests'] if not u.startswith(URL)]; del log['requests']
print(json.dumps(log,indent=1)); json.dump(log,open(str(Path(__file__).resolve().parent.parent/'data/phone.json'),'w'),indent=1)
