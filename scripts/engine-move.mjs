#!/usr/bin/env node
// Moves files that are the same in all five course apps into a workspace package and leaves a
// stub at each old path (docs/shared-engine/PLAN.md §2, rule 1). Mechanical: the package file is
// the Spanish copy with its relative imports rewritten, nothing else changes.
//
//   node scripts/engine-move.mjs <manifest.json> [--dry]
//
// manifest: [{ "key": "lib/srs.js", "pkg": "learn", "dest"?: "srs.js", "normalised"?: true }, …]
//   key   path under src/ as in scripts/dup-report.mjs (lib/…, components/…, styles/…)
//   pkg   target package folder: packages/<pkg>, name @icanspeak/<pkg>
//   dest  path under packages/<pkg>/src (default: lib/x → x, components/x and styles/x unchanged)
//   normalised  copies may differ in whitespace only (the Spanish copy is taken)
//
// Import rewriting in the moved file (each relative specifier, resolved in the Spanish app):
//   - target moves in this manifest     → relative path in the same package, else @icanspeak/<pkg>/<dest>
//   - target is already a pure stub     → the stub's own specifier (`export * from "@icanspeak/…"`)
//   - anything else in the app          → `virtual:icanspeak/app/<path under src>` (resolved per app
//     by @icanspeak/core/integration; Vite only, so such a module must not be Node-reachable:
//     scripts/check-engine.mjs fails if it is)
// Refused (exit 1, nothing written): copies that differ, third-party bare imports, relative
// import.meta.glob, relative CSS url()/@import, <slot> in a component (the stub would drop it).
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const APPS = ['english', 'spanish', 'french', 'italian', 'portuguese'];
const CANON = 'spanish';
const args = process.argv.slice(2);
const dry = args.includes('--dry');
const manifestFile = args.find((a) => !a.startsWith('--'));
if (!manifestFile) { console.error('usage: node scripts/engine-move.mjs <manifest.json> [--dry]'); process.exit(2); }
const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));

const toPosix = (p) => p.split(sep).join('/');
const appSrc = (app) => join(ROOT, 'apps', app, 'src');
const destOf = (e) => e.dest ?? (e.key.startsWith('lib/') ? e.key.slice(4) : e.key);
const specOf = (pkg, dest) => `@icanspeak/${pkg}/${dest}`;
const byKey = new Map(manifest.map((e) => [e.key, e]));
const problems = [];

function resolveFile(base) {
  for (const c of [base, base + '.js', base + '.ts', base + '.mjs', base + '.astro', join(base, 'index.js'), join(base, 'index.ts')]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

/** A stub that only re-exports one package module: returns that specifier. */
function pureStubSpec(file) {
  if (/\.css$/.test(file)) {
    const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').trim();
    const m = code.match(/^@import\s+["'](@icanspeak\/[^"']+)["'];?$/);
    return m ? m[1] : null;
  }
  if (!/\.(m?js|ts)$/.test(file)) return null;
  const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').trim();
  const lines = code.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let spec = null;
  for (const l of lines) {
    const m = l.match(/^export\s+(?:\*|\{\s*default\s*\})\s+from\s+["']([^"']+)["'];?$/);
    if (!m || (spec && spec !== m[1])) return null;
    spec = m[1];
  }
  return spec && spec.startsWith('@icanspeak/') ? spec : null;
}

const pkgFile = (e) => join(ROOT, 'packages', e.pkg, 'src', destOf(e));

function rewriteSpec(e, fromAppFile, spec) {
  const [path, query] = spec.split('?');
  const q = query !== undefined ? `?${query}` : '';
  if (!path.startsWith('.')) {
    if (/^(@icanspeak\/|node:|astro:|virtual:)/.test(path) || path === 'astro') return spec;
    const pj = join(ROOT, 'packages', e.pkg, 'package.json');
    const deps = existsSync(pj) ? JSON.parse(readFileSync(pj, 'utf8')).dependencies ?? {} : {};
    const name = path.startsWith('@') ? path.split('/').slice(0, 2).join('/') : path.split('/')[0];
    if (deps[name]) return spec;
    problems.push(`${e.key}: third-party import "${spec}" (declare it in packages/${e.pkg}/package.json first, same version as the apps)`);
    return spec;
  }
  const target = resolveFile(resolve(dirname(fromAppFile), path));
  if (!target) { problems.push(`${e.key}: cannot resolve "${spec}"`); return spec; }
  const targetKey = toPosix(relative(appSrc(CANON), target));
  const keepExt = /\.[a-z]+$/i.test(path.split('/').pop());
  const moving = byKey.get(targetKey);
  if (moving) {
    if (moving.pkg === e.pkg) {
      let r = toPosix(posix.relative(posix.dirname(destOf(e)), destOf(moving)));
      if (!keepExt) r = r.replace(/\.(m?js|ts)$/, '');
      return (r.startsWith('.') ? r : `./${r}`) + q;
    }
    return specOf(moving.pkg, destOf(moving)) + q;
  }
  const stub = pureStubSpec(target);
  if (stub) {
    const m = stub.match(/^@icanspeak\/([^/]+)\/(.+)$/);
    if (m && m[1] === e.pkg) {
      const r = toPosix(posix.relative(posix.dirname(destOf(e)), m[2]));
      return (r.startsWith('.') ? r : `./${r}`) + q;
    }
    return stub + q;
  }
  return `virtual:icanspeak/app/${targetKey}${q}`;
}

const SPEC_RE = /((?:^|[\s;}])(?:import|export)\s+(?:type\s+)?(?:[\w*{}\s,$]+?\s+from\s+)?)(["'])([^"']+)\2|(\bimport\s*\(\s*)(["'])([^"']+)\5/g;

function transform(e, text, fromAppFile) {
  const ext = e.key.split('.').pop();
  if (ext === 'css') {
    // A relative @import is fine when its target moves into the same package folder alongside.
    for (const m of text.matchAll(/@import\s+(?:url\()?\s*["']?([^"')\s;]+)/g)) {
      const t = posix.join(posix.dirname(e.key), m[1]);
      const mv = byKey.get(t);
      const ok = m[1].startsWith('.') && mv && mv.pkg === e.pkg
        && posix.relative(posix.dirname(destOf(e)), destOf(mv)) === posix.relative(posix.dirname(e.key), t);
      if (!ok) problems.push(`${e.key}: CSS @import "${m[1]}" (handle by hand)`);
    }
    if (/url\(\s*["']?\.\.?\//.test(text)) problems.push(`${e.key}: relative CSS url()`);
    return text;
  }
  if (/import\.meta\.glob\(\s*\[?\s*["']\./.test(text)) problems.push(`${e.key}: relative import.meta.glob`);
  if (ext === 'astro' && /<slot\b/.test(text)) problems.push(`${e.key}: has <slot> (the stub would drop it)`);
  if (/url\(\s*["']?\.\.?\//.test(text)) problems.push(`${e.key}: relative url()`);
  return text.replace(SPEC_RE, (m, pre1, q1, s1, pre2, q2, s2) => {
    if (s1 !== undefined) return `${pre1}${q1}${rewriteSpec(e, fromAppFile, s1)}${q1}`;
    return `${pre2}${q2}${rewriteSpec(e, fromAppFile, s2)}${q2}`;
  });
}

const norm = (t) => t.replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean).join('\n');

function stubFor(e) {
  const spec = specOf(e.pkg, destOf(e));
  const where = `packages/${e.pkg}/src/${destOf(e)} (@icanspeak/${e.pkg}, docs/shared-engine/PLAN.md)`;
  const ext = e.key.split('.').pop();
  if (ext === 'css') return `/* Moved to the shared engine: ${where}.\n * This stub keeps the old import path working. */\n@import "${spec}";\n`;
  if (ext === 'astro') {
    const name = e.key.split('/').pop().replace(/\.astro$/, '').replace(/[^A-Za-z0-9_$]/g, '');
    return `---\n// Moved to the shared engine: ${where}.\n// This stub keeps the old import path working.\nimport ${name} from "${spec}";\n---\n<${name} {...Astro.props} />\n`;
  }
  const src = readFileSync(pkgFile(e), 'utf8');
  const hasDefault = /\bexport\s+default\b|\bas\s+default\b/.test(src);
  const hasNamed = /\bexport\s+(?:const|let|var|function|async|class|\{|\*|type|interface|enum)/.test(src);
  let out = `// Moved to the shared engine: ${where}.\n// This stub keeps the old import path working.\n`;
  if (hasNamed || !hasDefault) out += `export * from "${spec}";\n`;
  if (hasDefault) out += `export { default } from "${spec}";\n`;
  return out;
}

const plan = [];
for (const e of manifest) {
  const srcRel = e.key;
  const copies = APPS.map((a) => join(appSrc(a), srcRel));
  const missing = copies.filter((c) => !existsSync(c));
  if (missing.length) { problems.push(`${e.key}: missing in ${missing.map((m) => toPosix(relative(ROOT, m))).join(', ')}`); continue; }
  const texts = copies.map((c) => readFileSync(c));
  const same = texts.every((t) => t.equals(texts[0]));
  if (!same) {
    const ok = e.normalised && texts.every((t) => norm(t.toString('utf8')) === norm(texts[0].toString('utf8')));
    if (!ok) { problems.push(`${e.key}: copies differ`); continue; }
  }
  if (existsSync(pkgFile(e))) { problems.push(`${e.key}: ${toPosix(relative(ROOT, pkgFile(e)))} exists already`); continue; }
  const canonFile = join(appSrc(CANON), srcRel);
  plan.push({ e, out: transform(e, readFileSync(canonFile, 'utf8'), canonFile) });
}

if (problems.length) {
  console.error(`engine-move: ${problems.length} problem(s), nothing written`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
for (const { e, out } of plan) {
  const changed = out.match(/(?:virtual:icanspeak\/app\/[^"']+|@icanspeak\/[^"']+)/g) ?? [];
  console.log(`${e.key} → packages/${e.pkg}/src/${destOf(e)}${changed.length ? `  [${[...new Set(changed)].join(', ')}]` : ''}`);
  if (dry) continue;
  mkdirSync(dirname(pkgFile(e)), { recursive: true });
  writeFileSync(pkgFile(e), out);
}
if (!dry) {
  for (const { e } of plan) {
    const stub = stubFor(e);
    for (const a of APPS) writeFileSync(join(appSrc(a), e.key), stub);
  }
}
console.log(`engine-move: ${plan.length} file(s)${dry ? ' (dry run)' : ' moved, stubs written in ' + APPS.length + ' apps'}`);
