// The grammar plugin (docs/shared-engine/PLAN.md §2): the French pieces of the grammar workspaces.
// Moved unchanged from src/lib/grammarWorkspace.js (the near-miss fold, the build task's clause
// swap and the words it knows) and src/lib/practiceWorkspace.js (the article colour), which read
// them from here. Where the code is still the German original's, it is kept as it was.
import { definePlugin } from "@icanspeak/core/language.js";

/* Near-miss choices compare words folded like this (grammarWorkspace nearChoices). */
export const foldForDistance = (w) => String(w).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/œ/g, "oe");

/* The build task's second right order (grammarWorkspace prepBuild). `bare` strips a tile's
   optional brackets; the workspace passes its own. */
/* French (grammar-a1 run, 2026-11-08). Only single-tile conjunctions whose clause reads as
   well in front as behind: quand, lorsque, si, puisque. Not parce que (two tiles, and fronted it
   is informal), not comme (it must come first), not que. Elided forms (S'il, Qu'il, Lorsqu'il)
   are one tile and are left alone. */
export const SUBORD = new Set("quand lorsque si puisque".split(" "));
export const PRON = new Set("je j' tu il elle on nous vous ils elles".split(" "));
const capW = (w) => w[0].toUpperCase() + w.slice(1);
export const lowW = (w) => w[0].toLowerCase() + w.slice(1);
/** The same sentence with main and subordinate clause swapped, where that is just as right.
    French writes a comma after a fronted clause and none before a following one:
      Quand il pleut, je reste à la maison.  ↔  Je reste à la maison quand il pleut.
    So: a fronted clause (one comma, conjunction first, the main clause starting with a subject
    pronoun) can move to the end without the comma; a main clause with a pronoun subject and a
    following clause (no comma) can move behind a fronted one. A hint that asks for one order
    ("start with …", "first") switches it off. */
export function swapClauses(words, hint = "", bare) {
  if (/\bfirst\b|\bstart|\bbegin/i.test(hint)) return null;
  const c = words.indexOf(",");
  if (c !== -1) {
    if (c < 2 || words.indexOf(",", c + 1) !== -1) return null;
    const a = words.slice(0, c), b = words.slice(c + 1);
    if (SUBORD.has(bare(a[0]).toLowerCase()) && b.length >= 2 && PRON.has(bare(b[0]).toLowerCase())) return [capW(b[0]), ...b.slice(1), lowW(a[0]), ...a.slice(1)];
    return null;
  }
  if (words.length < 4 || !PRON.has(bare(words[0]).toLowerCase())) return null;
  // Not si here: behind a verb it is often "whether" (Je ne sais pas si elle vient), which can't move.
  const k = words.findIndex((w, i) => i >= 2 && bare(w) !== "si" && SUBORD.has(bare(w)));
  if (k === -1 || k > words.length - 3) return null;
  return [capW(words[k]), ...words.slice(k + 1), ",", lowW(words[0]), ...words.slice(1, k)];
}

/* The article in its colour, for the noun shown in full after a wrong answer: le/un and la/une
   take the site's two gender colours; l' and les say nothing about gender, so they stay plain.
   (el was the Spanish course's; harmless, kept so old data never loses its colour.) */
const ARTICLE_COLOUR = { le: "der", un: "der", la: "die", une: "die", el: "der" };
export const articleColour = (q) => ARTICLE_COLOUR[q.answer] ?? "";

export default definePlugin("grammar", {
  foldForDistance,
  subordinators: SUBORD,
  pronouns: PRON,
  lowerWord: lowW,
  swapClauses,
  articleColour,
  articleLang: "fr",
});
