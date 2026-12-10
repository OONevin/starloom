// Lightweight particle system. Logic only; the renderer draws `list`.
export function createParticles(rng = Math.random, max = 600) {
  const list = [];
  return {
    list,
    /** Emit `count` particles from (x, y). */
    burst(x, y, { count = 24, speed = 160, life = 0.8, color = '#fff', size = 2.2, spread = Math.PI * 2, dir = 0, drag = 2.2 } = {}) {
      for (let i = 0; i < count; i++) {
        const a = dir + (rng() - 0.5) * spread;
        const s = speed * (0.35 + rng() * 0.65);
        list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.6 + rng() * 0.4), age: 0, color, size: size * (0.6 + rng() * 0.8), drag });
      }
      if (list.length > max) list.splice(0, list.length - max);
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        if (p.age >= p.life) {
          list.splice(i, 1);
          continue;
        }
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy *= k;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    },
    clear() {
      list.length = 0;
    },
  };
}

/** Screen shake that decays over time. */
export function createShake(rng = Math.random) {
  let mag = 0;
  return {
    add(m) {
      mag = Math.min(18, mag + m);
    },
    update(dt) {
      mag = Math.max(0, mag - dt * 40);
    },
    offset() {
      if (mag <= 0) return { x: 0, y: 0 };
      return { x: (rng() - 0.5) * 2 * mag, y: (rng() - 0.5) * 2 * mag };
    },
    get magnitude() {
      return mag;
    },
  };
}

/**
 * Fit the portrait world into a viewport, centred. On landscape viewports the world is shown rotated
 * 90 degrees (pad on the left, throwing right) so it fills the screen. Returns a view used by
 * worldToScreen / screenToWorld / screenVecToWorld.
 */
export function fitView(cssW, cssH, world, padTop = 0, margin = 0.97, insets = {}) {
  const top = padTop + (insets.top || 0);
  const right = insets.right || 0;
  const bottom = insets.bottom || 0;
  const left = insets.left || 0;
  const availH = Math.max(1, cssH - top - bottom);
  const availW = Math.max(1, cssW - left - right);
  const rot = availW > availH;
  const dw = rot ? world.h : world.w; // displayed width in world units
  const dh = rot ? world.w : world.h;
  const scale = Math.min(availW / dw, availH / dh) * margin;
  return { scale, rot, H: world.h, ox: left + (availW - dw * scale) / 2, oy: top + (availH - dh * scale) / 2 };
}

/** World point to screen point. Rotation maps (x, y) to (H - y, x). */
export function worldToScreen(view, x, y) {
  const { scale: s, ox, oy } = view;
  return view.rot ? { x: ox + (view.H - y) * s, y: oy + x * s } : { x: ox + x * s, y: oy + y * s };
}

export function screenToWorld(view, sx, sy) {
  const { scale: s, ox, oy } = view;
  return view.rot ? { x: (sy - oy) / s, y: view.H - (sx - ox) / s } : { x: (sx - ox) / s, y: (sy - oy) / s };
}

/** A screen-space vector (already divided by scale) to a world vector. */
export function screenVecToWorld(view, dx, dy) {
  return view.rot ? { x: dy, y: -dx } : { x: dx, y: dy };
}

export function worldVecToScreen(view, x, y) {
  return view.rot ? { x: -y, y: x } : { x, y };
}

/** Canvas transform [a, b, c, d, e, f] for drawing in world units (before devicePixelRatio). */
export function viewMatrix(view, shakeX = 0, shakeY = 0) {
  const s = view.scale;
  return view.rot ? [0, s, -s, 0, view.ox + view.H * s + shakeX, view.oy + shakeY] : [s, 0, 0, s, view.ox + shakeX, view.oy + shakeY];
}
