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

/** Fit the square world into a viewport, centred. */
export function fitView(cssW, cssH, world, padTop = 0, margin = 0.97) {
  const availH = Math.max(1, cssH - padTop);
  const scale = Math.min(cssW / world.w, availH / world.h) * margin;
  return { scale, ox: (cssW - world.w * scale) / 2, oy: padTop + (availH - world.h * scale) / 2 };
}
