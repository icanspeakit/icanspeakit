// Builds the free French word lists from the course lexicon: one PDF per level, grouped by
// learning set (the same sets as the flashcards at /vocabulaire/<set>).
//
//   pnpm generate:wordlist-pdf          every level
//   node scripts/generate-wordlist-pdf.mjs b1
//
// → public/downloads/vocabulaire-francais-<level>.pdf (+ manifest.json).
//
// Every word, IPA, meaning and example comes from src/content/lexicon/*.json via
// src/lib/lexicon.js and src/lib/lernsets.js, the data the flashcard trainer loads, so the
// list and the trainer cannot disagree. The embedded Noto face draws IPA. Copy in
// scripts/lib/pdf-copy.mjs. Replaces the old generate-wortschatz-pdf.mjs, which printed no IPA
// and no C1/C2, and whose complete book is not rebuilt.
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { register } from "node:module";
import { createDoc, MUTED } from "./lib/pdf-brand.mjs";
import { loadArt } from "./lib/pdf-art.mjs";
import { COURSE, WORDLIST as T, footerLine } from "./lib/pdf-copy.mjs";

// The engine behind lernsets.js reads the app through Vite virtual modules; resolve them for node.
register("./lib/virtual-app-hook.mjs", import.meta.url);
const { all, LEVELS, withArticle, pluralArticle } = await import("../src/lib/lexicon.js");
const { lernsets } = await import("../src/lib/lernsets.js");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public", "downloads");
const LOGO = readFileSync(path.join(root, "public", "logos", "icanspeak-wordmark-1200.png"));
const words = all();

/** The word as the learner says it: "l'école", "le livre", "se marier". */
const headword = (w) => (w.pos === "noun" && w.gender ? withArticle(w) : w.lemma);

/** "noun (f.) · plural les écoles · /e.kɔl/": what the word is and how it changes, in one line. */
function grammarLine(w) {
  const bits = [T.pos[w.pos] ?? ""];
  if (w.pos === "noun") {
    const g = w.genus ?? (w.gender === "la" ? "f" : w.gender === "le" ? "m" : null);
    if (g) bits[0] = `${bits[0]} (${g === "mf" ? "m./f." : `${g}.`})`;
    // Only a plural worth learning: not the plain -s one, which is noise.
    if (w.plural && !w.pluralOnly && w.plural !== `${w.lemma}s`) bits.push(`${T.plural} ${pluralArticle(w)} ${w.plural}`);
    else if (w.pluralOnly) bits.push(`${T.plural} only`);
  }
  if (w.pos === "verb" && w.forms?.length) bits.push(w.forms.join(", "));
  if (w.pos === "adj" && w.fem && w.fem !== w.lemma && w.fem !== `${w.lemma}e`) bits.push(`fem. ${w.fem}`);
  if (w.ipa) bits.push(`/${w.ipa}/`);
  return bits.filter(Boolean).join(" · ");
}

async function build(level) {
  const sets = lernsets({ level, status: "built" });
  const inLevel = words.filter((w) => w.level === level);
  if (!sets.length || !inLevel.length) return;
  const fileName = `${COURSE.filePrefixWords}-${level.toLowerCase()}.pdf`;
  const outPath = path.join(outDir, fileName);
  const art = await loadArt();
  const pdf = createDoc({ outPath, title: `${COURSE.name} · ${T.docTitle(level)}`, runningHead: T.runningHead(level), footerText: footerLine(`/vocabulaire/${level.toLowerCase()}`), unicode: true, online: { campaign: fileName.replace(/\.pdf$/, ""), path: `/vocabulaire/${level.toLowerCase()}` } });
  const listed = sets.map((s) => ({ ...s, items: inLevel.filter((w) => w.unit === s.id) })).filter((s) => s.items.length);
  const count = listed.reduce((n, s) => n + s.items.length, 0);

  pdf.cover({
    eyebrow: T.eyebrow,
    title: T.title(level),
    subtitle: T.subtitle(level, count, listed.length),
    art: art.mascot.read ?? art.mascot.wave,
    logo: LOGO,
    meta: T.coverMeta({ words: count, sets: listed.length }),
    footer: COURSE.rights,
  });

  const w = pdf.contentWidth();
  const widths = [w * 0.34, w * 0.66];
  let first = true;
  listed.forEach((s, i) => {
    if (first) { pdf.chapter(T.set(i + 1, s.title), level); first = false; }
    else pdf.section(T.set(i + 1, s.title), null);
    pdf.paragraph(`${COURSE.site}/vocabulaire/${s.id}`, { color: MUTED, size: 8.5 });
    // Two lines per cell: the word over its grammar line, the meaning over its example.
    const rows = s.items.map((x) => [`${headword(x)}\n${grammarLine(x)}`, `${x.en ?? ""}${x.example ? `\n${x.example}` : ""}`]);
    pdf.table(T.head, rows, { widths, fontSize: 8.75, rowPadding: 5 });
  });

  await pdf.finish();
  console.log(`${fileName.padEnd(40)} ${String(count).padStart(4)} words  ${String(listed.length).padStart(2)} sets  ${Math.round(statSync(outPath).size / 1024)} KB`);
}

const only = process.argv.slice(2).find((a) => !a.startsWith("--"))?.toUpperCase();
for (const level of LEVELS) if (!only || level === only) await build(level);
