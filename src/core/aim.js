// Mapping from player input to a launch velocity.
import { clamp } from './vec.js';

export const MAX_DRAG = 170; // world px of drag for full power
export const MIN_DRAG = 14; // shorter drags cancel the throw
export const MIN_SPEED = 230; // px/s at the weakest throw (stops "dribble" throws that let gravity do all the work)
export const MAX_SPEED = 660; // px/s at full power

export const speedForPower = (power) => MIN_SPEED + clamp(power, 0, 1) * (MAX_SPEED - MIN_SPEED);

/** Slingshot: dragging by (dx, dy) throws in the opposite direction. Returns {vx, vy, power} or null. */
export function dragToVelocity(dx, dy) {
  const l = Math.hypot(dx, dy);
  if (l < MIN_DRAG) return null;
  const power = clamp((l - MIN_DRAG) / (MAX_DRAG - MIN_DRAG), 0, 1);
  const speed = speedForPower(power);
  return { vx: (-dx / l) * speed, vy: (-dy / l) * speed, power };
}

/** Keyboard aim: angle in radians (0 = right, y down), power 0..1. */
export function aimToVelocity(angle, power) {
  const p = clamp(power, 0, 1);
  const s = speedForPower(p);
  return { vx: Math.cos(angle) * s, vy: Math.sin(angle) * s, power: p };
}

export function velocityToAim(vx, vy) {
  const s = Math.hypot(vx, vy);
  return { angle: Math.atan2(vy, vx), power: clamp((s - MIN_SPEED) / (MAX_SPEED - MIN_SPEED), 0, 1) };
}
