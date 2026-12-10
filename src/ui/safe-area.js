// Safe-area insets, in CSS pixels. A probe reads env() directly; the custom properties
// are a second source for engines that resolve env() on variables but not on the probe.
const ZERO = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });

export function insetsFromCss(values = {}) {
  const px = (v) => {
    const n = parseFloat(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  return { top: px(values.top), right: px(values.right), bottom: px(values.bottom), left: px(values.left) };
}

export function readSafeArea(doc = globalThis.document) {
  try {
    if (!doc?.body || typeof globalThis.getComputedStyle !== 'function') return { ...ZERO };
    const probe = doc.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = [
      'position:fixed',
      'visibility:hidden',
      'pointer-events:none',
      'padding-top:env(safe-area-inset-top, 0px)',
      'padding-right:env(safe-area-inset-right, 0px)',
      'padding-bottom:env(safe-area-inset-bottom, 0px)',
      'padding-left:env(safe-area-inset-left, 0px)',
    ].join(';');
    doc.body.appendChild(probe);
    let fromProbe = { ...ZERO };
    let fromVars = { ...ZERO };
    try {
      const cs = getComputedStyle(probe);
      fromProbe = insetsFromCss({ top: cs.paddingTop, right: cs.paddingRight, bottom: cs.paddingBottom, left: cs.paddingLeft });
      const root = getComputedStyle(doc.documentElement);
      fromVars = insetsFromCss({
        top: root.getPropertyValue('--sat'),
        right: root.getPropertyValue('--sar'),
        bottom: root.getPropertyValue('--sab'),
        left: root.getPropertyValue('--sal'),
      });
    } finally {
      probe.remove();
    }
    return {
      top: Math.max(fromProbe.top, fromVars.top),
      right: Math.max(fromProbe.right, fromVars.right),
      bottom: Math.max(fromProbe.bottom, fromVars.bottom),
      left: Math.max(fromProbe.left, fromVars.left),
    };
  } catch {
    return { ...ZERO };
  }
}
