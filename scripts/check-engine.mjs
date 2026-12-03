#!/usr/bin/env node
// Guards the shared-engine wiring (docs/shared-engine/PLAN.md §2). Exit 1 on any problem.
//
//   node scripts/check-engine.mjs [app ...]      (default: the five course apps)
//
// 1. No Node-reachable module imports a virtual module. Entry points: each course's
//    astro.config.mjs, scripts/**/*.{mjs,js}, tests/**/*.mjs, and the root scripts/*.mjs. From there
//    every static import, `export … from` and literal dynamic import() is followed, through the
//    app's own files and into packages/* (`@icanspeak/<pkg>/<path>` via the package's exports).
//    Plain Node cannot resolve `virtual:icanspeak/course` (only Vite can), so such a module must
//    be a factory applied by a stub in the app instead.
// 2. Package code never reaches into an app: no relative import in packages/*/ that leaves
//    its own package.
// 3. Each course's src/course/config.js loads (defineCourse checks its shape), its id is the app
//    folder, and src/lib/paths.js (a stub over @icanspeak/core/paths.js since extract-core-config)
//    really serves the config's siteOrigin/basePath.
// 4. Each course's src/lib/routes.js (factory over src/course/routes.js) loads, and every named
//    section path (SECTION_PATHS: progress, account, quizHost …) has a page in src/pages.
// 5. Each course has all nine language plugins (src/course/<kind>.js, kinds in
//    @icanspeak/core/language.js), each loads in plain Node and default-exports definePlugin(kind, …).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const COURSES = ['english', 'spanish', 'french', 'italian', 'portuguese'];
const apps = process.argv.slice(2).filter((a) => !a.startsWith('-'));
for (const a of apps) if (!COURSES.includes(a)) { console.error(`check-engine: unknown app ${a}`); process.exit(2); }
if (!apps.length) apps.push(...COURSES);

const rel = (p) => relative(ROOT, p).split(sep).join('/');
const problems = [];

function walk(dir, test) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir)) {
    if (f === 'node_modules' || f === 'dist') continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...walk(p, test));
    else if (test(p)) out.push(p);
  }
  return out;
}

/* Comments out, strings kept: block comments, and // comments that start a line or follow
 * whitespace/punctuation (not the // of "https://"). Good enough for import scanning. */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}()])\/\/[^\n]*/g, '$1');
}

const IMPORT_RE = /(?:^|[\s;}])(?:import|export)\s+(?:[\w*{}\s,$]+?\s+from\s+)?["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)/g;

function specifiers(file) {
  const src = stripComments(readFileSync(file, 'utf8'));
  const out = [];
  for (const m of src.matchAll(IMPORT_RE)) out.push(m[1] ?? m[2]);
  return out;
}

/* Workspace packages: name → { dir, exports }. */
const packages = new Map();
for (const d of existsSync(join(ROOT, 'packages')) ? readdirSync(join(ROOT, 'packages')) : []) {
  const pj = join(ROOT, 'packages', d, 'package.json');
  if (!existsSync(pj)) continue;
  const json = JSON.parse(readFileSync(pj, 'utf8'));
  packages.set(json.name, { dir: join(ROOT, 'packages', d), exports: json.exports ?? {} });
}

function resolvePackage(spec) {
  for (const [name, pkg] of packages) {
    if (spec !== name && !spec.startsWith(name + '/')) continue;
    const sub = '.' + spec.slice(name.length);
    if (typeof pkg.exports[sub] === 'string') return join(pkg.dir, pkg.exports[sub]);
    for (const [key, target] of Object.entries(pkg.exports)) {
      if (!key.includes('*') || typeof target !== 'string') continue;
      const [pre, post] = key.split('*');
      if (sub.startsWith(pre) && sub.endsWith(post)) {
        const mid = sub.slice(pre.length, sub.length - post.length);
        return join(pkg.dir, target.replace('*', mid));
      }
    }
    problems.push(`${spec}: not exported by ${name}`);
    return null;
  }
  return undefined; // not a workspace package
}

function resolveFile(base) {
  for (const c of [base, base + '.js', base + '.mjs', base + '.ts', join(base, 'index.js')]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

const CODE = /\.(m?js|ts)$/;

/** Follows the import graph from `entries`; returns Map(file → parent file) for the chain. */
function reach(entries) {
  const parent = new Map(entries.map((e) => [e, null]));
  const queue = [...entries];
  while (queue.length) {
    const file = queue.shift();
    if (!CODE.test(file)) continue; // .json, .astro, .css: Node does not run them from scripts
    for (const spec of specifiers(file)) {
      let target = null;
      if (spec.startsWith('virtual:')) {
        const chain = [];
        for (let f = file; f; f = parent.get(f)) chain.unshift(rel(f));
        problems.push(`Node-reachable module imports ${spec}: ${chain.join(' → ')}`);
        continue;
      }
      if (spec.startsWith('.')) target = resolveFile(resolve(dirname(file), spec));
      else {
        const p = resolvePackage(spec);
        if (p) target = resolveFile(p);
      }
      if (target && !parent.has(target)) {
        parent.set(target, file);
        queue.push(target);
      }
    }
  }
  return parent;
}

/* 1. Node-reachable modules. */
let reached = 0;
const rootScripts = walk(join(ROOT, 'scripts'), (p) => /\.mjs$/.test(p));
for (const app of apps) {
  const dir = join(ROOT, 'apps', app);
  const entries = [
    join(dir, 'astro.config.mjs'),
    ...walk(join(dir, 'scripts'), (p) => /\.(m?js)$/.test(p)),
    ...walk(join(dir, 'tests'), (p) => /\.mjs$/.test(p)),
  ].filter((p) => existsSync(p));
  reached += reach(entries).size;
}
reached += reach(rootScripts).size;

/* 2. Package code stays inside its package. */
for (const pkg of packages.values()) {
  for (const file of walk(pkg.dir, (p) => /\.(m?js|ts|astro)$/.test(p))) {
    for (const spec of specifiers(file)) {
      if (!spec.startsWith('.')) continue;
      const target = resolve(dirname(file), spec);
      if (!target.startsWith(pkg.dir + sep)) problems.push(`${rel(file)}: imports ${spec}, outside its package`);
    }
  }
}

/* 3. Course config agrees with paths.js. */
for (const app of apps) {
  const cfgFile = join(ROOT, 'apps', app, 'src/course/config.js');
  const pathsFile = join(ROOT, 'apps', app, 'src/lib/paths.js');
  if (!existsSync(cfgFile)) { problems.push(`apps/${app}: src/course/config.js missing`); continue; }
  try {
    const { default: cfg } = await import(pathToFileURL(cfgFile).href);
    if (cfg?.id !== app) problems.push(`apps/${app}/src/course/config.js: id "${cfg?.id}" is not "${app}"`);
    if (existsSync(pathsFile)) {
      const paths = await import(pathToFileURL(pathsFile).href);
      if (paths.SITE_ORIGIN !== undefined && paths.SITE_ORIGIN !== cfg.siteOrigin)
        problems.push(`apps/${app}: config siteOrigin "${cfg.siteOrigin}" ≠ paths.js SITE_ORIGIN "${paths.SITE_ORIGIN}"`);
      if (paths.BASE_PATH !== undefined && paths.BASE_PATH !== cfg.basePath)
        problems.push(`apps/${app}: config basePath "${cfg.basePath}" ≠ paths.js BASE_PATH "${paths.BASE_PATH}"`);
    }
  } catch (e) {
    problems.push(`apps/${app}/src/course/config.js: ${e.message}`);
  }
}

/* 4. Routes: src/lib/routes.js (a stub over @icanspeak/core/routes.js since extract-routes-config)
 *    loads, its tables pass createRoutes' shape check, and every named section path has a page. */
for (const app of apps) {
  const routesFile = join(ROOT, 'apps', app, 'src/lib/routes.js');
  if (!existsSync(join(ROOT, 'apps', app, 'src/course/routes.js'))) { problems.push(`apps/${app}: src/course/routes.js missing`); continue; }
  try {
    const { SECTION_PATHS } = await import(pathToFileURL(routesFile).href);
    if (!SECTION_PATHS) { problems.push(`apps/${app}/src/lib/routes.js: no SECTION_PATHS export`); continue; }
    const pages = join(ROOT, 'apps', app, 'src/pages');
    for (const [key, path] of Object.entries(SECTION_PATHS)) {
      const base = join(pages, path);
      if (![base + '.astro', join(base, 'index.astro')].some((f) => existsSync(f)))
        problems.push(`apps/${app}: sections.${key} "${path}" has no page in src/pages`);
    }
  } catch (e) {
    problems.push(`apps/${app}/src/lib/routes.js: ${e.message}`);
  }
}

/* 5. Language plugins (extract-language-plugins): each course has every kind in src/course/<kind>.js,
 *    it loads in plain Node and default-exports definePlugin(<kind>, …) (which checks its shape). */
{
  const { KINDS } = await import(pathToFileURL(join(ROOT, 'packages/core/src/language.js')).href);
  for (const app of apps) {
    for (const kind of KINDS) {
      const file = join(ROOT, 'apps', app, 'src/course', `${kind}.js`);
      if (!existsSync(file)) { problems.push(`apps/${app}: src/course/${kind}.js missing`); continue; }
      try {
        const { default: plugin } = await import(pathToFileURL(file).href);
        if (plugin?.kind !== kind) problems.push(`apps/${app}/src/course/${kind}.js: default export is not definePlugin("${kind}", …)`);
      } catch (e) {
        problems.push(`apps/${app}/src/course/${kind}.js: ${e.message}`);
      }
    }
  }
}

if (problems.length) {
  console.error(`check-engine: ${problems.length} problem(s)`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`check-engine: ok (${apps.length} course(s), ${packages.size} package(s), ${reached} Node-reachable modules scanned)`);
