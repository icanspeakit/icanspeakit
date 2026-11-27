#!/usr/bin/env node
// Duplication report for the five course apps (apps/english, spanish, french, italian, portuguese).
// They are copies of one German-origin site; this groups their code files by relative path and
// says, per path, how alike the copies are. Read-only: it never writes into apps/.
//
//   node scripts/dup-report.mjs                      summary on stdout
//   node scripts/dup-report.mjs --md <file>          also a Markdown report (per area, per family, per file)
//   node scripts/dup-report.mjs --json <file>        also the raw per-file data
//   node scripts/dup-report.mjs --area lib           only one area (lib, components, layouts,
//                                                    integrations, styles, middleware, scripts)
//   node scripts/dup-report.mjs --explain lib/srs.js the lines that differ between the copies of
//                                                    one path (normalised, without comments, code shape)
//
// Divergence kinds (diverged files): `comments` (equal without comments), `data` (same code
// shape: only string literals / HTML text differ, e.g. localised slugs), `code` (logic differs;
// `codeSim` = lowest pairwise code-shape similarity, `shapeVersions` = which apps share a shape).
// Import graph: per file its relative imports (`deps`), whether it reads app data (`data`), its
// fan-in in the Spanish app (pages included), and for identical files whether something they
// import (transitively) is diverged (`blockedBy`): those can only move together.
//
// Areas scanned per app: src/lib, src/components, src/layouts, src/integrations, src/styles,
// src/middleware.js and the app's own scripts/ folder (build and check scripts).
//
// Classes, per relative path:
//   identical        all five copies byte-identical
//   normalised       all five equal after normalising whitespace and the course's own strings
//                    (base path, app folder, course name in English and in its own language,
//                    target-language locale tags, and for the four non-English courses the
//                    quoted two-letter course code). These are "identical but for config".
//   diverged         in all five, but different even after normalising. `sim` is the lowest
//                    pairwise line similarity (Dice over normalised line multisets, 0-100) and
//                    `majority` how many copies share the most common normalised version.
//   partial          in 2-4 apps (a feature one course dropped or another added)
//   course-specific  in 1 app only
//
// The report is a measure, not a merge tool: "normalised" files still need the course strings
// turned into config when they move into packages/.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname, extname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const COURSES = {
  english: { code: "en", base: "/english", names: ["English", "english", "ENGLISH"], native: [], locales: ["en-GB", "en-US", "en_GB", "en_US"] },
  spanish: { code: "es", base: "/espanol", names: ["Spanish", "spanish", "SPANISH"], native: ["Español", "español", "Espanol", "espanol"], locales: ["es-ES", "es_ES", "es-MX"] },
  french: { code: "fr", base: "/francais", names: ["French", "french", "FRENCH"], native: ["Français", "français", "Francais", "francais"], locales: ["fr-FR", "fr_FR"] },
  italian: { code: "it", base: "/italiano", names: ["Italian", "italian", "ITALIAN"], native: ["Italiano", "italiano"], locales: ["it-IT", "it_IT"] },
  portuguese: { code: "pt", base: "/portugues", names: ["Portuguese", "portuguese", "PORTUGUESE"], native: ["Português", "português", "Portugues", "portugues"], locales: ["pt-PT", "pt-BR", "pt_PT", "pt_BR"] },
};
const APPS = Object.keys(COURSES);
const AREAS = {
  lib: "src/lib",
  components: "src/components",
  layouts: "src/layouts",
  integrations: "src/integrations",
  styles: "src/styles",
  middleware: "src/middleware.js",
  scripts: "scripts",
};
const TEXT_EXT = new Set([".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".astro", ".css", ".json", ".md", ".html", ".svg", ".txt", ".py", ".yml", ".yaml"]);

// ---- args
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const onlyArea = opt("--area");
const mdOut = opt("--md");
const jsonOut = opt("--json");
if (onlyArea && !AREAS[onlyArea]) {
  console.error(`unknown area: ${onlyArea} (one of ${Object.keys(AREAS).join(", ")})`);
  process.exit(2);
}

// ---- collect
function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  const st = statSync(dir);
  if (st.isFile()) return [dir];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/** path key ("lib/liveQuiz/host.js") -> { app: absolute file } */
const groups = new Map();
for (const app of APPS) {
  const appDir = join(ROOT, "apps", app);
  for (const [area, rel] of Object.entries(AREAS)) {
    if (onlyArea && area !== onlyArea) continue;
    const base = join(appDir, rel);
    for (const f of walk(base)) {
      const sub = relative(base, f).split("\\").join("/");
      const key = sub ? `${area}/${sub}` : area;
      if (!groups.has(key)) groups.set(key, {});
      groups.get(key)[app] = f;
    }
  }
}

// ---- normalise
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NORM = Object.fromEntries(APPS.map((app) => {
  const c = COURSES[app];
  const pairs = [
    [c.base, "@BASE"],
    ...c.locales.map((l) => [l, "@LOCALE"]),
    ...c.native.map((n) => [n, "@NATIVE"]),
    ...c.names.map((n) => [n, "@COURSE"]),
  ];
  // Longest first, so "/espanol" wins over "espanol".
  pairs.sort((a, b) => b[0].length - a[0].length);
  const re = new RegExp(pairs.map(([s]) => (/^\w/.test(s) ? `\\b${esc(s)}\\b` : `${esc(s)}(?![\\w])`)).join("|"), "g");
  const map = new Map(pairs);
  const code = app === "english" ? null : new RegExp(`(['"\`])${c.code}\\1`, "g");
  return [app, (t) => {
    let out = t.replace(re, (m) => map.get(m));
    if (code) out = out.replace(code, "$1@CODE$1");
    return out;
  }];
}));
const isText = (f) => TEXT_EXT.has(extname(f).toLowerCase());
const normaliseWs = (t) => t.replace(/\r\n?/g, "\n").split("\n").map((l) => l.trim().replace(/\s+/g, " ")).filter(Boolean);

/* Code views of a text file, for the diverged ones: `bare` drops comments (//, /* *\/, <!-- -->),
 * `shape` also blanks every string literal and every text run between HTML tags. Two copies with
 * the same shape run the same logic on different data (slugs, UI text, word lists). A small
 * tokenizer, not a parser: ' and " strings end at a line break, regex literals are not
 * recognised. Good enough to compare copies of the same file with each other. */
/** Index of the closing quote of a ' or " string starting at i (or the line end). */
function skipQuote(src, i) {
  const q = src[i];
  let j = i + 1;
  while (j < src.length && src[j] !== q && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
  return j;
}
/** Index of the closing backtick of a template literal starting at i, nested ${`…`} included.
 *  The whole template (expressions too) counts as one literal. */
function skipTemplate(src, i) {
  let j = i + 1;
  while (j < src.length) {
    const c = src[j];
    if (c === "\\") j += 2;
    else if (c === "`") return j;
    else if (c === "$" && src[j + 1] === "{") {
      let depth = 1;
      j += 2;
      while (j < src.length && depth > 0) {
        const d = src[j];
        if (d === "`") j = skipTemplate(src, j) + 1;
        else if (d === "'" || d === '"') j = skipQuote(src, j) + 1;
        else {
          if (d === "{") depth++;
          else if (d === "}") depth--;
          j++;
        }
      }
    } else j++;
  }
  return j;
}

function codeViews(t, ext) {
  const css = ext === ".css";
  const markup = ext === ".astro" || ext === ".html" || ext === ".svg";
  let src = t.replace(/\r\n?/g, "\n");
  if (markup) src = src.replace(/<!--[\s\S]*?-->/g, "");
  let bare = "";
  let shape = "";
  for (let i = 0; i < src.length; ) {
    const c = src[i];
    const n = src[i + 1];
    if (c === "/" && n === "*") {
      const e = src.indexOf("*/", i + 2);
      i = e < 0 ? src.length : e + 2;
    } else if (!css && c === "/" && n === "/" && src[i - 1] !== ":") {
      const e = src.indexOf("\n", i);
      i = e < 0 ? src.length : e;
    } else if (c === "'" || c === '"' || c === "`") {
      const j = c === "`" ? skipTemplate(src, i) : skipQuote(src, i);
      const lit = src.slice(i, j + 1);
      bare += lit;
      shape += c + c;
      i = j + 1;
    } else {
      bare += c;
      shape += c;
      i++;
    }
  }
  if (markup) shape = shape.replace(/>[^<>{}]+</g, "><");
  return { bare: normaliseWs(bare), shape: normaliseWs(shape) };
}

function lineSim(a, b) {
  if (!a.length && !b.length) return 100;
  const m = new Map();
  for (const l of a) m.set(l, (m.get(l) ?? 0) + 1);
  let common = 0;
  for (const l of b) {
    const n = m.get(l);
    if (n) { common++; m.set(l, n - 1); }
  }
  return Math.round((200 * common) / (a.length + b.length));
}

// ---- --explain <key>: the lines that differ between the copies, per view, then exit.
const explain = opt("--explain");
if (explain) {
  const copies = groups.get(explain);
  if (!copies) {
    console.error(`no such path: ${explain} (e.g. lib/srs.js, components/Header.astro)`);
    process.exit(2);
  }
  const present = APPS.filter((a) => copies[a]);
  const ext = extname(copies[present[0]]).toLowerCase();
  const views = Object.fromEntries(present.map((a) => {
    const t = NORM[a](readFileSync(copies[a], "utf8"));
    return [a, { norm: normaliseWs(t), ...codeViews(t, ext) }];
  }));
  const ref = present[0];
  for (const view of ["norm", "bare", "shape"]) {
    console.log(`== ${view} (against ${ref})`);
    for (const a of present.slice(1)) {
      const A = new Set(views[ref][view]);
      const B = new Set(views[a][view]);
      const onlyRef = views[ref][view].filter((l) => !B.has(l));
      const onlyA = views[a][view].filter((l) => !A.has(l));
      console.log(`-- ${a}: ${onlyRef.length} lines only in ${ref}, ${onlyA.length} only in ${a}`);
      for (const l of onlyRef.slice(0, 6)) console.log(`  - ${l.slice(0, 160)}`);
      for (const l of onlyA.slice(0, 6)) console.log(`  + ${l.slice(0, 160)}`);
    }
  }
  process.exit(0);
}

// ---- classify
const rows = [];
for (const [key, copies] of groups) {
  const present = APPS.filter((a) => copies[a]);
  const area = key.split("/")[0];
  // Family: lib/liveQuiz/x.js -> lib/liveQuiz; lib/srs.js -> lib/srs; components/Foo.astro -> components/Foo
  const parts = key.split("/");
  const family = parts.length > 2 ? `${parts[0]}/${parts[1]}` : `${parts[0]}/${(parts[1] ?? parts[0]).replace(/\.[^.]+$/, "")}`;
  const raw = Object.fromEntries(present.map((a) => [a, readFileSync(copies[a])]));
  const lines = Object.fromEntries(present.map((a) => [a, isText(copies[a]) ? raw[a].toString("utf8").split("\n").length : 0]));
  const maxLines = Math.max(...present.map((a) => lines[a]));
  const row = { key, area, family, present, lines: maxLines };
  if (present.length === 1) {
    row.cls = "course-specific";
  } else {
    const first = raw[present[0]];
    const byteSame = present.every((a) => raw[a].equals(first));
    let norm = null;
    if (!byteSame && isText(copies[present[0]])) {
      norm = Object.fromEntries(present.map((a) => [a, normaliseWs(NORM[a](raw[a].toString("utf8")))]));
    }
    const normSame = byteSame || (norm && present.every((a) => norm[a].join("\n") === norm[present[0]].join("\n")));
    // Pairwise similarity and majority version.
    let minSim = 100;
    let sumSim = 0;
    let pairs = 0;
    const versions = new Map();
    if (!normSame && norm) {
      for (let i = 0; i < present.length; i++) {
        for (let j = i + 1; j < present.length; j++) {
          const s = lineSim(norm[present[i]], norm[present[j]]);
          minSim = Math.min(minSim, s);
          sumSim += s;
          pairs++;
        }
      }
    } else if (!normSame) {
      minSim = 0; // binary and different
    }
    for (const a of present) {
      const v = norm ? norm[a].join("\n") : raw[a].toString("base64");
      if (!versions.has(v)) versions.set(v, []);
      versions.get(v).push(a);
    }
    const sorted = [...versions.values()].sort((x, y) => y.length - x.length);
    row.sim = normSame ? 100 : minSim;
    row.meanSim = normSame ? 100 : pairs ? Math.round(sumSim / pairs) : 0;
    row.majority = sorted[0].length;
    row.versions = sorted.map((v) => v.join("+"));
    if (present.length < APPS.length) row.cls = "partial";
    else if (byteSame) row.cls = "identical";
    else if (normSame) row.cls = "normalised";
    else row.cls = "diverged";
    if (!normSame && norm) {
      // What kind of divergence: comments only, data only (strings/text), or code.
      const ext = extname(copies[present[0]]).toLowerCase();
      const views = present.map((a) => codeViews(NORM[a](raw[a].toString("utf8")), ext));
      const eq = (k) => views.every((v) => v[k].join("\n") === views[0][k].join("\n"));
      row.kind = eq("bare") ? "comments" : eq("shape") ? "data" : "code";
      if (row.kind === "code") {
        const sv = new Map();
        views.forEach((v, i) => {
          const k = v.shape.join("\n");
          if (!sv.has(k)) sv.set(k, []);
          sv.get(k).push(present[i]);
        });
        row.shapeVersions = [...sv.values()].sort((x, y) => y.length - x.length).map((v) => v.join("+"));
        let m = 100;
        for (let i = 0; i < views.length; i++) for (let j = i + 1; j < views.length; j++) m = Math.min(m, lineSim(views[i].shape, views[j].shape));
        row.codeSim = m;
      }
    }
    if (present.length < APPS.length) row.partialSame = normSame ? (byteSame ? "identical" : "normalised") : "diverged";
  }
  rows.push(row);
}
rows.sort((a, b) => a.key.localeCompare(b.key));

// ---- import graph (union over the copies). A shared file can only move into packages/ together
// with everything it imports, so an identical file that imports a diverged one is blocked until
// that one is merged. `data` = reads the app's own data (../data, ../content, ../paid, public/
// via process.cwd()); that is fine (the build runs in the app), but the import must become
// root-relative ("/src/data/…") or go through config. `fanIn` counts importers in every course
// file, pages included, in the reference app (spanish).
const AREA_SRC = { lib: "src/lib", components: "src/components", layouts: "src/layouts", integrations: "src/integrations", styles: "src/styles", middleware: "src", scripts: "scripts" };
const keyOfSrc = new Map(); // "src/lib/x.js" -> "lib/x.js"
for (const r of rows) {
  const [area, ...rest] = r.key.split("/");
  keyOfSrc.set(area === "middleware" ? "src/middleware.js" : `${AREA_SRC[area]}/${rest.join("/")}`, r.key);
}
const rowOf = new Map(rows.map((r) => [r.key, r]));
const SPEC_RE = /(?:import|export)\s[^'"`;]*?from\s*(['"])([^'"]+)\1|import\s*\(?\s*(['"])([^'"]+)\3|import\.meta\.glob\(\s*\[?\s*(['"])([^'"]+)\5/g;
function specsOf(text) {
  const out = [];
  for (const m of text.matchAll(SPEC_RE)) out.push(m[2] ?? m[4] ?? m[6]);
  return out;
}
function resolveSpec(fromSrc, spec) {
  if (!spec.startsWith(".")) return null;
  const parts = fromSrc.split("/").slice(0, -1);
  for (const seg of spec.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg !== ".") parts.push(seg);
  }
  const p = parts.join("/");
  for (const cand of [p, `${p}.js`, `${p}.ts`, `${p}.mjs`, `${p}/index.js`, `${p}/index.ts`]) if (keyOfSrc.has(cand)) return { key: keyOfSrc.get(cand) };
  if (/^src\/(data|content|paid)\//.test(p) || /\*/.test(p)) return { data: true };
  return { other: p };
}
for (const r of rows) {
  const [area, ...rest] = r.key.split("/");
  const src = area === "middleware" ? "src/middleware.js" : `${AREA_SRC[area]}/${rest.join("/")}`;
  const deps = new Set();
  let data = false;
  for (const app of r.present) {
    const f = groups.get(r.key)[app];
    if (!/\.(m?js|ts|tsx|jsx|astro)$/.test(f)) continue;
    const text = readFileSync(f, "utf8");
    if (/process\.cwd\(\)/.test(text)) data = true;
    for (const s of specsOf(text)) {
      const res = resolveSpec(src, s);
      if (!res) continue;
      if (res.key) deps.add(res.key);
      else if (res.data) data = true;
    }
  }
  r.deps = [...deps].sort();
  r.data = data;
}
// Fan-in over the reference app, pages included.
const FAN_APP = "spanish";
const fanIn = new Map();
for (const f of walk(join(ROOT, "apps", FAN_APP, "src"))) {
  if (!/\.(m?js|ts|tsx|jsx|astro)$/.test(f)) continue;
  const src = relative(join(ROOT, "apps", FAN_APP), f).split("\\").join("/");
  for (const s of specsOf(readFileSync(f, "utf8"))) {
    const res = resolveSpec(src, s);
    if (res?.key) fanIn.set(res.key, (fanIn.get(res.key) ?? 0) + 1);
  }
}
for (const r of rows) r.fanIn = fanIn.get(r.key) ?? 0;
// Movable now: identical/normalised, and every transitive import too.
const SAME = new Set(["identical", "normalised"]);
const blockMemo = new Map();
function blockers(key, seen = new Set()) {
  if (blockMemo.has(key)) return blockMemo.get(key);
  if (seen.has(key)) return new Set();
  seen.add(key);
  const out = new Set();
  for (const d of rowOf.get(key)?.deps ?? []) {
    const dr = rowOf.get(d);
    if (!dr) continue;
    if (!SAME.has(dr.cls)) out.add(d);
    for (const b of blockers(d, seen)) out.add(b);
  }
  blockMemo.set(key, out);
  return out;
}
for (const r of rows) if (SAME.has(r.cls)) r.blockedBy = [...blockers(r.key)].sort();
const movable = rows.filter((r) => SAME.has(r.cls) && !r.blockedBy.length);
const blockedSame = rows.filter((r) => SAME.has(r.cls) && r.blockedBy.length);
const blockerCount = new Map();
for (const r of blockedSame) for (const b of r.blockedBy) blockerCount.set(b, (blockerCount.get(b) ?? 0) + 1);
const topBlockers = [...blockerCount].sort((a, b) => b[1] - a[1]).slice(0, 25);

// ---- summarise
const CLASSES = ["identical", "normalised", "diverged", "partial", "course-specific"];
function tally(list) {
  const t = Object.fromEntries(CLASSES.map((c) => [c, { files: 0, lines: 0 }]));
  for (const r of list) {
    t[r.cls].files++;
    t[r.cls].lines += r.lines;
  }
  return t;
}
const total = tally(rows);
const byArea = Object.keys(AREAS).filter((a) => !onlyArea || a === onlyArea).map((a) => [a, tally(rows.filter((r) => r.area === a))]);
const simBands = { "90-99": 0, "70-89": 0, "40-69": 0, "0-39": 0 };
for (const r of rows.filter((r) => r.cls === "diverged")) {
  if (r.sim >= 90) simBands["90-99"]++;
  else if (r.sim >= 70) simBands["70-89"]++;
  else if (r.sim >= 40) simBands["40-69"]++;
  else simBands["0-39"]++;
}
// Which app is the odd one out in a code-diverged file whose code shape has a 4-of-5 majority.
const outlier = Object.fromEntries(APPS.map((a) => [a, 0]));
const shapeGroups = {};
for (const r of rows.filter((r) => r.cls === "diverged" && r.shapeVersions)) {
  const pattern = r.shapeVersions.length === 1 ? "all same" : r.shapeVersions.map((v) => v.split("+").length).join("-");
  shapeGroups[pattern] = (shapeGroups[pattern] ?? 0) + 1;
  if (r.shapeVersions.length === 2 && r.shapeVersions[0].split("+").length === 4) outlier[r.shapeVersions[1]]++;
}
// Diverged files by kind: comments only / data only (same code shape) / code.
const kinds = { comments: { files: 0, lines: 0 }, data: { files: 0, lines: 0 }, code: { files: 0, lines: 0 } };
for (const r of rows.filter((r) => r.cls === "diverged" && r.kind)) {
  kinds[r.kind].files++;
  kinds[r.kind].lines += r.lines;
}
const codeBands = { "97-99": 0, "90-96": 0, "70-89": 0, "40-69": 0, "0-39": 0 };
for (const r of rows.filter((r) => r.kind === "code" && r.cls === "diverged")) {
  const s = r.codeSim;
  codeBands[s >= 97 ? "97-99" : s >= 90 ? "90-96" : s >= 70 ? "70-89" : s >= 40 ? "40-69" : "0-39"]++;
}
const perApp = Object.fromEntries(APPS.map((a) => [a, rows.filter((r) => r.present.includes(a)).length]));
const specificPerApp = Object.fromEntries(APPS.map((a) => [a, rows.filter((r) => r.cls === "course-specific" && r.present[0] === a).length]));

// Families
const fam = new Map();
for (const r of rows) {
  if (!fam.has(r.family)) fam.set(r.family, []);
  fam.get(r.family).push(r);
}
const families = [...fam].map(([name, list]) => {
  const t = tally(list);
  const inAll = list.filter((r) => r.present.length === APPS.length);
  const sameLines = t.identical.lines + t.normalised.lines;
  const allLines = inAll.reduce((s, r) => s + r.lines, 0);
  const minSim = inAll.length ? Math.min(...inAll.map((r) => r.sim ?? 0)) : 0;
  const codeRows = list.filter((r) => r.cls === "diverged" && r.kind === "code");
  return {
    name, files: list.length, lines: list.reduce((s, r) => s + r.lines, 0),
    identical: t.identical.files, normalised: t.normalised.files, diverged: t.diverged.files,
    dataOnly: list.filter((r) => r.cls === "diverged" && (r.kind === "data" || r.kind === "comments")).length,
    code: codeRows.length, minCodeSim: codeRows.length ? Math.min(...codeRows.map((r) => r.codeSim)) : 100,
    fanIn: list.reduce((s, r) => s + (r.fanIn ?? 0), 0), data: list.some((r) => r.data),
    partial: t.partial.files, specific: t["course-specific"].files,
    samePct: allLines ? Math.round((100 * sameLines) / allLines) : 0, minSim,
  };
}).sort((a, b) => b.lines - a.lines);

// ---- output
const pad = (s, n) => String(s).padEnd(n);
const lpad = (s, n) => String(s).padStart(n);
console.log(`dup-report: ${rows.length} paths across ${APPS.join(", ")}`);
console.log(`files per app: ${APPS.map((a) => `${a} ${perApp[a]}`).join(", ")}`);
console.log("");
console.log(`${pad("class", 17)}${lpad("files", 7)}${lpad("lines", 9)}`);
for (const c of CLASSES) console.log(`${pad(c, 17)}${lpad(total[c].files, 7)}${lpad(total[c].lines, 9)}`);
console.log("");
console.log(`${pad("area", 14)}${CLASSES.map((c) => lpad(c.slice(0, 10), 12)).join("")}`);
for (const [a, t] of byArea) console.log(`${pad(a, 14)}${CLASSES.map((c) => lpad(t[c].files, 12)).join("")}`);
console.log("");
console.log(`diverged by lowest pairwise similarity: ${Object.entries(simBands).map(([k, v]) => `${k}%: ${v}`).join(", ")}`);
console.log(`diverged by kind: ${Object.entries(kinds).map(([k, v]) => `${k} ${v.files} (${v.lines} l)`).join(", ")}`);
console.log(`code-diverged by lowest pairwise code similarity: ${Object.entries(codeBands).map(([k, v]) => `${k}%: ${v}`).join(", ")}`);
console.log(`code-diverged, code shape 4-of-5, odd one out: ${Object.entries(outlier).map(([k, v]) => `${k} ${v}`).join(", ")}`);
console.log(`code-diverged by shape clusters (sizes): ${Object.entries(shapeGroups).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join(", ")}`);
console.log(`identical/normalised and movable now (no diverged import, transitively): ${movable.length} files (${movable.reduce((s, r) => s + r.lines, 0)} l); blocked: ${blockedSame.length}`);
console.log(`top blockers (diverged files that identical ones import): ${topBlockers.slice(0, 12).map(([k, v]) => `${k} ${v}`).join(", ")}`);
console.log(`course-specific files: ${Object.entries(specificPerApp).map(([k, v]) => `${k} ${v}`).join(", ")}`);

if (jsonOut) {
  mkdirSync(dirname(resolve(jsonOut)), { recursive: true });
  writeFileSync(jsonOut, JSON.stringify({ apps: APPS, total, byArea: Object.fromEntries(byArea), simBands, kinds, codeBands, shapeGroups, movable: movable.map((r) => r.key), topBlockers, outlier, perApp, specificPerApp, families, rows }, null, 1));
  console.log(`\nwrote ${jsonOut}`);
}
if (mdOut) {
  const L = [];
  L.push("# Duplication report: the five course apps", "");
  L.push(`Generated by \`node scripts/dup-report.mjs${onlyArea ? ` --area ${onlyArea}` : ""} --md ${mdOut}\`. Areas: ${Object.values(AREAS).join(", ")}. Lines are the longest copy.`, "");
  L.push("## Totals", "", "| class | files | lines |", "|---|---:|---:|");
  for (const c of CLASSES) L.push(`| ${c} | ${total[c].files} | ${total[c].lines} |`);
  L.push("", `Files per app: ${APPS.map((a) => `${a} ${perApp[a]}`).join(", ")}.`, "");
  L.push(`Diverged by lowest pairwise similarity: ${Object.entries(simBands).map(([k, v]) => `${k}% ${v}`).join(", ")}.`, "");
  L.push(`Diverged by kind (\`comments\`: equal without comments; \`data\`: same code shape, only string literals / HTML text differ; \`code\`: the logic differs): ${Object.entries(kinds).map(([k, v]) => `${k} ${v.files} files (${v.lines} lines)`).join(", ")}.`, "");
  L.push(`Code-diverged by lowest pairwise code-shape similarity: ${Object.entries(codeBands).map(([k, v]) => `${k}% ${v}`).join(", ")}.`, "");
  L.push(`Code-diverged with a 4-of-5 majority in code shape, odd one out: ${Object.entries(outlier).map(([k, v]) => `${k} ${v}`).join(", ")}.`, "");
  L.push(`Code-diverged by shape clusters (copies per distinct code shape; 4-1 = four share the code, one differs): ${Object.entries(shapeGroups).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join(", ")}.`, "");
  L.push(`Course-specific files: ${Object.entries(specificPerApp).map(([k, v]) => `${k} ${v}`).join(", ")}.`, "");
  L.push(`Identical/normalised files that are movable now (nothing they import, transitively, is diverged): ${movable.length} files (${movable.reduce((s, r) => s + r.lines, 0)} lines); blocked by a diverged import: ${blockedSame.length}.`, "");
  L.push("Top blockers (diverged files imported, directly or not, by identical ones; merge these first):", "", "| file | blocks | class | kind | fan-in |", "|---|---:|---|---|---:|");
  for (const [k, v] of topBlockers) {
    const b = rowOf.get(k);
    L.push(`| ${k} | ${v} | ${b.cls} | ${b.kind ?? ""} | ${b.fanIn} |`);
  }
  L.push("");
  L.push("## By area", "", `| area | ${CLASSES.join(" | ")} |`, `|---|${CLASSES.map(() => "---:").join("|")}|`);
  for (const [a, t] of byArea) L.push(`| ${a} | ${CLASSES.map((c) => `${t[c].files} (${t[c].lines} l)`).join(" | ")} |`);
  L.push("", "## By family (largest first)", "", "`same %` = share of lines (in files all five have) that are identical or identical after normalising; `min sim` = lowest pairwise similarity of any such file.", "");
  L.push("`data` = diverged files whose code shape is the same (only strings/comments differ); `code` = diverged in logic, `min code` = their lowest code-shape similarity.", "");
  L.push("`fan-in` = imports of the family's files across the Spanish app (pages included); `app data` = reads the app's data (import.meta.glob ../data, process.cwd()).", "");
  L.push("| family | files | lines | ident. | norm. | diverged | of which data | of which code | min code | partial | specific | same % | min sim | fan-in | app data |", "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|");
  for (const f of families) L.push(`| ${f.name} | ${f.files} | ${f.lines} | ${f.identical} | ${f.normalised} | ${f.diverged} | ${f.dataOnly} | ${f.code} | ${f.code ? f.minCodeSim : ""} | ${f.partial} | ${f.specific} | ${f.samePct} | ${f.minSim} | ${f.fanIn} | ${f.data ? "yes" : ""} |`);
  L.push("", "## Diverged files (lowest similarity first)", "", "| file | lines | min sim | mean sim | kind | code sim | versions by text ; by code shape (most common first) |", "|---|---:|---:|---:|---|---:|---|");
  for (const r of rows.filter((r) => r.cls === "diverged").sort((a, b) => a.sim - b.sim || b.lines - a.lines)) {
    L.push(`| ${r.key} | ${r.lines} | ${r.sim} | ${r.meanSim} | ${r.kind ?? "binary"} | ${r.codeSim ?? ""} | ${r.versions.join(" / ")}${r.shapeVersions ? ` ; code: ${r.shapeVersions.join(" / ")}` : ""} |`);
  }
  L.push("", "## Partial files (in 2-4 apps)", "", "| file | in | copies |", "|---|---|---|");
  for (const r of rows.filter((r) => r.cls === "partial")) L.push(`| ${r.key} | ${r.present.join(", ")} | ${r.partialSame}${r.kind ? ` (${r.kind})` : ""} |`);
  L.push("", "## Course-specific files", "", "| file | app | lines |", "|---|---|---:|");
  for (const r of rows.filter((r) => r.cls === "course-specific")) L.push(`| ${r.key} | ${r.present[0]} | ${r.lines} |`);
  L.push("");
  mkdirSync(dirname(resolve(mdOut)), { recursive: true });
  writeFileSync(mdOut, L.join("\n"));
  console.log(`wrote ${mdOut}`);
}
