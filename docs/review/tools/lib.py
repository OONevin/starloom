import math, time, json, subprocess, os
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
SHOTS = ROOT / 'docs' / 'review'
PORT = 8811
URL = f'http://localhost:{PORT}/'
CHROME = '/usr/bin/google-chrome'
WITNESS_JS = """
async () => {
  const { MIN_DRAG, MAX_DRAG } = await import('/src/core/aim.js');
  const level = window.starloom.current();
  return level.witness.map(t => ({ deg: t.deg, power: t.power, dragLen: MIN_DRAG + t.power * (MAX_DRAG - MIN_DRAG) }));
}
"""
def start_server():
    p = subprocess.Popen(['node', str(ROOT/'scripts'/'serve.mjs'), str(ROOT)], env={**os.environ,'PORT':str(PORT)}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.8); return p
def drag_pts(page, pick, start=None):
    view = page.evaluate('window.starloom.view()')
    a = math.radians(pick['deg']); L = pick['dragLen']*view['scale']
    vp = page.viewport_size; sx, sy = start or (vp['width']/2, vp['height']/2)
    wx, wy = -math.cos(a), -math.sin(a)
    dx, dy = (-wy, wx) if view['rot'] else (wx, wy)
    return (sx, sy), (sx+dx*L, sy+dy*L)
def mouse_throw(page, pick, steps=20, hold=False):
    (sx,sy),(ex,ey)=drag_pts(page,pick)
    page.mouse.move(sx,sy); page.mouse.down(); page.mouse.move(ex,ey,steps=steps)
    if hold: return
    page.mouse.up()
def phase(page):
    st = page.evaluate('window.starloom.state'); return st and st['phase']
def wait_phase(page, phases, timeout=15):
    end=time.time()+timeout
    while time.time()<end:
        st=page.evaluate('window.starloom.state')
        if st and st['phase'] in phases: return st
        page.wait_for_timeout(50)
    return page.evaluate('window.starloom.state')
def play_witness(page, shot_prefix=None):
    for k,pick in enumerate(page.evaluate(WITNESS_JS)):
        wait_phase(page,['aiming','won','lost']); page.wait_for_timeout(250)
        mouse_throw(page,pick,steps=25); page.wait_for_timeout(150)
    return wait_phase(page,['won','lost'])
