// Every short link inside the PDFs must resolve to a page.
//
//   node scripts/check-short-links.mjs [--live] [pdf ...]
//
// Default (offline, no network): reads each PDF's link annotations (plain text in the file),
// takes every icanspeak.it/<course>/<word> and icanspeak.it/<alias>, and checks that the page
// exists in the course's built dist/ (apps/<app>/dist/<path>/index.html; skipped with a note when
// that app is not built); an alias must be in data/short-links.json with its 301 in the hub's
// _redirects. Also runs the alias rules (reserved words, collisions with real pages, format).
//
// --live: after a deploy, fetches every address with utm tags: aliases must answer 301 with the
// tags carried and then 200, course pages 200.
// No PDF given: all apps/*/public/downloads/*.pdf. Exit 1 on any problem.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadLinks, checkLinks, pageExists, REDIRECTS_FILE, ORIGIN } from "./lib/short-links.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const live = args.includes("--live");
let pdfs = args.filter((a) => a.endsWith(".pdf"));
if (!pdfs.length) {
  // Only PDFs that git tracks: stray generator output that was never committed is not shipped.
  let tracked = null;
  try {
    tracked = new Set(execFileSync("git", ["-C", ROOT, "ls-files", "apps/*/public/downloads/*.pdf"], { encoding: "utf8" }).split("\n").filter(Boolean).map((f) => path.join(ROOT, f)));
  } catch { /* no git: check everything */ }
  for (const app of readdirSync(path.join(ROOT, "apps"))) {
    const dir = path.join(ROOT, "apps", app, "public", "downloads");
    if (existsSync(dir)) for (const f of readdirSync(dir)) if (f.endsWith(".pdf") && (!tracked || tracked.has(path.join(dir, f)))) pdfs.push(path.join(dir, f));
  }
}

const aliases = new Map((loadLinks().aliases ?? []).map((l) => [l.slug, l.to]));
const redirects = existsSync(REDIRECTS_FILE) ? readFileSync(REDIRECTS_FILE, "utf8") : "";
const errors = checkLinks();
const used = new Set();
let skipped = 0;
// icanspeak.it/<course>/<word> (real page) or icanspeak.it/<alias> (one word, 301 at the hub).
const re = new RegExp(`${ORIGIN.replace(".", "\\.")}(/[a-z0-9_-]+(?:/[a-z0-9_-]+)?)`, "g");
const COURSES = new Set(["english", "espanol", "francais", "italiano", "portugues", "linguistics"]);

for (const file of pdfs) {
  const text = readFileSync(file, "latin1");
  for (const m of text.matchAll(re)) used.add(m[1]);
  // Inline links inside a book's text (grammar start PDFs link topic names) keep their full address.
}

const target = new Map(); // printed path -> real page path
for (const p of [...used].sort()) {
  const [first] = p.split("/").filter(Boolean);
  if (COURSES.has(first)) { target.set(p, p); continue; }
  const slug = p.slice(1);
  const to = aliases.get(slug);
  if (!to) { errors.push(`${p}: used in a PDF but neither a course page nor an alias in data/short-links.json`); continue; }
  if (!redirects.includes(`/${slug}  ${to}  301`)) errors.push(`${p}: no 301 rule in apps/hub/public/_redirects`);
  target.set(p, to);
}
for (const [p, to] of target) {
  const exists = pageExists(to);
  if (exists === null) skipped++;
  else if (!exists) errors.push(`${p} -> ${to}: no such page in the built app`);
}

if (live) {
  for (const [p, to] of target) {
    const url = `https://${ORIGIN}${p}?utm_source=pdf&utm_medium=qr&utm_campaign=check`;
    try {
      let res = await fetch(url, { redirect: "manual" });
      if (p !== to) {
        const loc = res.headers.get("location") ?? "";
        if (res.status !== 301) { errors.push(`${url}: expected 301, got ${res.status}`); continue; }
        if (!/utm_source=pdf/.test(loc)) { errors.push(`${url}: redirect drops the utm tags (${loc})`); continue; }
        res = await fetch(new URL(loc, url), { redirect: "follow" });
      }
      if (res.status !== 200) errors.push(`${url}: ${res.status}`);
    } catch (e) {
      errors.push(`${url}: ${e.message}`);
    }
  }
}

for (const e of errors) console.error("short links: " + e);
console.log(`short links: ${pdfs.length} PDFs, ${used.size} distinct short links${skipped ? `, ${skipped} target(s) not checked against a build (app not built)` : ""}${live ? ", live check done" : ""}, ${errors.length} problem(s)`);
process.exit(errors.length ? 1 : 0);
