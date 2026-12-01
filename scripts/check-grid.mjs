// Ugly card line breaks (port of deutschacademy 9fcc1e77, scripts/check-grid-umbruch.mjs): a grid
// or wrapping row of cards whose last row is left half empty – one card alone under a full row of
// three, or two under four. Opens every page of a running course site at several widths and
// measures where the cards really landed.
//
//   pnpm check:grid english --base http://localhost:4391/english        # one page per route template
//   node scripts/check-grid.mjs --app french --base http://localhost:4393/francais --all
//   node scripts/check-grid.mjs --app spanish --base … --paths /espanol/games,/espanol/knowledge
//   node scripts/check-grid.mjs --app italian --base … --widths 390,820,1280,1440
//
// A row of boxes counts when it is a grid (or a flex row with wrap), has at least 3 visible
// children, each at least 140 px wide (chips and tags are left out), and wraps into 2+ rows.
// It is reported when the last row covers less than 85 % of the row width:
//   ALONE  one card alone in the last row
//   GAP    the last row is short by at least one card
// Fix: add the container to SELECTORS in packages/ui/src/lib/gridBalance.js (or put
// data-grid-balance on it), or pick a column count that divides the number of cards.
//
// Pages: <base>/sitemap-index.xml or <base>/sitemap.xml, else crawled from <base>/ (astro dev has
// no sitemap). --paths are full paths (with the base). Read-only: analytics are blocked.
// Report: a .txt on the Desktop (--out <file>). Exit 1 when something was found (--no-fail: 0).
import fs from "node:fs";
import path from "node:path";
import { homedir } from "node:os";
import { createRequire } from "node:module";

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : d; };
// `pnpm check:grid english …` passes the app name right after --app.
const app = opt("--app") ?? (args[0] && !args[0].startsWith("--") ? args[0] : undefined);
if (!app) { console.error("--app <english|spanish|french|italian|portuguese> required"); process.exit(2); }
const baseArg = opt("--base") ?? process.env.BASE;
if (!baseArg) { console.error("--base http://localhost:PORT/basepath required (a running site: astro dev or a preview)"); process.exit(2); }

const ROOT = path.resolve(import.meta.dirname, "..");
const APP = path.join(ROOT, "apps", app);
const BASE = baseArg.replace(/\/$/, "");
const ORIGIN = new URL(BASE).origin;
const BASE_PATH = new URL(BASE).pathname.replace(/\/$/, "");
const WIDTHS = opt("--widths", "390,820,1280,1440").split(",").map(Number);
const ALL = flag("--all");
const LIMIT = Number(opt("--limit", Infinity));
const PARALLEL = Number(opt("--parallel", 4));
const MIN_CHILD = 140;
const COVER = 0.85;
const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-");
const OUT = opt("--out", path.join(homedir(), "Desktop", `grid-breaks-${app}-${stamp}.txt`));
const CRAWL_MAX = 600;

const BLOCK = /(posthog|sentry|google-analytics|googletagmanager|clarity|cloudflareinsights)|\/ingest/;

/* ------------------------------------------------------------------ pages ---- */
const locsOf = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
async function sitemapPaths() {
  for (const name of ["sitemap-index.xml", "sitemap.xml"]) {
    try {
      const xml = await fetch(`${BASE}/${name}`).then((r) => (r.ok ? r.text() : ""));
      if (!xml.includes("<loc>")) continue;
      if (!/<sitemapindex/.test(xml)) return locsOf(xml).map((l) => new URL(l).pathname);
      const out = [];
      for (const loc of locsOf(xml)) {
        const child = await fetch(ORIGIN + new URL(loc).pathname).then((r) => r.text()).catch(() => "");
        out.push(...locsOf(child).map((l) => new URL(l).pathname));
      }
      return out;
    } catch {}
  }
  return null;
}

async function crawlPaths() {
  const start = BASE_PATH || "/";
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length && seen.size < CRAWL_MAX) {
    const p = queue.shift();
    const html = await fetch(ORIGIN + p).then((r) => (r.ok && /html/.test(r.headers.get("content-type") ?? "") ? r.text() : "")).catch(() => "");
    for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) {
      const next = m[1].replace(/\/$/, "") || "/";
      if (BASE_PATH && next !== BASE_PATH && !next.startsWith(BASE_PATH + "/")) continue;
      if (/\.\w{2,5}$/.test(next) || /\/(api|_astro)(\/|$)/.test(next)) continue;
      if (!seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  return [...seen];
}

const template = (p) => {
  const segs = p.split("/").filter(Boolean);
  return segs.length <= 2 ? p : "/" + segs.slice(0, -1).join("/") + "/*";
};
// Git Bash turns "/english" into "C:/Program Files/Git/english"; take that back off.
const cleanPath = (p) => "/" + p.trim().replace(/^[A-Za-z]:\/.*?\/Git\/?/, "").replace(/^\/+/, "");

let paths = opt("--paths") ? opt("--paths").split(",").filter(Boolean).map(cleanPath) : (await sitemapPaths()) ?? (await crawlPaths());
paths = paths.filter((p) => !/\/(intern|api|admin)(\/|$)/.test(p));
if (!ALL && !opt("--paths")) {
  const byT = new Map();
  for (const p of paths) if (!byT.has(template(p))) byT.set(template(p), p);
  paths = [...byT.values()];
}
paths = paths.slice(0, LIMIT);

/* ---------------------------------------------------------------- measure ---- */
// Runs in the page: every wrapped row of cards whose last row is left short.
const MEASURE = ({ MIN_CHILD, COVER }) => {
  const name = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += `#${el.id}`;
    const cls = [...el.classList].filter((c) => !/^astro-/.test(c)).slice(0, 3);
    if (cls.length) s += "." + cls.join(".");
    return s;
  };
  const trail = (el) => {
    const parts = [];
    for (let e = el; e && e !== document.body && parts.length < 3; e = e.parentElement) parts.unshift(name(e));
    return parts.join(" > ");
  };
  const found = [];
  for (const el of document.body.querySelectorAll("*")) {
    const cs = getComputedStyle(el);
    const grid = /grid/.test(cs.display);
    const wrapFlex = /flex/.test(cs.display) && cs.flexWrap === "wrap" && cs.flexDirection.startsWith("row");
    if (!grid && !wrapFlex) continue;
    // A centred wrapping row (pills, buttons) ends balanced by itself.
    if (wrapFlex && /center|space-around|space-evenly/.test(cs.justifyContent)) continue;
    if (el.closest("[hidden], [aria-hidden='true'], dialog:not([open]), .demo-dock, astro-dev-toolbar")) continue;
    const box = el.getBoundingClientRect();
    if (box.width < 300 || box.height === 0) continue;
    const kids = [...el.children].filter((c) => {
      const k = getComputedStyle(c);
      if (k.display === "none" || k.visibility === "hidden" || k.position === "absolute" || k.position === "fixed") return false;
      const r = c.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    if (kids.length < 3) continue;
    const rects = kids.map((c) => c.getBoundingClientRect());
    if (rects.some((r) => r.width < MIN_CHILD)) continue;
    // Only boxes that look like cards (border, background or shadow, on the child or its only
    // wrapper): a list of plain links that ends short is just text, not a broken card row.
    const looksLikeCard = (c) => [c, c.firstElementChild].some((e) => {
      if (!e) return false;
      const k = getComputedStyle(e);
      const bg = k.backgroundColor !== "rgba(0, 0, 0, 0)" && k.backgroundColor !== "transparent";
      const border = ["Top", "Right", "Bottom", "Left"].filter((s) => parseFloat(k[`border${s}Width`]) > 0).length >= 2;
      return bg || border || k.boxShadow !== "none" || k.backgroundImage !== "none";
    });
    if (kids.filter(looksLikeCard).length < kids.length * 0.8) continue;
    // Rows by top edge (a few px tolerance for align-items differences).
    const rows = [];
    for (const r of rects.sort((a, b) => a.top - b.top || a.left - b.left)) {
      const row = rows.find((x) => Math.abs(x.top - r.top) < 6);
      row ? row.items.push(r) : rows.push({ top: r.top, items: [r] });
    }
    if (rows.length < 2) continue;
    const cols = Math.max(...rows.map((x) => x.items.length));
    if (cols < 2) continue;
    const pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
    const inner = box.width - pl - pr;
    const last = rows[rows.length - 1].items;
    const left = Math.min(...last.map((r) => r.left)), right = Math.max(...last.map((r) => r.right));
    const cover = (right - left) / inner;
    if (cover >= COVER) continue;
    found.push({
      el: trail(el),
      text: (kids[kids.length - 1].innerText || "").trim().split("\n")[0].slice(0, 60),
      cards: kids.length, cols, lastRow: last.length,
      kind: last.length === 1 ? "ALONE" : "GAP",
      cover: Math.round(cover * 100),
    });
  }
  return found;
};

/* -------------------------------------------------------------------- run ---- */
// Playwright is not a dependency of the repo (it is only needed here and in scan-german-ui.mjs):
// taken from the app, else from the root, else a clear message.
const playwright = (() => {
  for (const from of [APP, ROOT]) {
    try { return createRequire(path.join(from, "package.json"))("@playwright/test"); } catch {}
  }
  console.error("@playwright/test not found: install it (pnpm add -Dw @playwright/test) and run again.");
  process.exit(2);
})();
// The installed browser build may lag the playwright package: take the newest one on disk.
let executablePath;
try { executablePath = playwright.chromium.executablePath(); if (!fs.existsSync(executablePath)) throw 0; } catch {
  const dir = path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
  const c = fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => b.slice(9) - a.slice(9)) : [];
  executablePath = c.length ? path.join(dir, c[0], "chrome-win64", "chrome.exe") : undefined;
}
const browser = await playwright.chromium.launch({ executablePath });
const ctx = await browser.newContext({ viewport: { width: WIDTHS[0], height: 900 } });
await ctx.route("**/*", (route) => (BLOCK.test(route.request().url()) ? route.abort() : route.fallback()));
// No first-visit banners in the way (keys of LanguageOffer.astro and the hints).
await ctx.addInitScript(() => {
  const get = Storage.prototype.getItem;
  Storage.prototype.getItem = function (k) {
    const v = get.call(this, k);
    if (v != null || this !== window.localStorage) return v;
    if (k === "da_lang_offer") return "dismissed";
    if (k === "da_einfach_offer") return "done";
    if (/seen$/i.test(k)) return "1";
    return v;
  };
});

const results = []; // { path, width, el, ... } | { path, error }
let i = 0, done = 0;
const worker = async () => {
  const page = await ctx.newPage();
  while (i < paths.length) {
    const p = paths[i++];
    try {
      await page.setViewportSize({ width: WIDTHS[0], height: 900 });
      const res = await page.goto(ORIGIN + p, { waitUntil: "load", timeout: 60_000 });
      if (!res || res.status() >= 400) { results.push({ path: p, error: `HTTP ${res?.status()}` }); continue; }
      await page.waitForTimeout(800);
      const seen = new Set();
      for (const w of WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(250);
        for (const f of await page.evaluate(MEASURE, { MIN_CHILD, COVER })) {
          const key = `${w}|${f.el}`;
          if (!seen.has(key)) { seen.add(key); results.push({ path: p, width: w, ...f }); }
        }
      }
    } catch (e) {
      results.push({ path: p, error: String(e.message).split("\n")[0] });
    }
    if (++done % 20 === 0) console.log(`${done}/${paths.length}`);
  }
  await page.close();
};
await Promise.all(Array.from({ length: Math.min(PARALLEL, paths.length) }, worker));
await browser.close();

/* ----------------------------------------------------------------- report ---- */
const hits = results.filter((r) => !r.error);
const errors = results.filter((r) => r.error);
const byPage = new Map();
for (const h of hits) {
  const k = `${h.path}  ${h.el}`;
  if (!byPage.has(k)) byPage.set(k, { ...h, widths: [] });
  byPage.get(k).widths.push(`${h.width}px: ${h.cols} columns, last row ${h.lastRow} (${h.kind}, ${h.cover} %)`);
}
const alone = (h) => h.widths.some((w) => w.includes("ALONE"));
const lines = [
  `Grid breaks (${app}): cards alone or with a gap in the last row`,
  `Base: ${BASE}   Pages: ${paths.length}   Widths: ${WIDTHS.join(", ")} px   ${new Date().toISOString()}`,
  `Found: ${byPage.size} places (ALONE: ${[...byPage.values()].filter(alone).length})`,
  ``,
];
const sorted = [...byPage.values()].sort((a, b) => (alone(b) - alone(a)) || a.path.localeCompare(b.path));
for (const h of sorted) {
  lines.push(`${ORIGIN}${h.path}`);
  lines.push(`  ${h.el}   (${h.cards} cards, last: "${h.text}")`);
  for (const w of h.widths) lines.push(`    ${w}`);
  lines.push(``);
}
if (errors.length) {
  lines.push(`Not loaded (${errors.length}):`);
  for (const e of errors) lines.push(`  ${e.path}  ${e.error}`);
}
lines.push(``, `Rule: grid/flex-wrap with >=3 children >=${MIN_CHILD}px, >=2 rows; reported when the last row fills < ${COVER * 100} % of the width.`);
lines.push(`Script: scripts/check-grid.mjs`);
fs.writeFileSync(OUT, lines.join("\r\n"), "utf8");
console.log(`${byPage.size} places, ${errors.length} errors -> ${OUT}`);
process.exit(byPage.size && !flag("--no-fail") ? 1 : 0);
