// Every short link inside the PDFs must resolve to a page.
//
//   node scripts/check-short-links.mjs [--live] [pdf ...]
//
// Default (offline, no network): reads each PDF's link annotations (plain text in the file),
// takes every icanspeak.it/u/<slug>, and checks that the slug is in data/short-links.json, that
// the hub's _redirects carries the 301 for it, and that the target page exists in the course's
// built dist/ (apps/<app>/dist/<path>/index.html; skipped with a note when that app is not built).
// Also runs the list's own checks (duplicates, format, redirect block up to date).
//
// --live: after a deploy, fetches https://icanspeak.it/u/<slug>?utm_source=pdf... for every slug
// and requires 301 first and 200 after the redirect.
// No PDF given: all apps/*/public/downloads/*.pdf. Exit 1 on any problem.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadLinks, checkLinks, REDIRECTS_FILE, PREFIX, ORIGIN } from "./lib/short-links.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const live = args.includes("--live");
let pdfs = args.filter((a) => a.endsWith(".pdf"));
if (!pdfs.length) {
  for (const app of readdirSync(path.join(ROOT, "apps"))) {
    const dir = path.join(ROOT, "apps", app, "public", "downloads");
    if (existsSync(dir)) for (const f of readdirSync(dir)) if (f.endsWith(".pdf")) pdfs.push(path.join(dir, f));
  }
}

const APP_OF = { english: "english", espanol: "spanish", francais: "french", italiano: "italian", portugues: "portuguese" };
const links = new Map(loadLinks().links.map((l) => [l.slug, l.to]));
const redirects = existsSync(REDIRECTS_FILE) ? readFileSync(REDIRECTS_FILE, "utf8") : "";
const errors = checkLinks();
const used = new Set();
let skipped = 0;
const re = new RegExp(`${ORIGIN.replace(".", "\\.")}${PREFIX}/([a-z0-9-]+)`, "g");

for (const file of pdfs) {
  const text = readFileSync(file, "latin1");
  for (const m of text.matchAll(re)) used.add(m[1]);
  // Inline links inside a book's text (grammar start PDFs link topic names) keep their full address.
}

for (const slug of [...used].sort()) {
  const to = links.get(slug);
  if (!to) { errors.push(`/u/${slug}: used in a PDF but not in data/short-links.json`); continue; }
  if (!redirects.includes(`${PREFIX}/${slug}  ${to}  301`)) errors.push(`/u/${slug}: no 301 rule in apps/hub/public/_redirects`);
  const [first, ...rest] = to.split("#")[0].split("/").filter(Boolean);
  const app = APP_OF[first];
  const dist = app && path.join(ROOT, "apps", app, "dist");
  if (!dist || !existsSync(dist)) { skipped++; continue; }
  const page = rest.join("/");
  if (!existsSync(path.join(dist, page, "index.html")) && !existsSync(path.join(dist, page + ".html"))) {
    errors.push(`/u/${slug} -> ${to}: no such page in apps/${app}/dist`);
  }
}

if (live) {
  for (const slug of [...used].sort()) {
    const url = `https://${ORIGIN}${PREFIX}/${slug}?utm_source=pdf&utm_medium=qr&utm_campaign=check`;
    try {
      const first = await fetch(url, { redirect: "manual" });
      const loc = first.headers.get("location") ?? "";
      if (first.status !== 301) errors.push(`${url}: expected 301, got ${first.status}`);
      else if (!/utm_source=pdf/.test(loc)) errors.push(`${url}: redirect drops the utm tags (${loc})`);
      else {
        const end = await fetch(new URL(loc, url), { redirect: "follow" });
        if (end.status !== 200) errors.push(`${url}: after the redirect ${end.status}`);
      }
    } catch (e) {
      errors.push(`${url}: ${e.message}`);
    }
  }
}

for (const e of errors) console.error("short links: " + e);
console.log(`short links: ${pdfs.length} PDFs, ${used.size} distinct short links${skipped ? `, ${skipped} target(s) not checked against a build (app not built)` : ""}${live ? ", live check done" : ""}, ${errors.length} problem(s)`);
process.exit(errors.length ? 1 : 0);
