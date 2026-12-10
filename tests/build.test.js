import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build, verify } from '../scripts/build.mjs';
import { createStaticServer, isPublic } from '../scripts/serve.mjs';

const repo = resolve(process.cwd());
const out = join(repo, '_site-test');
let server;
let base;

beforeAll(async () => {
  build(out);
  server = createStaticServer(out);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterAll(() => {
  server?.close();
  rmSync(out, { recursive: true, force: true });
});

describe('build (R-02)', () => {
  it('copies the game and the PWA shell: pages, manifest, worker, icons, src/ and .nojekyll', () => {
    expect(readdirSync(out).sort()).toEqual(['.nojekyll', 'icons', 'index.html', 'manifest.webmanifest', 'src', 'styles.css', 'sw.js']);
    expect(existsSync(join(out, 'src', 'main.js'))).toBe(true);
    expect(existsSync(join(out, 'icons', 'icon-512.png'))).toBe(true);
    expect(existsSync(join(out, 'package.json'))).toBe(false);
    expect(existsSync(join(out, 'tests'))).toBe(false);
    expect(existsSync(join(out, 'docs'))).toBe(false);
  });
  it('uses relative paths only, so it works under /<repo>/ on Pages', () => {
    expect(verify(out)).toEqual([]);
  });
  it('the verifier does catch absolute and missing references', () => {
    const bad = mkdtempSync(join(repo, '_site-bad-'));
    try {
      build(bad);
      writeFileSync(join(bad, 'index.html'), readFileSync(join(bad, 'index.html'), 'utf8').replace('styles.css', '/styles.css').replace('src/main.js', 'src/nope.js'));
      const problems = verify(bad);
      expect(problems.some((p) => p.includes('non-relative'))).toBe(true);
      expect(problems.some((p) => p.includes('missing src/nope.js'))).toBe(true);
    } finally {
      rmSync(bad, { recursive: true, force: true });
    }
  });
  it('refuses to build outside the repository', () => {
    expect(() => build('/tmp/starloom-elsewhere')).toThrow(/refusing/);
    expect(() => build(repo)).toThrow(/refusing/);
  });
});

describe('static server (R-16)', () => {
  it('serves the game files from the built folder with the right types', async () => {
    const html = await fetch(`${base}/`);
    expect(html.status).toBe(200);
    expect(html.headers.get('content-type')).toContain('text/html');
    expect((await fetch(`${base}/src/main.js`)).headers.get('content-type')).toContain('text/javascript');
    expect((await fetch(`${base}/styles.css`)).status).toBe(200);
    expect((await fetch(`${base}/manifest.webmanifest`)).headers.get('content-type')).toContain('application/manifest+json');
    expect((await fetch(`${base}/sw.js`)).headers.get('content-type')).toContain('text/javascript');
    expect((await fetch(`${base}/icons/icon-192.png`)).headers.get('content-type')).toContain('image/png');
  });
  it('refuses everything else, including traversal and repo files', async () => {
    for (const p of ['/package.json', '/.nojekyll', '/src', '/src/', '/%2e%2e/package.json', '/..%2fpackage.json', '/src/../../package.json', '/missing.js']) {
      expect((await fetch(`${base}${p}`)).status, p).toBe(404);
    }
  });
  it('listens on the loopback interface only', () => {
    expect(server.address().address).toBe('127.0.0.1');
  });
  it('decides what is public', () => {
    expect(isPublic('index.html')).toBe(true);
    expect(isPublic('src/core/game.js')).toBe(true);
    expect(isPublic('manifest.webmanifest')).toBe(true);
    expect(isPublic('sw.js')).toBe(true);
    expect(isPublic('icons/icon-192.png')).toBe(true);
    expect(isPublic('icons/notes.txt')).toBe(false);
    expect(isPublic('docs/PRD.md')).toBe(false);
    expect(isPublic('src/../package.json')).toBe(false);
    expect(isPublic('')).toBe(false);
  });
});

describe('workflows (R-02)', () => {
  const ci = readFileSync(join(repo, '.github/workflows/ci.yml'), 'utf8');
  const pages = readFileSync(join(repo, '.github/workflows/pages.yml'), 'utf8');
  it('CI runs the tests with coverage and the build', () => {
    expect(ci).toMatch(/npm ci/);
    expect(ci).toMatch(/npm run coverage/);
    expect(ci).toMatch(/npm run build/);
  });
  it('Pages tests, builds and publishes only the _site folder', () => {
    expect(pages).toMatch(/npm test/);
    expect(pages).toMatch(/npm run build/);
    expect(pages).toMatch(/path: _site/);
    expect(pages).toMatch(/deploy-pages/);
    expect(pages).toMatch(/pages: write/);
  });
});
