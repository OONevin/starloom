// Level validation and normalisation. Throws a descriptive Error for invalid data.
import { WORLD } from './physics.js';

export const DEFAULTS = Object.freeze({
  starR: 13,
  linkPad: 22, // link radius = core radius + linkPad
  voidR: 18,
  maxFlight: 5, // seconds per throw
  padClearance: 40,
  starMass: 0.4,
  giantMass: 4,
  giantR: 20,
  voidMass: -2.5, // voids push the shuttle away
  moonMass: 5, // pass-through attractors: they bend a throw and do not end it
  moonR: 28,
  needleR: 12, // solid points with no gravity
});

function num(v, name) {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${name} must be a finite number`);
  return v;
}

function inWorld(x, y, name) {
  if (x < 0 || y < 0 || x > WORLD.w || y > WORLD.h) throw new Error(`${name} is outside the play area`);
}

export function normalizeLevel(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('level must be an object');
  if (typeof raw.id !== 'string' || !raw.id) throw new Error('level.id is required');
  const id = raw.id;
  if (!raw.pad) throw new Error(`${id}: pad is required`);
  const pad = { x: num(raw.pad.x, `${id}: pad.x`), y: num(raw.pad.y, `${id}: pad.y`) };
  inWorld(pad.x, pad.y, `${id}: pad`);
  if (!Array.isArray(raw.stars) || raw.stars.length === 0) throw new Error(`${id}: at least one star is required`);

  const stars = raw.stars.map((s, i) => {
    const r = s.r ?? DEFAULTS.starR;
    const star = {
      x: num(s.x, `${id}: star ${i} x`),
      y: num(s.y, `${id}: star ${i} y`),
      mass: num(s.mass ?? DEFAULTS.starMass, `${id}: star ${i} mass`),
      r: num(r, `${id}: star ${i} r`),
      link: num(s.link ?? r + DEFAULTS.linkPad, `${id}: star ${i} link`),
    };
    inWorld(star.x, star.y, `${id}: star ${i}`);
    if (star.mass < 0) throw new Error(`${id}: star ${i} mass must not be negative`);
    if (star.link <= star.r) throw new Error(`${id}: star ${i} link radius must exceed its core`);
    return star;
  });

  const body = (kind, b, i, mass, r) => {
    const o = {
      x: num(b.x, `${id}: ${kind} ${i} x`),
      y: num(b.y, `${id}: ${kind} ${i} y`),
      mass: num(b.mass ?? mass, `${id}: ${kind} ${i} mass`),
      r: num(b.r ?? r, `${id}: ${kind} ${i} r`),
    };
    inWorld(o.x, o.y, `${id}: ${kind} ${i}`);
    if (o.r <= 0) throw new Error(`${id}: ${kind} ${i} radius must be positive`);
    return o;
  };
  // Giants attract and have a solid core. Voids repel and have a solid core. Neither needs lighting.
  const giants = (raw.giants ?? []).map((g, i) => body('giant', g, i, DEFAULTS.giantMass, DEFAULTS.giantR));
  const voids = (raw.voids ?? []).map((v, i) => body('void', v, i, DEFAULTS.voidMass, DEFAULTS.voidR));
  // Moons pull like a small giant and can be flown through. Needles are only a point: no pull, and a touch ends the throw.
  const moons = (raw.moons ?? []).map((m, i) => {
    const o = body('moon', m, i, DEFAULTS.moonMass, DEFAULTS.moonR);
    if (o.mass <= 0) throw new Error(`${id}: moon ${i} mass must be positive`);
    return o;
  });
  const needles = (raw.needles ?? []).map((n, i) => ({ ...body('needle', n, i, 0, DEFAULTS.needleR), mass: 0 }));

  for (const [i, b] of [...stars, ...giants, ...voids, ...moons, ...needles].entries()) {
    const d = Math.hypot(b.x - pad.x, b.y - pad.y);
    if (d < b.r + DEFAULTS.padClearance) throw new Error(`${id}: body ${i} is too close to the pad`);
  }

  const launches = num(raw.launches ?? 3, `${id}: launches`);
  if (!Number.isInteger(launches) || launches < 1) throw new Error(`${id}: launches must be a positive integer`);
  const par = num(raw.par ?? launches, `${id}: par`);
  if (!Number.isInteger(par) || par < 1 || par > launches) throw new Error(`${id}: par must be between 1 and launches`);

  return {
    id,
    name: String(raw.name ?? id),
    hint: String(raw.hint ?? ''),
    pad,
    stars,
    giants,
    voids,
    moons,
    needles,
    launches,
    par,
    maxFlight: num(raw.maxFlight ?? DEFAULTS.maxFlight, `${id}: maxFlight`),
  };
}
