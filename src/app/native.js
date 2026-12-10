// Optional Capacitor hooks. The web build never imports @capacitor packages (the Pages
// build is plain ES modules), so these talk to the bridge only when the native shell injected it.
export const NATIVE_BACKGROUND = '#05071a';

export function applyNativeChrome(cap) {
  const bar = cap?.Plugins?.StatusBar;
  if (!bar) return false;
  try {
    bar.setOverlaysWebView?.({ overlay: true });
    bar.setStyle?.({ style: 'DARK' });
    bar.setBackgroundColor?.({ color: NATIVE_BACKGROUND });
    return true;
  } catch {
    return false;
  }
}

export function bindNativeAppState(cap, handlers) {
  const app = cap?.Plugins?.App;
  const pause = handlers?.pause;
  const resume = handlers?.resume;
  if (!app || typeof app.addListener !== 'function' || typeof pause !== 'function' || typeof resume !== 'function') return false;
  app.addListener('appStateChange', (state) => {
    if (state?.isActive) resume();
    else pause();
  });
  return true;
}
