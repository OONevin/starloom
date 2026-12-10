// Stops a phone from panning or zooming the page while a throw is dragged.
// Menus (.screen) and the toast keep their own scrolling.

export function shouldPreventTouchMove(target) {
  if (!target || typeof target.closest !== 'function') return true;
  if (target.closest('#stage')) return true;
  if (target.closest('.screen, .toast')) return false;
  return true;
}

export function installViewportGuards(doc) {
  const onMove = (e) => {
    if (shouldPreventTouchMove(e.target)) e.preventDefault();
  };
  const onGesture = (e) => e.preventDefault();
  const onMenu = (e) => {
    if (e.target?.closest?.('#stage')) e.preventDefault();
  };
  doc.addEventListener('touchmove', onMove, { passive: false });
  doc.addEventListener('gesturestart', onGesture, { passive: false });
  doc.addEventListener('gesturechange', onGesture, { passive: false });
  doc.addEventListener('contextmenu', onMenu);
  return {
    detach() {
      doc.removeEventListener('touchmove', onMove);
      doc.removeEventListener('gesturestart', onGesture);
      doc.removeEventListener('gesturechange', onGesture);
      doc.removeEventListener('contextmenu', onMenu);
    },
  };
}
