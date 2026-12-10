// Build the deployable folder (R-02): only what the game needs, copied as-is (plain ES modules, no bundler).
// Usage: node scripts/build.mjs [outDir]   (default: _site)
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeServiceWorker } from './service-worker.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const SITE_FILES = ['index.html', 'styles.css', 'manifest.webmanifest', 'sw.js'];

export function build(outDir = join(repo, '_site')) {
  const out = resolve(outDir);
  if (out === repo || !out.startsWith(repo)) throw new Error(`refusing to build into ${out}`);
  writeServiceWorker(repo);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const f of SITE_FILES) cpSync(join(repo, f), join(out, f));
  cpSync(join(repo, 'src'), join(out, 'src'), { recursive: true });
  cpSync(join(repo, 'icons'), join(out, 'icons'), { recursive: true });
  writeFileSync(join(out, '.nojekyll'), ''); // GitHub Pages: serve files as they are
  return out;
}

/** Problems that would break the site under a sub-path such as /<repo>/ (empty list = fine). */
export function verify(out) {
  const problems = [];
  const html = readFileSync(join(out, 'index.html'), 'utf8');
  for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const u = m[1];
    if (u.startsWith('#') || u.startsWith('data:')) continue;
    if (/^(?:[a-z]+:)?\/\//i.test(u) || u.startsWith('/')) problems.push(`index.html: non-relative reference ${u}`);
    else if (!existsSync(join(out, u))) problems.push(`index.html: missing ${u}`);
  }
  const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
  for (const f of walk(join(out, 'src')).filter((x) => x.endsWith('.js'))) {
    const js = readFileSync(f, 'utf8');
    for (const m of js.matchAll(/(?:from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g)) {
      const spec = m[1];
      if (!spec.startsWith('.')) problems.push(`${f}: bare or absolute import ${spec}`);
      else if (!existsSync(resolve(dirname(f), spec))) problems.push(`${f}: missing import ${spec}`);
    }
  }
  problems.push(...precacheProblems(out));
  return problems;
}

/** The worker's precache list must be relative and present in the built site, or install fails offline. */
export function precacheProblems(out) {
  let sw;
  try {
    sw = readFileSync(join(out, 'sw.js'), 'utf8');
  } catch {
    return ['sw.js: missing'];
  }
  const match = sw.match(/const ASSETS = (\[[\s\S]*?\]);/);
  if (!match) return ['sw.js: missing ASSETS list'];
  if (!sw.includes("addEventListener('fetch'")) return ['sw.js: no fetch handler'];
  let assets;
  try {
    assets = JSON.parse(match[1]);
  } catch {
    return ['sw.js: ASSETS list is not JSON'];
  }
  const problems = [];
  if (!Array.isArray(assets) || assets.length === 0) problems.push('sw.js: empty ASSETS list');
  for (const rel of assets ?? []) {
    if (typeof rel !== 'string' || rel.startsWith('/') || rel.includes('..')) problems.push(`sw.js: bad asset path ${rel}`);
    else if (!existsSync(join(out, rel))) problems.push(`sw.js: missing asset ${rel}`);
  }
  try {
    const manifest = JSON.parse(readFileSync(join(out, 'manifest.webmanifest'), 'utf8'));
    if (manifest.name !== 'Starloom') problems.push('manifest: name must be Starloom');
    if (manifest.display !== 'standalone') problems.push('manifest: display must be standalone');
    if (!manifest.icons?.some((i) => i.sizes === '192x192') || !manifest.icons?.some((i) => i.sizes === '512x512')) {
      problems.push('manifest: needs 192 and 512 icons');
    }
    if (typeof manifest.start_url === 'string' && manifest.start_url.startsWith('/')) problems.push('manifest: start_url must be relative');
  } catch (e) {
    problems.push(`manifest: ${e.message}`);
  }
  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = build(process.argv[2] ? resolve(process.argv[2]) : undefined);
  const problems = verify(out);
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log(`Built ${out}`);
}
