// The grammar plugin (docs/shared-engine/PLAN.md §2): the English pieces of the grammar workspaces.
// Moved unchanged from src/lib/grammarWorkspace.js (the near-miss fold, the build task's clause
// swap and the words it knows) and src/lib/practiceWorkspace.js (the article colour), which read
// them from here. Where the code is still the German original's, it is kept as it was.
import { definePlugin } from "@icanspeak/core/language.js";

/* Near-miss choices compare words folded like this (grammarWorkspace nearChoices). */
export const foldForDistance = (w) => String(w).toLowerCase().replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ß/g, "ss");

/* The build task's second right order (grammarWorkspace prepBuild). `bare` strips a tile's
   optional brackets; the workspace passes its own. */
export const SUBORD = new Set("als wenn weil bevor nachdem während obwohl seit seitdem bis sobald damit falls sodass".split(" "));
export const PRON = new Set("ich du er sie es wir ihr man".split(" "));
const capW = (w) => w[0].toUpperCase() + w.slice(1);
export const lowW = (w) => (w === "Sie" ? w : w[0].toLowerCase() + w.slice(1));
/** The same sentence with main and subordinate clause swapped, where that is just as right:
    one comma, a pronoun subject, an adverbial clause (not dass/ob: fronted they sound odd), no
    pronominal adverb (darauf …) pointing at it, and no hint that asks for one order. */
export function swapClauses(words, hint = "", bare) {
  if (/zuerst|vorne|am Anfang|beginnt/i.test(hint)) return null;
  const c = words.indexOf(",");
  if (c < 1 || words.indexOf(",", c + 1) !== -1) return null;
  const a = words.slice(0, c), b = words.slice(c + 1);
  if ([...a, ...b].some((w) => /^dar?(an|auf|aus|bei|für|mit|nach|über|um|von|vor|zu)$/i.test(bare(w)))) return null;
  if (SUBORD.has(bare(a[0]).toLowerCase()) && b.length >= 2 && PRON.has(bare(b[1]).toLowerCase())) return [capW(b[1]), b[0], ...b.slice(2), ",", lowW(a[0]), ...a.slice(1)];
  if (a.length >= 2 && PRON.has(bare(a[0]).toLowerCase()) && SUBORD.has(bare(b[0]))) return [capW(b[0]), ...b.slice(1), ",", a[1], lowW(a[0]), ...a.slice(2)];
  return null;
}

/* The article in its colour, for the noun shown in full after a wrong answer: the site's
   der/die/das tokens, and a Pluraletantum's "die" in the plural colour (as in Wortschatz). */
export const articleColour = (q) => (q.pluralOnly ? "plural" : ["der", "die", "das"].includes(q.answer) ? q.answer : "");

export default definePlugin("grammar", {
  foldForDistance,
  subordinators: SUBORD,
  pronouns: PRON,
  lowerWord: lowW,
  swapClauses,
  articleColour,
  articleLang: "de",
});
