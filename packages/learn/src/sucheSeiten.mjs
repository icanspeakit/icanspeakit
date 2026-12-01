// The pages the nav search (/suche.json, ./searchIndex.js) has no data source for:
// Berufe, Fertigkeiten, Prüfungen, Führerschein, Wortgeschichten, Spiele, tools … Read from
// the sitemap, each read from the last build in dist/, and kept as title, description and
// headings in src/data/suche-seiten.json. searchIndex.js adds every entry whose page is
// not indexed already.
//
//   pnpm build && node scripts/build-suche-seiten.mjs   (then build again to ship the result)
//
// Entries hold site paths without the base, like all other data; rebaseHtml adds it.
//
// Re-run when pages are added. Left out on purpose: the UI-language entry pages (every
// registry language with a urlPrefix, entryLanguages() in src/lib/languages.js, plus the
// prefixes of earlier entry pages), and the course's own list (`sucheSeitenSkip` in
// src/course/search.js): print versions, worksheets, single quotes (the Zitate hub is found
// by its authors instead) and the legal pages.
//
// Shared engine (@icanspeak/learn), run by each course's scripts/build-suche-seiten.mjs.
// Plain Node: no Vite, no virtual modules.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

// Entry-page prefixes the sitemap may still hold beside the registry's (the French copy's list).
const EARLIER_PREFIXES = ["de", "es", "fr", "pt", "it", "ar", "hi", "id", "tl", "vi", "pt-br"];

const decode = (s) => s
  .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
const text = (html) => decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");

/**
 * @param {object} o
 * @param {URL} o.root            the app's directory (dist/ and src/data/ are read and written there)
 * @param {{ basePath: string, name: string, seo?: { titleSuffixes?: string[] } }} o.course  the course config
 * @param {{ urlPrefix: string }[]} o.entryLanguages  the languages with entry pages (src/lib/languages.js)
 * @param {RegExp[]} o.skip       the course's own skip list (src/course/search.js sucheSeitenSkip)
 * @param {URL} [o.out]           where to write (default: the app's src/data/suche-seiten.json)
 */
export function buildSucheSeiten({ root, course, entryLanguages, skip, out: outFile }) {
  const DIST = new URL("dist/", root);
  const OUT = outFile ?? new URL("src/data/suche-seiten.json", root);
  const prefixes = [...new Set([...entryLanguages.map((l) => l.urlPrefix), ...EARLIER_PREFIXES])];
  const SKIP = [new RegExp(`^\\/(${prefixes.map(escRe).join("|")})(\\/|$)`), ...skip];
  const base = new RegExp(`^${escRe(course.basePath)}(?=\\/|$)`);
  const suffix = new RegExp(`\\s+[–|-]\\s+${escRe(`icanspeak ${course.name}`)}$`);

  const xml = readFileSync(new URL("sitemap.xml", DIST), "utf8");
  const paths = [...new Set([...xml.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)<\/loc>/g)].map((m) => m[1].replace(base, "").replace(/\/$/, "") || "/"))];

  // What the search already finds from its own sources: the index minus this file's entries.
  const ix = JSON.parse(readFileSync(new URL("suche.json", DIST), "utf8"));
  const indexed = new Set();
  JSON.stringify(ix).replace(/"(\/[^"]*)"/g, (_, h) => { indexed.add(h.split(/[?#]/)[0].replace(/\/$/, "") || "/"); return ""; });
  if (existsSync(OUT)) for (const e of JSON.parse(readFileSync(OUT, "utf8"))) indexed.delete(e.h);

  const todo = paths.filter((p) => p !== "/" && !SKIP.some((re) => re.test(p)) && !indexed.has(p));
  console.log(`${paths.length} in the sitemap, ${todo.length} to read`);

  const out = [];
  const failed = [];
  for (const p of todo) {
    try {
      const file = new URL(`.${p}/index.html`, DIST);
      if (!existsSync(file)) { failed.push(`${p} not in dist`); continue; }
      const html = readFileSync(file, "utf8");
      if (/<meta name="robots" content="noindex/i.test(html)) continue;
      const title = text(/<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "").replace(suffix, "");
      const desc = decode(/<meta name="description" content="([^"]*)"/i.exec(html)?.[1] ?? "");
      const main = /<main[\s\S]*?<\/main>/i.exec(html)?.[0] ?? html;
      const heads = [...main.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)].map((m) => text(m[1])).filter(Boolean);
      if (!title) { failed.push(`${p} no title`); continue; }
      out.push({ t: title, s: desc, heads: [...new Set(heads)], h: p });
    } catch (e) {
      failed.push(`${p} ${e.message}`);
    }
  }
  // Headings that stand on many pages (the side nav's level list, "Spanish for work" …)
  // say nothing about one page and would make every page match „a1": left out.
  const seen = new Map();
  for (const e of out) for (const x of e.heads) seen.set(x, (seen.get(x) ?? 0) + 1);
  for (const e of out) {
    e.k = e.heads.filter((x) => seen.get(x) <= 5 && x.toLowerCase() !== e.t.toLowerCase()).join(" ").slice(0, 300).toLowerCase();
    delete e.heads;
  }
  out.sort((a, b) => a.h.localeCompare(b.h));
  writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");
  console.log(`${out.length} pages written to src/data/suche-seiten.json`);
  if (failed.length) console.log(`not read (${failed.length}):\n  ${failed.join("\n  ")}`);
}
