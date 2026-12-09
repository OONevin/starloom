from pathlib import Path
import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import statistics
from playwright.sync_api import sync_playwright
srv=start_server(); res={}
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME)
    for tag,vw,vh,mobile in [('desktop',1280,720,False),('phone',390,844,True)]:
      c=b.new_context(viewport={'width':vw,'height':vh},is_mobile=mobile,has_touch=mobile,device_scale_factor=2 if mobile else 1); pg=c.new_page()
      pg.goto(URL+'?test'); pg.wait_for_timeout(600); pg.evaluate('window.starloom.start(11)'); pg.wait_for_timeout(500)
      cdp=c.new_cdp_session(pg); cdp.send('Performance.enable')
      for rate in [1,4,6]:
        cdp.send('Emulation.setCPUThrottlingRate',{'rate':rate}); pg.wait_for_timeout(500)
        pg.evaluate("""() => { window.__ft=[]; let last=performance.now(); window.__run=true; (function f(t){ window.__ft.push(t-last); last=t; if(window.__run) requestAnimationFrame(f)})(last); }""")
        def metrics(): return {m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
        m0=metrics(); pg.wait_for_timeout(1500)
        # trigger heavy-ish activity: three witness throws with particles
        pg.evaluate('window.starloom.restart()')
        for pick in pg.evaluate(WITNESS_JS):
            wait_phase(pg,['aiming','won','lost']); pg.wait_for_timeout(100)
            pg.evaluate("window.starloom.launch(%f,%f)"%(0,-1)) if False else None
            if mobile:
                (sx,sy),(ex,ey)=drag_pts(pg,pick)
                cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':sx,'y':sy}]})
                for k in range(1,9): t=k/8; cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':sx+(ex-sx)*t,'y':sy+(ey-sy)*t}]})
                cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            else: mouse_throw(pg,pick,steps=15)
        pg.wait_for_timeout(3500)
        m1=metrics(); ft=pg.evaluate('window.__ft.slice()'); pg.evaluate('window.__run=false')
        ft=sorted(ft[3:]); frames=len(ft)
        res[f'{tag}_x{rate}']={'frames':frames,'median_ms':round(statistics.median(ft),1),'p95_ms':round(ft[int(frames*.95)],1),'max_ms':round(ft[-1],1),
          'main_thread_busy_ms_per_frame':round((m1['TaskDuration']-m0['TaskDuration'])*1000/frames,2),'script_ms_per_frame':round((m1['ScriptDuration']-m0['ScriptDuration'])*1000/frames,2)}
      cdp.send('Emulation.setCPUThrottlingRate',{'rate':1}); c.close()
    b.close()
finally: srv.terminate()
print(json.dumps(res,indent=1)); json.dump(res,open(str(Path(__file__).resolve().parent.parent/'data/perf.json'),'w'),indent=1)
