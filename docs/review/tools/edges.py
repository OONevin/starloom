from pathlib import Path
import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from playwright.sync_api import sync_playwright
log={}; errs=[]
srv=start_server()
def attach(pg,tag):
    pg.on('pageerror',lambda e: errs.append(f'{tag}: pageerror {e}'))
    pg.on('console',lambda m: errs.append(f'{tag}: {m.type}: {m.text}') if m.type=='error' else None)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME, args=['--enable-precise-memory-info','--autoplay-policy=no-user-gesture-required'])
    # --- landscape overflow: can the level screen scroll?
    c=b.new_context(viewport={'width':844,'height':390},is_mobile=True,has_touch=True,device_scale_factor=2); pg=c.new_page(); attach(pg,'land')
    pg.goto(URL+'?test'); pg.wait_for_timeout(600)
    pg.evaluate("document.getElementById('btn-levels').click()"); pg.wait_for_timeout(300)
    log['land_levels_overflow']=pg.evaluate("(()=>{const s=document.getElementById('screen-levels');const cs=getComputedStyle(s);return {overflowY:cs.overflowY,scrollH:s.scrollHeight,clientH:s.clientHeight,bodyOverflow:getComputedStyle(document.body).overflow}})()")
    pg.evaluate("document.getElementById('screen-levels').scrollTop=500"); 
    log['land_levels_scrollTop_after_set']=pg.evaluate("document.getElementById('screen-levels').scrollTop")
    # elementFromPoint at back button center
    log['land_back_btn_hittable']=pg.evaluate("(()=>{const r=document.getElementById('btn-levels-back').getBoundingClientRect();return {y:r.top, inView:r.bottom<=innerHeight}})()")
    c.close()
    # --- desktop context for edge tests
    c=b.new_context(viewport={'width':1280,'height':720}); pg=c.new_page(); attach(pg,'edge')
    pg.goto(URL+'?test'); pg.wait_for_timeout(700); pg.click('#btn-play'); pg.wait_for_timeout(600)
    # 1) Space with focused HUD button: click restart with mouse (gives focus), then keyboard Space x2
    pick=pg.evaluate(WITNESS_JS)[0]
    pg.click('#btn-mute'); pg.wait_for_timeout(100)   # focus the mute button (HUD)
    log['focus_after_mute_click']=pg.evaluate('document.activeElement.id')
    muted_before=pg.evaluate("document.getElementById('btn-mute').getAttribute('aria-pressed')")
    pg.keyboard.press('Space'); pg.wait_for_timeout(100); pg.keyboard.press('Space'); pg.wait_for_timeout(300)
    muted_after=pg.evaluate("document.getElementById('btn-mute').getAttribute('aria-pressed')")
    log['space_on_focused_mute_btn']={'before':muted_before,'after':muted_after,'state':pg.evaluate('window.starloom.state')}
    # 2) Enter on focused HUD button during play
    # 3) keyboard play: aim and throw with keys on level 1
    pg.reload(); pg.wait_for_timeout(600); pg.click('#btn-play'); pg.wait_for_timeout(500)
    pg.mouse.move(5,700)
    pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(100); pg.keyboard.up('ArrowRight')
    pg.wait_for_timeout(100); pg.screenshot(path=str(SHOTS/'edge-keyboard-aim.png'))
    pg.keyboard.press('Space'); st=wait_phase(pg,['won','lost','aiming'],3); pg.wait_for_timeout(800)
    log['keyboard_throw']=pg.evaluate('window.starloom.state')
    # tap granularity: single 30ms tap changes angle by how much? measure via preview drawn? use many frames: count rAF during tap
    log['kb_tap_note']='see frame count below'
    log['kb_tap_frames']=pg.evaluate("""() => new Promise(res => { let frames=0; const t0=performance.now(); function f(){frames++; if(performance.now()-t0<400) requestAnimationFrame(f); else res(frames);} requestAnimationFrame(f); })""")
    # 4) rapid input: 30 Space presses, 30 R presses, canvas click-spam
    pg.keyboard.press('KeyR'); pg.wait_for_timeout(200)
    for i in range(30): pg.keyboard.press('Space')
    pg.wait_for_timeout(200); log['rapid_space']=pg.evaluate('window.starloom.state')
    for i in range(30): pg.keyboard.press('KeyR')
    pg.wait_for_timeout(200); log['rapid_R']=pg.evaluate('window.starloom.state')
    for i in range(10):
        pg.mouse.move(640,360); pg.mouse.down(); pg.mouse.move(640,420,steps=2); pg.mouse.up()
    pg.wait_for_timeout(300); log['rapid_drags']=pg.evaluate('window.starloom.state')
    # 5) Esc mid-flight then Back
    pg.keyboard.press('KeyR'); pg.wait_for_timeout(200)
    mouse_throw(pg,pg.evaluate(WITNESS_JS)[0]); pg.wait_for_timeout(300)
    s1=pg.evaluate('window.starloom.state'); pg.keyboard.press('Escape'); pg.wait_for_timeout(1500)
    s2=pg.evaluate('window.starloom.state'); pg.click('#btn-levels-back'); pg.wait_for_timeout(1500)
    s3=pg.evaluate('window.starloom.state'); log['esc_midflight']={'at_esc':s1,'while_menu_1.5s':s2,'after_back_1.5s':s3}
    # 6) Enter immediately after win (during 1.1s panel delay)
    pg.keyboard.press('KeyR'); pg.wait_for_timeout(200)
    mouse_throw(pg,pg.evaluate(WITNESS_JS)[0]); wait_phase(pg,['won']); pg.wait_for_timeout(150)
    pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    log['enter_during_win_delay']={'state':pg.evaluate('window.starloom.state'),'panels':pg.evaluate("[...document.querySelectorAll('.screen')].filter(e=>!e.hidden).map(e=>e.id)")}
    # 7) mid-drag resize + mid-flight resize
    pg.evaluate('window.starloom.start(0)'); pg.wait_for_timeout(400)
    pick=pg.evaluate(WITNESS_JS)[0]; mouse_throw(pg,pick,hold=True); pg.set_viewport_size({'width':390,'height':844}); pg.wait_for_timeout(300)
    log['resize_middrag_view']=pg.evaluate('window.starloom.view()'); pg.screenshot(path=str(SHOTS/'edge-resize-middrag.png'))
    pg.mouse.up(); pg.wait_for_timeout(200); log['resize_middrag_after_release']=pg.evaluate('window.starloom.state')
    pg.set_viewport_size({'width':1280,'height':720}); pg.wait_for_timeout(300)
    pg.keyboard.press('KeyR'); pg.wait_for_timeout(200)
    mouse_throw(pg,pg.evaluate(WITNESS_JS)[0]); pg.wait_for_timeout(250)
    for (w,h) in [(390,844),(844,390),(1280,720),(300,300)]: pg.set_viewport_size({'width':w,'height':h}); pg.wait_for_timeout(120)
    log['resize_midflight']={'state':pg.evaluate('window.starloom.state'),'canvas':pg.evaluate("[document.getElementById('stage').width,document.getElementById('stage').height]")}
    pg.set_viewport_size({'width':1280,'height':720}); pg.wait_for_timeout(200)
    # 8) multi-touch / second pointer while dragging, right-click
    pg.keyboard.press('KeyR'); pg.wait_for_timeout(200)
    pg.mouse.click(600,300,button='right'); pg.wait_for_timeout(100); log['right_click']=pg.evaluate('window.starloom.state')
    # 9) double-launch safety: launch API twice
    log['double_launch']=pg.evaluate("(()=>{const a=window.starloom.launch(0,-400);const b=window.starloom.launch(0,-400);return window.starloom.state})()")
    # 10) perf: frame times during flight on level 12 and idle
    pg.evaluate('window.starloom.start(11)'); pg.wait_for_timeout(500)
    pg.evaluate("""() => { window.__ft=[]; let last=performance.now(); (function f(t){ window.__ft.push(t-last); last=t; requestAnimationFrame(f)})(last); }""")
    heap0=pg.evaluate('performance.memory.usedJSHeapSize'); nodes0=pg.evaluate('document.getElementsByTagName("*").length')
    pg.wait_for_timeout(3000)
    idle=pg.evaluate('window.__ft.slice()'); pg.evaluate('window.__ft.length=0')
    for pick in pg.evaluate(WITNESS_JS):
        wait_phase(pg,['aiming','won','lost']); pg.wait_for_timeout(200); mouse_throw(pg,pick,steps=25)
    wait_phase(pg,['won','lost']); pg.wait_for_timeout(2500)
    flight=pg.evaluate('window.__ft.slice()')
    import statistics
    def summ(a): a=sorted(a[3:]); return {'n':len(a),'median_ms':round(statistics.median(a),2),'p95_ms':round(a[int(len(a)*.95)],2),'max_ms':round(a[-1],2)}
    log['frame_idle_l12']=summ(idle); log['frame_play_l12']=summ(flight)
    # leak test: 150 restart+throw cycles on level 12
    for i in range(150):
        pg.keyboard.press('KeyR'); pg.evaluate("window.starloom.launch(60,-480)"); pg.wait_for_timeout(40)
    pg.wait_for_timeout(1500)
    cdp=c.new_cdp_session(pg); cdp.send('HeapProfiler.collectGarbage')
    heap1=pg.evaluate('performance.memory.usedJSHeapSize'); nodes1=pg.evaluate('document.getElementsByTagName("*").length')
    log['leak']={'heap_before_MB':round(heap0/1e6,1),'heap_after_MB':round(heap1/1e6,1),'dom_nodes_before':nodes0,'dom_nodes_after':nodes1}
    # 11) frozen lifecycle: start flight, freeze 3s, resume
    pg.evaluate('window.starloom.start(11)'); pg.wait_for_timeout(300)
    pg.evaluate("window.starloom.launch(60,-480)"); pg.wait_for_timeout(100)
    try:
        cdp.send('Page.enable'); cdp.send('Page.setWebLifecycleState',{'state':'frozen'}); time.sleep(3)
        cdp.send('Page.setWebLifecycleState',{'state':'active'}); pg.wait_for_timeout(100)
        log['frozen_resume']={'ok':True,'state_100ms_after_resume':pg.evaluate('window.starloom.state')}
    except Exception as e: log['frozen_resume']={'ok':False,'err':str(e)[:150]}
    c.close()
    # --- localStorage failures
    for tag,script in [('getter_throws',"Object.defineProperty(window,'localStorage',{get(){throw new DOMException('denied','SecurityError')}});"),
                       ('setItem_quota',"Storage.prototype.setItem=function(){throw new DOMException('full','QuotaExceededError')};"),
                       ('corrupt_json',"localStorage.setItem('starloom.progress.v1','{not json');"),
                       ('corrupt_shape',"localStorage.setItem('starloom.progress.v1','{\"levels\":{\"first-light\":null,\"the-bend\":\"x\"},\"muted\":1}');"),
                       ('unlock_all_json',"localStorage.setItem('starloom.progress.v1',JSON.stringify({levels:{'first-light':{score:'<img src=x onerror=alert(1)>',rating:99}},muted:false}));")]:
        c=b.new_context(viewport={'width':1280,'height':720}); c.add_init_script(script); pg=c.new_page(); attach(pg,'ls-'+tag)
        pg.goto(URL+'?test'); pg.wait_for_timeout(600)
        try:
            pg.click('#btn-play'); pg.wait_for_timeout(500)
            st=play_witness(pg); pg.wait_for_timeout(1500)
            pg.click('#btn-result-levels'); pg.wait_for_timeout(300)
            log['ls_'+tag]={'won':st and st['phase'],'level_select_ok':pg.is_visible('#screen-levels'),'result_best_line':None}
        except Exception as e: log['ls_'+tag]={'error':str(e)[:200]}
        c.close()
    # --- reduced motion: does screenshot/inspection differ? check matchMedia usage + shake presence by sampling canvas diff after crash
    c=b.new_context(viewport={'width':1280,'height':720},reduced_motion='reduce'); pg=c.new_page(); attach(pg,'rm')
    pg.goto(URL+'?test'); pg.wait_for_timeout(500); pg.click('#btn-play'); pg.wait_for_timeout(1500)
    log['reduced_motion']={'matches':pg.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"),'card_animation_name_title':pg.evaluate("getComputedStyle(document.querySelector('#toast')).transitionDuration")}
    c.close()
    b.close()
finally: srv.terminate()
log['errors']=errs
print(json.dumps(log,indent=1)); json.dump(log,open(str(Path(__file__).resolve().parent.parent/'data/edges.json'),'w'),indent=1)
