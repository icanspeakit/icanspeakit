#!/usr/bin/env node
// Compares a course's built dist/ before and after a change, with hashed asset names normalised
// (docs/shared-engine/PLAN.md §4). Used by every shared-engine extract item: build, snapshot,
// change, build again, compare. Expected result: no difference in HTML; JS/CSS only where the
// item says so.
//
//   node scripts/dist-diff.mjs snapshot [app ...] [--name before] [--dir <snapshots>]
//   node scripts/dist-diff.mjs compare  [app ...] [--name before] [--dir <snapshots>] [--cid] [--report <file.md>]
//                                       [--all] [--ignore <regex>] [--no-default-ignore]
//
// Typical item: build the courses, `snapshot --name <item>-before`, change, build again,
// `compare --name <item>-before --report <file>`. Known nondeterministic build output (two builds
// of the same commit differ there) is skipped by default, see NONDETERMINISTIC below.
//
// app: english spanish french italian portuguese (default: all five; apps without dist/ are skipped
// with a note). Snapshots live outside the repo (default: <os tmpdir>/icanspeak-dist-snapshots/<name>/<app>):
// text files (html, js, mjs, css, json, xml, txt, svg, webmanifest) are copied with their names and
// contents normalised; every other file (audio, images, fonts, pdf) is recorded by hash only.
//
// Normalisation: `_astro/Layout.AbC1_x-9.css` → `_astro/Layout.css`, in file names and in every
// reference inside text files. Several chunks can share one normalised name (`index.js`); they are
// compared as a set of contents. --cid also blanks Astro's scoped-style ids (`data-astro-cid-xxxxxxxx`,
// `astro-xxxxxxxx`): a component moved to another path gets a new id while rendering the same; use it
// only when an item moves a component with a scoped <style>, and say so in the report.
//
// Exit code: 0 when nothing differs, 1 on any difference, 2 on a usage error or a missing snapshot.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const COURSES = ['english', 'spanish', 'french', 'italian', 'portuguese'];
const TEXT = /\.(html?|m?js|css|json|xml|txt|svg|webmanifest|map)$/i;
// A Vite/Astro content hash: 8 url-safe base64 chars, between the name and the extension.
const HASHED = /([\w.-]+?)\.[A-Za-z0-9_-]{8}(\.(?:m?js|css|woff2?|ttf|png|jpe?g|gif|svg|webp|avif|wasm))\b/g;
const CID = /\b(data-astro-cid-|astro-)[a-z0-9]{8}\b/g;
// Build outputs that differ between two builds of the same commit, so they are not compared
// (counted as "ignored" in the result). Found 2026-11-27 by building Spanish twice:
//   quiz-chapters/*.json  src/lib/liveQuiz/chapters.js shuffles the answer options with
//                         Math.random() at build time (the right answer stays at index 0).
// --no-default-ignore compares them anyway; --ignore <regex> adds more.
const NONDETERMINISTIC = [/(^|\/)quiz-chapters\//];
// Random parts inside otherwise stable files, blanked before comparing (unless --no-default-ignore):
//   lg-<id>-xxxxx-t       src/components/LidGrafik.astro: Math.random() id for each SVG <title>
const NONDETERMINISTIC_TEXT = [[/\b(lg-[a-z0-9-]+?-)[a-z0-9]{1,5}(-t)\b/g, '$1_____$2']];

function usage(msg) {
  if (msg) console.error(`dist-diff: ${msg}`);
  console.error('usage: node scripts/dist-diff.mjs snapshot|compare [app ...] [--name before] [--dir <dir>] [--cid] [--report <file.md>] [--all] [--ignore <regex>] [--no-default-ignore]');
  process.exit(2);
}

const argv = process.argv.slice(2);
const cmd = argv.shift();
if (cmd !== 'snapshot' && cmd !== 'compare') usage(cmd ? `unknown command ${cmd}` : 'no command');
const opts = { name: 'before', dir: join(tmpdir(), 'icanspeak-dist-snapshots'), cid: false, report: null, ignore: [...NONDETERMINISTIC], textIgnore: true, all: false };
const apps = [];
while (argv.length) {
  const a = argv.shift();
  if (a === '--name') opts.name = argv.shift() ?? usage('--name needs a value');
  else if (a === '--ignore') opts.ignore.push(new RegExp(argv.shift() ?? usage('--ignore needs a regex')));
  else if (a === '--no-default-ignore') { opts.ignore = opts.ignore.filter((r) => !NONDETERMINISTIC.includes(r)); opts.textIgnore = false; }
  else if (a === '--all') opts.all = true;
  else if (a === '--dir') opts.dir = argv.shift() ?? usage('--dir needs a value');
  else if (a === '--report') opts.report = argv.shift() ?? usage('--report needs a value');
  else if (a === '--cid') opts.cid = true;
  else if (a.startsWith('--')) usage(`unknown option ${a}`);
  else if (!COURSES.includes(a)) usage(`unknown app ${a} (one of ${COURSES.join(', ')})`);
  else apps.push(a);
}
if (!apps.length) apps.push(...COURSES);

const normName = (p) => p.replace(HASHED, '$1$2');
function normText(s) {
  let out = s.replace(HASHED, '$1$2');
  if (opts.cid) out = out.replace(CID, '$1________');
  if (opts.textIgnore) for (const [re, to] of NONDETERMINISTIC_TEXT) out = out.replace(re, to);
  return out;
}
const sha = (buf) => createHash('sha256').update(buf).digest('hex').slice(0, 16);

function walk(dir) {
  const out = [];
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) stack.push(p);
      else out.push(p);
    }
  }
  return out;
}

/** dist/ → Map(normalised path → sorted list of { hash, text? }). */
function scan(distDir) {
  const files = new Map();
  for (const abs of walk(distDir)) {
    const rel = relative(distDir, abs).split('\\').join('/');
    const key = normName(rel);
    const buf = readFileSync(abs);
    let entry;
    if (TEXT.test(rel)) {
      const text = normText(buf.toString('utf8'));
      entry = { hash: sha(text), text };
    } else {
      entry = { hash: sha(buf) };
    }
    if (!files.has(key)) files.set(key, []);
    files.get(key).push(entry);
  }
  for (const list of files.values()) list.sort((a, b) => a.hash.localeCompare(b.hash));
  return files;
}

function snapshot(app) {
  const dist = join(ROOT, 'apps', app, 'dist');
  if (!existsSync(dist)) { console.log(`${app}: no dist/ (build it first), skipped`); return; }
  const out = join(opts.dir, opts.name, app);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'text'), { recursive: true });
  const files = scan(dist);
  const manifest = {};
  let n = 0;
  for (const [key, list] of files) {
    manifest[key] = list.map((e) => e.hash);
    list.forEach((e, i) => {
      if (e.text === undefined) return;
      const target = join(out, 'text', key + (list.length > 1 ? `.__${i}` : ''));
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, e.text);
      n++;
    });
  }
  writeFileSync(join(out, 'manifest.json'), JSON.stringify({ app, cid: opts.cid, created: new Date().toISOString(), files: manifest }));
  console.log(`${app}: snapshot "${opts.name}" of ${files.size} paths (${n} text files) in ${out}`);
}

/** First differing line of two texts, shortened, for the report. */
function firstDiff(a, b) {
  const la = a.split('\n');
  const lb = b.split('\n');
  for (let i = 0; i < Math.max(la.length, lb.length); i++) {
    if (la[i] === lb[i]) continue;
    const x = la[i] ?? '';
    const y = lb[i] ?? '';
    let s = 0;
    while (s < x.length && x[s] === y[s]) s++;
    const cut = (t) => JSON.stringify(t.slice(Math.max(0, s - 60), s + 100));
    return `line ${i + 1}, col ${s + 1}: before ${cut(x)} / after ${cut(y)}`;
  }
  return 'same lines (line endings?)';
}

function compare(app) {
  const snap = join(opts.dir, opts.name, app);
  const dist = join(ROOT, 'apps', app, 'dist');
  if (!existsSync(join(snap, 'manifest.json'))) { console.error(`${app}: no snapshot "${opts.name}" in ${opts.dir}`); return null; }
  if (!existsSync(dist)) { console.error(`${app}: no dist/`); return null; }
  const before = JSON.parse(readFileSync(join(snap, 'manifest.json'), 'utf8'));
  if (before.cid !== opts.cid) console.log(`${app}: note: snapshot was taken ${before.cid ? 'with' : 'without'} --cid; comparing hashes may report every page with a scoped style`);
  const now = scan(dist);
  const res = { app, added: [], removed: [], changed: [], ignored: 0 };
  const skip = (key) => opts.ignore.some((r) => r.test(key));
  for (const key of Object.keys(before.files)) if (!now.has(key) && !skip(key)) res.removed.push(key);
  /* The stored text is normalised again with today's rules (idempotent), so a rule added after
   * the snapshot was taken still applies to both sides. */
  const oldHashes = (key, stored) => {
    if (!TEXT.test(key)) return stored;
    return stored.map((h, i) => {
      const p = join(snap, 'text', key + (stored.length > 1 ? `.__${i}` : ''));
      return existsSync(p) ? sha(normText(readFileSync(p, 'utf8'))) : h;
    }).sort();
  };
  for (const [key, list] of now) {
    if (skip(key)) { res.ignored++; continue; }
    const old = before.files[key] && oldHashes(key, before.files[key]);
    if (!old) { res.added.push(key); continue; }
    const hashes = list.map((e) => e.hash);
    if (hashes.join() === old.join()) continue;
    let detail = '';
    if (list.length === 1 && old.length === 1 && list[0].text !== undefined) {
      const p = join(snap, 'text', key);
      if (existsSync(p)) detail = firstDiff(normText(readFileSync(p, 'utf8')), list[0].text);
    } else if (list.length > 1 || old.length > 1) {
      detail = `${old.length} → ${list.length} files with this name, ${hashes.filter((h) => !old.includes(h)).length} new contents`;
    }
    res.changed.push({ key, detail });
  }
  // HTML first, then JS/CSS, then the rest: the order a reviewer cares about.
  const rank = (k) => ({ html: 0, 'js/css': 1, other: 2 })[kind(typeof k === 'string' ? k : k.key)];
  for (const list of [res.added, res.removed, res.changed]) list.sort((a, b) => rank(a) - rank(b));
  return res;
}

const kind = (k) => (/\.html?$/i.test(k) ? 'html' : /\.(m?js|css)$/i.test(k) ? 'js/css' : 'other');

if (cmd === 'snapshot') {
  for (const app of apps) snapshot(app);
  process.exit(0);
}

let any = false;
let missing = false;
const md = [`# dist-diff: ${apps.join(', ')} against snapshot "${opts.name}"${opts.cid ? ' (--cid)' : ''}`, ''];
for (const app of apps) {
  const r = compare(app);
  if (!r) { missing = true; continue; }
  const count = r.added.length + r.removed.length + r.changed.length;
  const byKind = { html: 0, 'js/css': 0, other: 0 };
  for (const k of [...r.added, ...r.removed, ...r.changed.map((c) => c.key)]) byKind[kind(k)]++;
  const ign = r.ignored ? ` (${r.ignored} nondeterministic/ignored path(s) not compared)` : '';
  const line = count
    ? `${app}: ${count} difference(s): html ${byKind.html}, js/css ${byKind['js/css']}, other ${byKind.other} (added ${r.added.length}, removed ${r.removed.length}, changed ${r.changed.length})${ign}`
    : `${app}: no difference${ign}`;
  console.log(line);
  md.push(`## ${app}`, '', line, '');
  const show = (label, list) => {
    const limit = opts.all ? Infinity : 40;
    for (const x of list.slice(0, limit)) {
      const text = typeof x === 'string' ? `  ${label} ${x}` : `  ${label} ${x.key}${x.detail ? `  (${x.detail})` : ''}`;
      console.log(text);
      md.push(`- ${text.trim()}`);
    }
    if (list.length > limit) { console.log(`  … ${list.length - limit} more ${label} (--all lists them)`); md.push(`- … ${list.length - limit} more ${label}`); }
  };
  show('+', r.added);
  show('-', r.removed);
  show('~', r.changed);
  md.push('');
  if (count) any = true;
}
if (opts.report) writeFileSync(opts.report, md.join('\n'));
process.exit(missing ? 2 : any ? 1 : 0);
