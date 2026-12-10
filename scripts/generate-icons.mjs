// Draws the Starloom app icons (dark sky, gold four-point star, cyan ring) as PNGs.
// No image library: the pixels are the same spark the in-game favicon uses.
// Usage: node scripts/generate-icons.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { mulberry32 } from '../src/core/rng.js';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const ICON_BG = [5, 7, 26, 255];

// The favicon path, centred and scaled so the long tips land on the unit circle.
const STAR = [
  [0, -1],
  [2.4 / 11, -2.4 / 11],
  [1, 0],
  [2.4 / 11, 2.4 / 11],
  [0, 1],
  [-2.4 / 11, 2.4 / 11],
  [-1, 0],
  [-2.4 / 11, -2.4 / 11],
];

export const ICON_SPECS = [
  { file: 'icons/icon-192.png', size: 192, maskable: false },
  { file: 'icons/icon-512.png', size: 512, maskable: false },
  { file: 'icons/icon-maskable-192.png', size: 192, maskable: true },
  { file: 'icons/icon-maskable-512.png', size: 512, maskable: true },
  { file: 'icons/apple-touch-icon.png', size: 180, maskable: false },
];

function inside(x, y, poly) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const yi = poly[i][1];
    const yj = poly[j][1];
    if ((yi > y) !== (yj > y)) {
      const xi = poly[i][0];
      const xj = poly[j][0];
      if (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
  }
  return hit;
}

function over(r, g, b, sr, sg, sb, a) {
  const k = a < 0 ? 0 : a > 1 ? 1 : a;
  return [r + (sr - r) * k, g + (sg - g) * k, b + (sb - b) * k];
}

/** RGBA bytes, opaque, deterministic. Maskable icons keep the star inside the centre 80% safe zone. */
export function renderIcon(size, { maskable = false } = {}) {
  const data = new Uint8ClampedArray(size * size * 4);
  const tip = (maskable ? 0.3 : 0.4) * size;
  const cx = (size - 1) / 2;
  const cy = cx;
  const poly = STAR.map(([x, y]) => [cx + x * tip, cy + y * tip]);
  const inner = STAR.map(([x, y]) => [cx + x * tip * 0.42, cy + y * tip * 0.42]);
  const rng = mulberry32(2026 + size * 2 + (maskable ? 1 : 0));
  const dots = [];
  const dotCount = Math.max(10, Math.round(size / 12));
  for (let i = 0; i < dotCount; i++) {
    const a = rng() * Math.PI * 2;
    const d = rng() * tip * 0.95;
    dots.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d, 0.45 + rng() * 0.9, 0.35 + rng() * 0.5]);
  }
  const glowR = tip * 1.15;
  const ringR = tip * 0.78;
  const ringW = Math.max(1.15, size / 170);
  const coreR = tip * 0.075;

  function shade(px, py) {
    let r = ICON_BG[0];
    let g = ICON_BG[1];
    let b = ICON_BG[2];
    const dx = px - cx;
    const dy = py - cy;
    const dist = Math.hypot(dx, dy);
    for (let i = 0; i < dots.length; i++) {
      const ddx = px - dots[i][0];
      const ddy = py - dots[i][1];
      const rad = dots[i][2];
      if (ddx * ddx + ddy * ddy <= rad * rad) {
        [r, g, b] = over(r, g, b, 223, 232, 255, dots[i][3]);
      }
    }
    if (dist < glowR) {
      const t = 1 - dist / glowR;
      [r, g, b] = over(r, g, b, 120, 190, 255, t * t * 0.42);
    }
    const ring = Math.abs(dist - ringR);
    if (ring < ringW) {
      [r, g, b] = over(r, g, b, 120, 230, 255, (1 - ring / ringW) * 0.92);
    }
    if (inside(px, py, poly)) {
      const u = Math.min(1, Math.max(0, (py - (cy - tip)) / (tip * 2)));
      r = 255;
      g = 246 + (157 - 246) * u;
      b = 220 + (92 - 220) * u;
      if (inside(px, py, inner)) {
        r = 255;
        g = 250;
        b = 236;
      }
    }
    if (dist <= coreR) {
      r = 234;
      g = 255;
      b = 255;
    }
    return [r, g, b];
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < 2; sy++) {
        for (let sx = 0; sx < 2; sx++) {
          const c = shade(x + (sx + 0.5) / 2, y + (sy + 0.5) / 2);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const i = (y * size + x) * 4;
      data[i] = Math.round(r * 0.25);
      data[i + 1] = Math.round(g * 0.25);
      data[i + 2] = Math.round(b * 0.25);
      data[i + 3] = 255;
    }
  }
  return data;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

export function encodePng(width, height, rgba) {
  if (rgba.length !== width * height * 4) throw new Error(`rgba length ${rgba.length} does not match ${width}x${height}`);
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const row = y * (1 + width * 4);
    raw[row] = 0;
    for (let x = 0; x < width * 4; x++) raw[row + 1 + x] = rgba[y * width * 4 + x];
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const LAUNCHER = {
  mdpi: { launcher: 48, foreground: 108 },
  hdpi: { launcher: 72, foreground: 162 },
  xhdpi: { launcher: 96, foreground: 216 },
  xxhdpi: { launcher: 144, foreground: 324 },
  xxxhdpi: { launcher: 192, foreground: 432 },
};

const SPLASHES = [
  ['drawable/splash.png', 480, 320],
  ['drawable-land-mdpi/splash.png', 480, 320],
  ['drawable-land-hdpi/splash.png', 800, 480],
  ['drawable-land-xhdpi/splash.png', 1280, 720],
  ['drawable-land-xxhdpi/splash.png', 1600, 960],
  ['drawable-land-xxxhdpi/splash.png', 1920, 1280],
  ['drawable-port-mdpi/splash.png', 320, 480],
  ['drawable-port-hdpi/splash.png', 480, 800],
  ['drawable-port-xhdpi/splash.png', 720, 1280],
  ['drawable-port-xxhdpi/splash.png', 960, 1600],
  ['drawable-port-xxxhdpi/splash.png', 1280, 1920],
];

/** A dark frame with the star centred. Used for the Android splash screens. */
export function renderSplash(width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = ICON_BG[0];
    data[i + 1] = ICON_BG[1];
    data[i + 2] = ICON_BG[2];
    data[i + 3] = 255;
  }
  const side = Math.max(32, Math.round(Math.min(width, height) * 0.42));
  const icon = renderIcon(side, { maskable: true });
  const ox = Math.floor((width - side) / 2);
  const oy = Math.floor((height - side) / 2);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const s = (y * side + x) * 4;
      const d = ((oy + y) * width + (ox + x)) * 4;
      data[d] = icon[s];
      data[d + 1] = icon[s + 1];
      data[d + 2] = icon[s + 2];
      data[d + 3] = 255;
    }
  }
  return data;
}

function writePng(path, width, height, rgba) {
  const png = encodePng(width, height, rgba);
  mkdirSync(dirname(path), { recursive: true });
  let prev = null;
  try {
    prev = readFileSync(path);
  } catch {
    prev = null;
  }
  if (!prev || !prev.equals(png)) writeFileSync(path, png);
}

/** Launcher icons and splashes for the Capacitor Android project. */
export function writeAndroidResources(resDir) {
  const written = [];
  for (const [density, sizes] of Object.entries(LAUNCHER)) {
    const dir = join(resDir, `mipmap-${density}`);
    const launcher = renderIcon(sizes.launcher, { maskable: false });
    const foreground = renderIcon(sizes.foreground, { maskable: true });
    for (const name of ['ic_launcher.png', 'ic_launcher_round.png']) {
      const path = join(dir, name);
      writePng(path, sizes.launcher, sizes.launcher, launcher);
      written.push(path);
    }
    const fg = join(dir, 'ic_launcher_foreground.png');
    writePng(fg, sizes.foreground, sizes.foreground, foreground);
    written.push(fg);
  }
  for (const [rel, width, height] of SPLASHES) {
    const path = join(resDir, rel);
    writePng(path, width, height, renderSplash(width, height));
    written.push(path);
  }
  return written;
}

export function writeIcons(root = repo) {
  const written = [];
  for (const spec of ICON_SPECS) {
    const path = join(root, spec.file);
    mkdirSync(dirname(path), { recursive: true });
    const png = encodePng(spec.size, spec.size, renderIcon(spec.size, { maskable: spec.maskable }));
    let prev = null;
    try {
      prev = readFileSync(path);
    } catch {
      prev = null;
    }
    if (!prev || !prev.equals(png)) writeFileSync(path, png);
    written.push(path);
  }
  return written;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const path of writeIcons()) console.log(`Wrote ${path}`);
  const res = join(repo, 'android/app/src/main/res');
  for (const path of writeAndroidResources(res)) console.log(`Wrote ${path}`);
}
