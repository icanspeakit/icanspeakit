// The articles plugin (docs/shared-engine/PLAN.md §2): the Italian article rules of a noun.
// The engine reads them through the default export (list, spokenForm, pluralArticle, the drill
// members); the old modules re-export the named helpers, so their importers are unchanged.
// This is src/lib/articles.js moved unchanged, plus the drill rules of src/lib/generoDrill.js and
// the lexicon's article helpers of src/lib/lexicon.js (isIt, spokenForm, and the lexicon's
// pluralArticle, here named nounPluralArticle; the drill's is drillPluralArticle), moved unchanged
// apart from those names.
import { definePlugin } from "@icanspeak/core/language.js";

// Italian articles, written once (docs/content-plan.md §1.4, §1.6).
//
// The singular definite article depends on gender AND on the first sound of the word:
//   masculine: il (default) · lo (z-, s+consonant, gn-, ps-, pn-, x-, y-, i+vowel) · l' (vowel)
//   feminine:  la (default) · l' (vowel)
// Plural: il → i, lo → gli, l' + m → gli, la → le, l' + f → le.
// The validator, the trainers and the games use these helpers so the rule is not repeated.
// Plain ESM (its one import is the plugin contract): scripts/ load it directly.

const V = "aeiouàèéìòóù";
const VOWEL_START = new RegExp(`^[${V}]`);
// lo-sounds: z, s+consonant, gn, ps, pn, x, y, i+vowel (lo iato, lo iodio)
const LO_START = new RegExp(`^(z|s[^${V}]|gn|ps|pn|x|y|i[aeouàèòù])`);

const norm = (lemma) => String(lemma).trim().toLowerCase().replace(/^h(?=[aeiou])/, "");

/** The masculine singular article the sound asks for: "il", "lo" or "l'". */
export function articleMasc(lemma) {
  const w = norm(lemma);
  if (VOWEL_START.test(w)) return "l'";
  if (LO_START.test(w)) return "lo";
  return "il";
}

/** The feminine singular article: "la" or "l'". */
export function articleFem(lemma) {
  return VOWEL_START.test(norm(lemma)) ? "l'" : "la";
}

/** The article for a lemma and its genus ("m" | "f"). */
export function articleFor(lemma, genus) {
  return genus === "f" ? articleFem(lemma) : articleMasc(lemma);
}

/** Lemmas written once, as most often heard (content-plan §1.4): il or lo are both accepted. */
const EITHER = new Set(["yogurt", "pneumatico", "gnocco", "yoga"]);

/** True when `article` (il | lo | la | l' | il/la | lo/la) fits the lemma. */
export function articleFits(lemma, article, genus) {
  const w = String(lemma).toLowerCase();
  if (article === "il/la" || article === "lo/la") return articleMasc(lemma) === article.split("/")[0] || EITHER.has(w);
  if (article === "la") return articleFem(lemma) === "la";
  if (article === "l'") return VOWEL_START.test(norm(lemma));
  if (article === "il" || article === "lo") return articleMasc(lemma) === article || EITHER.has(w);
  return false;
}

/** The plural article from the singular one: i, gli or le. `genus` is needed for l'. */
export function pluralArticle(article, genus) {
  if (article === "il" || article === "il/la") return "i";
  if (article === "la") return "le";
  if (article === "l'") return genus === "f" ? "le" : "gli";
  return "gli"; // lo, lo/la
}

/** What the voice and the cards print: article + lemma, no space after l'. */
export function withArticle(article, lemma) {
  return article.endsWith("'") ? `${article}${lemma}` : `${article} ${lemma}`;
}

// Which lexicon nouns an article drill may ask about, and the article of their plural.
// Browser-safe.
// The trainer, Bruno Kart and the domino all use it.
//
// A drill needs one right answer. Out go: common-gender person nouns ("il/la": il/la turista),
// plural-only nouns (no singular article to ask for) and the nouns below, which take either
// article, change meaning with it, or are said both ways in everyday Italian (il/lo yogurt).
// They stay in the lexicon, just not in a drill.

/** The singular articles a drill asks for. */
export const DRILL_ARTICLES = ["il", "lo", "la", "l'"];

export const AMBIGUOUS = new Set([
  "yogurt", "pneumatico", "gnocco", "yoga", "gnomo", "pseudonimo", "capitale", "fine", "fronte",
  "orecchio", "ginocchio", "braccio", "dito", "uovo", "lenzuolo", "labbro", "osso", "paio",
  "miglio", "centinaio", "migliaio",
]);

/** May this noun be asked as "il, lo, la or l'?" (l' needs its genus to name the plural.) */
export const isDrillNoun = (e) =>
  DRILL_ARTICLES.includes(e.gender) && !e.pluralOnly && !AMBIGUOUS.has(e.lemma) &&
  (e.gender !== "l'" || e.genus === "m" || e.genus === "f");

/** i, gli or le, from the article and the genus (l'amico → gli amici, l'amica → le amiche). */
export const drillPluralArticle = (e) => (e.pluralGender === "f" ? "le" : pluralArticle(e.article ?? e.gender, e.genus));

const IT_ARTICLES = ["il", "lo", "la", "l'", "il/la", "lo/la"];
/** An Italian noun: its variety says so (or an article only Italian has); "la" alone is ambiguous with Spanish. */
export const isIt = (e) => e.variety === "it-IT" || e.variety === "it-CH" || ["il", "lo", "l'", "il/la", "lo/la"].includes(e.gender);

/** What the voice says for a word: nouns carry their article, everything else is bare.
 *  One place, because the generator and the page have to agree on the text or the slug
 *  the page asks for is not the slug the file was written under. */
export const spokenForm = (e) => {
  if (e.pos !== "noun" || !e.gender) return e.lemma;
  // Italian: il / lo / la / l' + lemma, no space after l'; a plural-only noun says the plural article.
  if (isIt(e)) {
    const a = e.pluralOnly ? nounPluralArticle(e) : e.gender === "il/la" ? "il" : e.gender === "lo/la" ? "lo" : e.gender;
    return withArticle(a, e.lemma);
  }
  if (e.pluralOnly && ["el", "la"].includes(e.gender)) return `${nounPluralArticle(e)} ${e.plural ?? e.lemma}`;
  // el/la estudiante: the voice says one article, the masculine, as a dictionary lists it.
  return `${e.gender === "el/la" ? "el" : e.gender} ${e.lemma}`;
};

/** los or las for a Spanish noun: from the article, except that el agua is feminine (las aguas). */
export const nounPluralArticle = (e) =>
  isIt(e) ? (e.pluralGender === "f" ? "le" : pluralArticle(e.gender, e.genus)) : e.genus === "f" || e.gender === "la" ? "las" : "los";

export default definePlugin("articles", {
  list: IT_ARTICLES,
  spokenForm,
  pluralArticle: nounPluralArticle,
  isDrillNoun,
  drillPluralArticle,
  drillAmbiguous: AMBIGUOUS,
});
