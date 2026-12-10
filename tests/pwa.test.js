import { describe, it, expect } from 'vitest';
import { inflateSync } from 'node:zlib';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CACHE_NAME, CACHE_PREFIX, retiredCaches, shouldHandle } from '../src/pwa/cache.js';
import { registerServiceWorker, serviceWorkerScope, serviceWorkerUrl } from '../src/pwa/register.js';
import { listGameAssets, serviceWorkerSource } from '../scripts/service-worker.mjs';
import { ICON_BG, ICON_SPECS, encodePng, renderIcon } from '../scripts/generate-icons.mjs';

const root = process.cwd();

function decodePng(buf) {
  expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  let offset = 8;
  let width = 0;
  let height = 0;
  const idats = [];
  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      expect(data[8]).toBe(8);
      expect(data[9]).toBe(6);
    } else if (type === 'IDAT') idats.push(data);
    else if (type === 'IEND') break;
    offset += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idats));
  const rgba = Buffer.alloc(width * height * 4);
  const stride = width * 4;
  for (let y = 0; y < height; y++) {
    const row = y * (stride + 1);
    expect(raw[row]).toBe(0);
    raw.copy(rgba, y * stride, row + 1, row + 1 + stride);
  }
  return { width, height, rgba };
}

function pixel(rgba, width, x, y) {
  const i = (y * width + x) * 4;
  return [rgba[i], rgba[i + 1], rgba[i + 2], rgba[i + 3]];
}

describe('service worker cache', () => {
  const pages = 'https://oonevin.github.io/starloom/sw.js';

  it('keeps a versioned cache name the worker can embed', () => {
    expect(CACHE_NAME).toBe('starloom-v2');
    expect(CACHE_NAME.startsWith(CACHE_PREFIX)).toBe(true);
    expect(retiredCaches.toString()).toContain(CACHE_PREFIX);
  });

  it('answers same-origin GETs under the worker directory, including /starloom/', () => {
    expect(shouldHandle('GET', 'https://oonevin.github.io/starloom/index.html', pages)).toBe(true);
    expect(shouldHandle('GET', 'https://oonevin.github.io/starloom/', pages)).toBe(true);
    expect(shouldHandle('GET', 'https://oonevin.github.io/starloom', pages)).toBe(true);
    expect(shouldHandle('GET', 'https://oonevin.github.io/starloom/src/main.js?x=1', pages)).toBe(true);
    expect(shouldHandle('GET', 'https://oonevin.github.io/index.html', pages)).toBe(false);
    expect(shouldHandle('GET', 'https://oonevin.github.io/starloom-other/index.html', pages)).toBe(false);
    expect(shouldHandle('GET', 'https://example.com/starloom/index.html', pages)).toBe(false);
    expect(shouldHandle('POST', 'https://oonevin.github.io/starloom/index.html', pages)).toBe(false);
    expect(shouldHandle('GET', 'not a url', pages)).toBe(false);
    expect(shouldHandle('GET', 'https://oonevin.github.io/starloom/index.html', 'not a url')).toBe(false);
    const local = 'https://localhost/sw.js';
    expect(shouldHandle('GET', 'https://localhost/index.html', local)).toBe(true);
    expect(shouldHandle('GET', 'https://localhost/src/core/game.js', local)).toBe(true);
    expect(shouldHandle('GET', 'https://example.com/index.html', local)).toBe(false);
  });

  it('forgets older Starloom caches and leaves the current one', () => {
    expect(retiredCaches(['starloom-v2', 'starloom-v1', 'other', 3], CACHE_NAME)).toEqual(['starloom-v1']);
    expect(retiredCaches(['starloom-v2'], CACHE_NAME)).toEqual([]);
  });

  it('the committed worker matches the generator and names every game file', () => {
    const assets = listGameAssets(root);
    expect(assets).toContain('index.html');
    expect(assets).toContain('manifest.webmanifest');
    expect(assets).toContain('src/main.js');
    expect(assets).toContain('src/pwa/cache.js');
    expect(assets).toContain('icons/icon-512.png');
    expect(assets).toContain('icons/icon-maskable-512.png');
    expect(assets).toContain('icons/apple-touch-icon.png');
    expect(assets.some((p) => p.endsWith('sw.js'))).toBe(false);
    for (const rel of assets) expect(existsSync(join(root, rel)), rel).toBe(true);
    const source = serviceWorkerSource(root);
    expect(readFileSync(join(root, 'sw.js'), 'utf8')).toBe(source);
    expect(source).toContain(`const CACHE = ${JSON.stringify(CACHE_NAME)}`);
    expect(source).toContain("addEventListener('install'");
    expect(source).toContain("addEventListener('activate'");
    expect(source).toContain("addEventListener('fetch'");
    expect(source).toContain('ignoreSearch: true');
    expect(source).toContain("new URL('index.html', self.location.href)");
  });
});

describe('installable web app manifest', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const manifest = JSON.parse(readFileSync(join(root, 'manifest.webmanifest'), 'utf8'));

  it('has the fields Lighthouse requires to install, with relative URLs', () => {
    expect(manifest.name).toBe('Starloom');
    expect(manifest.short_name).toBe('Starloom');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('./index.html');
    expect(manifest.scope).toBe('./');
    expect(manifest.background_color).toBe('#05071a');
    expect(manifest.theme_color).toBe('#05071a');
    expect(manifest.prefer_related_applications).not.toBe(true);
    expect(manifest.orientation).toBe('any');
    const sizes = manifest.icons.map((icon) => icon.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect(manifest.icons.some((icon) => icon.purpose === 'any')).toBe(true);
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons) {
      expect(icon.src.startsWith('/')).toBe(false);
      expect(icon.src.startsWith('http')).toBe(false);
      expect(existsSync(join(root, icon.src))).toBe(true);
    }
  });

  it('links the manifest, the apple touch icon and the iOS standalone tags', () => {
    expect(html).toContain('rel="manifest" href="manifest.webmanifest"');
    expect(html).toContain('rel="apple-touch-icon" href="icons/apple-touch-icon.png"');
    expect(html).toContain('name="apple-mobile-web-app-capable" content="yes"');
    expect(html).toContain('name="mobile-web-app-capable" content="yes"');
    expect(html).toContain('name="apple-mobile-web-app-status-bar-style" content="black-translucent"');
    expect(html).toContain('name="apple-mobile-web-app-title" content="Starloom"');
    expect(html).toContain('viewport-fit=cover');
    expect(html).toContain('user-scalable=no');
    expect(html).toContain('maximum-scale=1');
    expect(html).toContain('name="theme-color" content="#05071a"');
  });
});

describe('app icons', () => {
  it('matches the generator, stays opaque, and keeps maskable art inside the safe zone', () => {
    for (const spec of ICON_SPECS) {
      const buf = readFileSync(join(root, spec.file));
      const png = encodePng(spec.size, spec.size, renderIcon(spec.size, { maskable: spec.maskable }));
      expect(Buffer.compare(buf, png), spec.file).toBe(0);
      const { width, height, rgba } = decodePng(buf);
      expect(width).toBe(spec.size);
      expect(height).toBe(spec.size);
      expect(pixel(rgba, width, 0, 0)).toEqual(ICON_BG);
      expect(pixel(rgba, width, width - 1, height - 1)).toEqual(ICON_BG);
      const mid = Math.floor(width / 2);
      expect(pixel(rgba, width, mid, mid)).toEqual([234, 255, 255, 255]);
      if (spec.maskable) {
        const x = Math.round(width * 0.5 + width * 0.42);
        expect(pixel(rgba, width, x, mid)).toEqual(ICON_BG);
      }
    }
  });
});

describe('service worker registration', () => {
  it('scopes the worker to the directory the page lives in', () => {
    const moduleUrl = 'https://oonevin.github.io/starloom/src/main.js';
    expect(serviceWorkerUrl(moduleUrl).href).toBe('https://oonevin.github.io/starloom/sw.js');
    expect(serviceWorkerScope(moduleUrl)).toBe('https://oonevin.github.io/starloom/');
    expect(serviceWorkerScope('http://localhost:8080/src/main.js')).toBe('http://localhost:8080/');
  });

  it('does nothing when the browser has no service worker', async () => {
    await expect(registerServiceWorker(undefined, 'http://localhost/src/main.js')).resolves.toBe(false);
    await expect(registerServiceWorker({}, 'http://localhost/src/main.js')).resolves.toBe(false);
    await expect(registerServiceWorker({ serviceWorker: {} }, 'http://localhost/src/main.js')).resolves.toBe(false);
  });

  it('registers with scope and updateViaCache, and swallows rejection', async () => {
    let args;
    const ok = { serviceWorker: { register: (...a) => { args = a; return Promise.resolve({}); } } };
    await expect(registerServiceWorker(ok, 'https://oonevin.github.io/starloom/src/main.js')).resolves.toBe(true);
    expect(args[0].href).toBe('https://oonevin.github.io/starloom/sw.js');
    expect(args[1]).toEqual({ scope: 'https://oonevin.github.io/starloom/', updateViaCache: 'none' });
    const bad = { serviceWorker: { register: () => Promise.reject(new Error('denied')) } };
    await expect(registerServiceWorker(bad, 'https://oonevin.github.io/starloom/src/main.js')).resolves.toBe(false);
    const thrown = { serviceWorker: { register: () => { throw new Error('sync'); } } };
    await expect(registerServiceWorker(thrown, 'https://oonevin.github.io/starloom/src/main.js')).resolves.toBe(false);
  });
});
