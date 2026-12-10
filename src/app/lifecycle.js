// Pause and resume when the page is hidden. Browsers and the Android WebView both fire
// visibilitychange; pagehide / pageshow cover the back-forward cache and iOS app switches.
// The simulation clock must not catch up a backgrounded throw in one frame.

export function createAppLifecycle({ document: doc, window: win, onPause, onResume, onVisible } = {}) {
  if (!doc || !win) throw new Error('document and window are required');
  let paused = false;

  const pause = () => {
    if (paused) return false;
    paused = true;
    onPause?.();
    return true;
  };

  const resume = () => {
    if (!paused) return false;
    paused = false;
    onResume?.();
    return true;
  };

  const show = () => {
    onVisible?.();
    resume();
  };

  const onVisibility = () => {
    if (doc.hidden) pause();
    else show();
  };

  const onPageHide = () => pause();

  const onPageShow = () => {
    if (!doc.hidden) show();
  };

  doc.addEventListener('visibilitychange', onVisibility);
  win.addEventListener('pagehide', onPageHide);
  win.addEventListener('pageshow', onPageShow);
  if (doc.hidden) pause();

  return {
    get paused() {
      return paused;
    },
    pause,
    resume,
    detach() {
      doc.removeEventListener('visibilitychange', onVisibility);
      win.removeEventListener('pagehide', onPageHide);
      win.removeEventListener('pageshow', onPageShow);
    },
  };
}
