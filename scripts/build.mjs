// Build the deployable folder (R-02): only what the game needs, copied as-is (plain ES modules, no bundler).
// Usage: node scripts/build.mjs [outDir]   (default: _site)
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function build(outDir = join(repo, '_site')) {
  const out = resolve(outDir);
  if (out === repo || !out.startsWith(repo)) throw new Error(`refusing to build into ${out}`);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const f of ['index.html', 'styles.css']) cpSync(join(repo, f), join(out, f));
  cpSync(join(repo, 'src'), join(out, 'src'), { recursive: true });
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
