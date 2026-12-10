// Minimal static file server for local play: `npm start`, then open http://localhost:8080
// R-16: binds to 127.0.0.1 only and serves just the game and its PWA shell
// (index.html, styles.css, src/*.js, manifest, service worker, icons),
// never the rest of the repo. `node scripts/serve.mjs _site` serves the built folder instead.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
};

/** Only these paths are ever served. */
export function isPublic(rel) {
  const p = rel.split(sep).join('/');
  if (!p || p.startsWith('/') || p.includes('..')) return false;
  if (p === 'index.html' || p === 'styles.css' || p === 'manifest.webmanifest' || p === 'sw.js') return true;
  if (p.startsWith('src/') && p.endsWith('.js')) return true;
  if (p.startsWith('icons/') && p.endsWith('.png')) return true;
  return false;
}

export function createStaticServer(rootDir) {
  const root = resolve(rootDir);
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      let rel = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
      if (rel === '' || rel === '.') rel = 'index.html';
      const file = join(root, rel);
      if (file !== root && !file.startsWith(root + sep)) throw new Error('outside root');
      if (!isPublic(rel)) throw new Error('not a game file');
      if ((await stat(file)).isDirectory()) throw new Error('directory');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('Not found');
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 8080);
  const host = process.env.HOST ?? '127.0.0.1';
  createStaticServer(process.argv[2] ?? '.').listen(port, host, () => console.log(`Starloom running at http://${host === '127.0.0.1' ? 'localhost' : host}:${port}`));
}
