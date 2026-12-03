#!/usr/bin/env node
// Course parity: every language course (apps/english, spanish, french, portuguese, italian)
// carries the same shell: the brand kit (brand/kit), the shared analytics, the deploy and check
// scripts, a manifest for its own path, and links to the other live courses. The courses are
// copies of each other that drift apart while their queues run; this check names the drift.
//
//   node scripts/check-parity.mjs                 all course apps that exist
//   node scripts/check-parity.mjs french italian  only these
//
// Exit 1 on any error. Warnings (audio, UI languages, check:i18n findings) don't fail. Every
// course must have a ru.json that matches en.json key for key, with the same placeholders and
// tags (check 10). German left in ru.json is scripts/scan-german-ui.mjs's job (--dicts-only).
// Reference: brand/kit (MANIFEST.md says where each kit file goes), apps/hub/src/lib/analytics.js
// (= packages/core/src/analytics.js),
// apps/hub/src/data/courses.ts (which courses are live).
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const KIT = join(ROOT, "brand/kit");
// Keyed by the app folder (apps/<key>); `path` is the URL, in the language's own name
// (icanspeak.it/espanol/, /francais/ since 2026-11-14) and the hub's `slug`.
const COURSES = {
  english: { name: "English", lang: "en", path: "english" },
  spanish: { name: "Spanish", lang: "es", path: "espanol" },
  french: { name: "French", lang: "fr", path: "francais" },
  portuguese: { name: "Portuguese", lang: "pt", path: "portugues" },
  italian: { name: "Italian", lang: "it", path: "italiano" },
};
const UI_LANGS = ["en", "de", "es", "fr", "pt", "it", "ru"];
// UI dictionaries held to en.json key for key (errors): every key of en.json, no extra keys, the
// same {placeholders} and HTML tags. Russian since 2026-11-22 (russian-ui queue); the older
// dictionaries have their own checks in each app (check-i18n-keys, validate-i18n).
const STRICT_UI = ["ru"];
const tokens = (v) => (String(v).match(/\{\w+\}|%[sd]/g) ?? []).sort().join(" ");
const tags = (v) => (String(v).match(/<\/?[a-z][a-z0-9]*/gi) ?? []).map((t) => t.toLowerCase()).sort().join(" ");

const read = (p) => readFileSync(p);
const text = (p) => readFileSync(p, "utf8");
const same = (a, b) => existsSync(a) && existsSync(b) && read(a).equals(read(b));
// A file of the app as it is built: a stub that moved to a package (`@import "@icanspeak/…"` in CSS,
// `import X from "@icanspeak/…"` in a component, extract-layout-shell) is read together with the
// package file it forwards to.
const shipped = (p) => {
  if (!existsSync(p)) return "";
  const own = text(p);
  const pkgs = [...own.matchAll(/(?:@import|from)\s+"@icanspeak\/([a-z-]+)\/([^"]+)"/g)]
    .map(([, pkg, rest]) => join(ROOT, "packages", pkg, "src", rest))
    .filter((f) => /\.(css|astro)$/.test(f) && existsSync(f));
  return [own, ...pkgs.map(text)].join("\n");
};
const files = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => statSync(join(dir, f)).isFile()) : []);
function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// Live courses, from the hub's course list.
const hubCourses = text(join(ROOT, "apps/hub/src/data/courses.ts"));
const livePaths = [...hubCourses.matchAll(/slug:\s*'([a-z]+)'[\s\S]*?live:\s*(true|false)/g)]
  .filter((m) => m[2] === "true")
  .map((m) => m[1]);
const live = Object.keys(COURSES).filter((a) => livePaths.includes(COURSES[a].path));

const wanted = process.argv.slice(2);
const apps = (wanted.length ? wanted : Object.keys(COURSES)).filter((a) => {
  if (!COURSES[a]) {
    console.error(`unknown course app: ${a}`);
    process.exit(2);
  }
  return existsSync(join(ROOT, "apps", a, "package.json"));
});

let errors = 0;
for (const slug of apps) {
  const app = join(ROOT, "apps", slug);
  const { name, lang, path } = COURSES[slug];
  const err = [];
  const warn = [];

  // 1. Kit logos, byte for byte; no retired logo sets.
  for (const f of files(join(KIT, "logos"))) {
    if (!same(join(KIT, "logos", f), join(app, "public/logos", f))) err.push(`public/logos/${f} missing or not the kit file`);
  }
  for (const f of files(join(app, "public/logos"))) {
    if (/^icanspeakit-|^icanspeak-(english|spanish|french|portuguese|italian)-|^favicon\./.test(f)) {
      err.push(`public/logos/${f} is a retired logo (the kit replaced it)`);
    }
  }

  // 2. Kit icons at the paths the course Layout uses (brand/kit/MANIFEST.md).
  const icons = {
    "favicon.svg": "favicon.svg",
    "favicon.ico": "favicon.ico",
    "favicon-16.png": "favicon-16x16.png",
    "favicon-32.png": "favicon-32x32.png",
    "apple-touch-icon.png": "apple-touch-icon.png",
    "icon-192.png": "icon-192.png",
    "icon-512.png": "icon-512.png",
    "icon-maskable-512.png": "icon-maskable-512.png",
    "og-default.png": "og/og-default.png",
  };
  for (const [k, p] of Object.entries(icons)) {
    if (!same(join(KIT, "icons", k), join(app, "public", p))) err.push(`public/${p} missing or not the kit's icons/${k}`);
  }

  // 3. Kit fonts, tokens, tiles.
  for (const f of files(join(KIT, "fonts")).filter((f) => f.endsWith(".woff2"))) {
    if (!same(join(KIT, "fonts", f), join(app, "public/fonts/icanspeak", f))) err.push(`public/fonts/icanspeak/${f} missing or not the kit file`);
  }
  const norm = (p) => (existsSync(p) ? text(p).replace(/\s+/g, " ").trim() : null);
  if (norm(join(KIT, "tokens.css")) !== norm(join(app, "src/styles/brand-tokens.css"))) err.push("src/styles/brand-tokens.css is not the kit's tokens.css");
  if (norm(join(KIT, "tiles.css")) !== norm(join(app, "src/styles/tiles.css"))) err.push("src/styles/tiles.css is not the kit's tiles.css");
  const globalCss = shipped(join(app, "src/styles/global.css"));
  if (!/^@import "\.\/brand-tokens\.css";/m.test(globalCss)) err.push('src/styles/global.css does not start by importing "./brand-tokens.css"');
  const root = globalCss.match(/:root\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
  for (const [token, want] of [["--brand-blue", "#172a6e"], ["--accent", "#ffc21a"]]) {
    const got = root.match(new RegExp(`${token}:\\s*(#[0-9a-fA-F]{6})`))?.[1]?.toLowerCase();
    if (got !== want) err.push(`global.css :root ${token} is ${got ?? "missing"}, the kit wants ${want} (the pre-kit palette is still in place)`);
  }

  // 4. Retired logo files still referenced from code.
  const retired = /logos\/(icanspeakit-[a-z0-9-]+|icanspeak-(english|spanish|french|portuguese|italian)-[a-z0-9-]+|favicon)\.(svg|png|ico)/;
  for (const p of walk(join(app, "src"))) {
    if (!/\.(astro|js|ts|mjs|css|json)$/.test(p)) continue;
    const m = text(p).match(retired);
    if (m) err.push(`${p.slice(app.length + 1).replaceAll("\\", "/")} references the retired ${m[0]}`);
  }

  // 5. Shared analytics, wired with this course's name. Since extract-analytics-guard the course's
  //    src/lib/analytics.js is a stub of @icanspeak/core (packages/core/src/analytics.js, which must
  //    be the hub's file), and the app id is the course id in src/course/config.js.
  const HUB_ANALYTICS = join(ROOT, "apps/hub/src/lib/analytics.js");
  const appAnalytics = join(app, "src/lib/analytics.js");
  const isStub = existsSync(appAnalytics) && /^export \* from "@icanspeak\/core\/analytics\.js";$/m.test(text(appAnalytics));
  if (isStub) {
    if (!same(HUB_ANALYTICS, join(ROOT, "packages/core/src/analytics.js"))) err.push("packages/core/src/analytics.js differs from apps/hub/src/lib/analytics.js");
  } else if (!same(HUB_ANALYTICS, appAnalytics)) err.push("src/lib/analytics.js differs from apps/hub/src/lib/analytics.js");
  const layout = shipped(join(app, "src/layouts/Layout.astro"));
  const configSrc = existsSync(join(app, "src/course/config.js")) ? text(join(app, "src/course/config.js")) : "";
  const idFromConfig = configSrc.includes(`id: '${slug}'`) && /<ConsentBanner\s+privacyHref=/.test(layout) && layout.includes("initAnalytics(consentBox.dataset.app)");
  if (!idFromConfig && !layout.includes(`initAnalytics("${slug}")`) && !layout.includes(`<ConsentBanner app="${slug}"`)) err.push(`Layout.astro does not start analytics as "${slug}" (initAnalytics("${slug}"), or ConsentBanner with the id from src/course/config.js)`);
  const backend = existsSync(join(app, "src/lib/backend.js")) ? text(join(app, "src/lib/backend.js")) : "";
  if (!/analytics:\s*true/.test(backend)) err.push("src/lib/backend.js does not switch analytics on");

  // 6. Deploy and check scripts.
  const pkg = JSON.parse(text(join(app, "package.json")));
  for (const s of ["check:base", "check:links", "cf:prepare", "deploy"]) {
    if (!pkg.scripts?.[s]) err.push(`package.json has no "${s}" script`);
  }
  const wrangler = existsSync(join(app, "wrangler.jsonc")) ? text(join(app, "wrangler.jsonc")) : "";
  if (!wrangler.includes(`icanspeak.it/${path}/*`)) err.push(`wrangler.jsonc has no route icanspeak.it/${path}/*`);

  // 7. Web manifest for this course's path.
  try {
    const m = JSON.parse(text(join(app, "public/site.webmanifest")));
    if (m.name !== `icanspeak ${name}`) err.push(`site.webmanifest name is "${m.name}", want "icanspeak ${name}"`);
    if (m.start_url !== `/${path}/` || m.scope !== `/${path}/`) err.push(`site.webmanifest start_url/scope are not /${path}/`);
    for (const i of m.icons ?? []) if (!i.src.startsWith(`/${path}/icon-`)) err.push(`site.webmanifest icon ${i.src} is not a kit icon under /${path}/`);
  } catch (e) {
    err.push(`public/site.webmanifest unreadable: ${e.message}`);
  }

  // 8. The course home links every other live course (the "five languages" pills).
  const home = existsSync(join(app, "src/pages/index.astro")) ? text(join(app, "src/pages/index.astro")) : "";
  for (const other of live) {
    if (other !== slug && !home.includes(`https://icanspeak.it/${COURSES[other].path}/`)) err.push(`src/pages/index.astro does not link the live ${other} course (https://icanspeak.it/${COURSES[other].path}/)`);
  }

  // 8b. The course pill names this course, in its own language, in the header and the lockup.
  //     A course copied from another one kept the other's pill (French showed "español").
  const PILL = { english: "english", spanish: "español", french: "français", portuguese: "português", italian: "italiano" };
  for (const f of ["src/components/SiteNav.astro", "src/components/Wordmark.astro"]) {
    const src = existsSync(join(app, f)) ? text(join(app, f)) : "";
    const pills = [...src.matchAll(/class="isk-pill[^"]*"[^>]*>([^<]+)</g)].map((m) => m[1].trim());
    for (const p of pills) if (p !== PILL[slug]) err.push(`${f}: course pill says "${p}", want "${PILL[slug]}"`);
    const label = src.match(/aria-label="icanspeak (\w+), home"/)?.[1];
    if (label && label !== name) err.push(`${f}: aria-label says "icanspeak ${label}", want "icanspeak ${name}"`);
  }

  // 9. Audio slugs that Windows can't store as files (con.mp3, nul.mp3 …): git can't add them.
  const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;
  for (const p of walk(join(app, "src/content/lexicon")).filter((p) => p.endsWith(".json"))) {
    let lex;
    try { lex = JSON.parse(text(p)); } catch { continue; }
    for (const u of lex.units ?? []) for (const w of u.words ?? []) {
      if (w.audio && RESERVED.test(w.audio)) err.push(`${p.slice(app.length + 1).replaceAll("\\", "/")}: audio slug "${w.audio}" is a reserved file name on Windows (use e.g. "${w.audio}-${w.pos ?? "x"}")`);
    }
  }

  // 10. Strict UI dictionaries (ru): key parity and identical placeholders/tags against en.json.
  const enDictPath = join(app, "public/i18n/en.json");
  const enDict = existsSync(enDictPath) ? JSON.parse(text(enDictPath)) : null;
  for (const l of STRICT_UI) {
    const p = join(app, `public/i18n/${l}.json`);
    if (!enDict) continue;
    if (!existsSync(p)) { err.push(`public/i18n/${l}.json missing (every course offers ${l})`); continue; }
    let d;
    try { d = JSON.parse(text(p)); } catch (e) { err.push(`public/i18n/${l}.json unreadable: ${e.message}`); continue; }
    const missing = Object.keys(enDict).filter((k) => !(k in d));
    const extra = Object.keys(d).filter((k) => !(k in enDict));
    const badPh = Object.keys(enDict).filter((k) => k in d && tokens(enDict[k]) !== tokens(d[k]));
    const badTag = Object.keys(enDict).filter((k) => k in d && tags(enDict[k]) !== tags(d[k]));
    const empty = Object.keys(enDict).filter((k) => k in d && String(enDict[k]).trim() && !String(d[k]).trim());
    const show = (list) => list.slice(0, 5).join(", ") + (list.length > 5 ? ` … (+${list.length - 5})` : "");
    if (missing.length) err.push(`public/i18n/${l}.json lacks ${missing.length} key(s) of en.json: ${show(missing)}`);
    if (extra.length) err.push(`public/i18n/${l}.json has ${extra.length} key(s) en.json lacks: ${show(extra)}`);
    if (badPh.length) err.push(`public/i18n/${l}.json: ${badPh.length} value(s) with other {placeholders} than en.json: ${show(badPh)}`);
    if (badTag.length) err.push(`public/i18n/${l}.json: ${badTag.length} value(s) with other HTML tags than en.json: ${show(badTag)}`);
    if (empty.length) err.push(`public/i18n/${l}.json: ${empty.length} empty value(s): ${show(empty)}`);
  }

  // Warnings: things a course may legitimately lack for a while.
  const audio = walk(join(app, "public/audio")).length;
  if (audio === 0) warn.push("no spoken audio in public/audio (listening games fall back to text)");
  const ui = files(join(app, "public/i18n")).map((f) => f.replace(/\.json$/, ""));
  const wantUi = UI_LANGS.filter((l) => l !== lang || l === "en");
  const missingUi = wantUi.filter((l) => !ui.includes(l));
  if (missingUi.length) warn.push(`UI languages missing: ${missingUi.join(", ")}`);
  if (lang !== "en" && ui.includes(lang)) warn.push(`public/i18n/${lang}.json: the course's own language is also a UI language`);
  // Dictionary check (scripts/check-i18n.mjs): findings are only warnings here; details: pnpm check:i18n --app <slug>
  const i18n = spawnSync(process.execPath, [join(ROOT, "scripts/check-i18n.mjs"), "--app", slug, "--warn"], { encoding: "utf8" });
  const found = (i18n.stdout ?? "").match(/total findings:\s*(\d+)/);
  if (!found) warn.push(`check:i18n did not run (${(i18n.stderr ?? "").trim().split("\n")[0] || "no output"})`);
  else if (+found[1] > 0) warn.push(`check:i18n: ${found[1]} finding(s) (pnpm check:i18n --app ${slug})`);
  if (!live.includes(slug)) warn.push("not live on the hub yet (apps/hub/src/data/courses.ts)");

  console.log(`\n${slug}: ${err.length ? `${err.length} error(s)` : "ok"}${warn.length ? `, ${warn.length} warning(s)` : ""}`);
  for (const e of err) console.log(`  ✗ ${e}`);
  for (const w of warn) console.log(`  ! ${w}`);
  errors += err.length;
}
console.log(errors ? `\nparity: ${errors} error(s)` : "\nparity: ok");
process.exit(errors ? 1 : 0);
