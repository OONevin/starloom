// Pointer (mouse, touch, pen) and keyboard input. Converts DOM events into simple callbacks.

/**
 * Slingshot drag on a surface. Drag vectors are reported in world units.
 * opts: { getScale(): number, enabled(): boolean, onStart(), onAim(dx, dy), onRelease(dx, dy), onCancel() }
 */
export function attachPointerAim(el, opts) {
  let active = null; // { id, x, y }
  const vec = (e) => {
    const s = opts.getScale() || 1;
    return [(e.clientX - active.x) / s, (e.clientY - active.y) / s];
  };
  function down(e) {
    if (active || !opts.enabled()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    active = { id: e.pointerId, x: e.clientX, y: e.clientY };
    el.setPointerCapture?.(e.pointerId);
    opts.onStart?.();
    opts.onAim(0, 0);
    e.preventDefault();
  }
  function move(e) {
    if (!active || e.pointerId !== active.id) return;
    opts.onAim(...vec(e));
    e.preventDefault();
  }
  function up(e) {
    if (!active || e.pointerId !== active.id) return;
    const v = vec(e);
    active = null;
    opts.onRelease(...v);
    e.preventDefault();
  }
  function cancel(e) {
    if (!active || e.pointerId !== active.id) return;
    active = null;
    opts.onCancel();
  }
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', cancel);
  return {
    get dragging() {
      return !!active;
    },
    cancel() {
      if (active) {
        active = null;
        opts.onCancel();
      }
    },
    detach() {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', cancel);
    },
  };
}

/** Keyboard: reports key presses and tracks held keys for continuous aiming. */
export function attachKeyboard(target, onKey) {
  const held = new Set();
  function down(e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (!e.repeat) onKey(e.code, e);
    held.add(e.code);
  }
  function up(e) {
    held.delete(e.code);
  }
  const blur = () => held.clear();
  target.addEventListener('keydown', down);
  target.addEventListener('keyup', up);
  target.addEventListener('blur', blur);
  return { held, detach: () => {
    target.removeEventListener('keydown', down);
    target.removeEventListener('keyup', up);
    target.removeEventListener('blur', blur);
  } };
}
