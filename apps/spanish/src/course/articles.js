// The articles plugin (docs/shared-engine/PLAN.md §2): the Spanish article rules of a noun.
// The engine reads them through the default export (list, spokenForm, pluralArticle, the drill
// members); the old modules re-export the named helpers, so their importers are unchanged.
// Moved unchanged from src/lib/lexicon.js (spokenForm, pluralArticle) and src/lib/generoDrill.js
// (the drill: AMBIGUOUS, isDrillNoun, and its plural article, there named pluralArticle).
import { definePlugin } from "@icanspeak/core/language.js";

/** Every value a noun's `gender` may hold. */
export const GENDERS = ["el", "la", "el/la"];

/** What the voice says for a word: nouns carry their article, everything else is bare.
 *  One place, because the generator and the page have to agree on the text or the slug
 *  the page asks for is not the slug the file was written under. */
export const spokenForm = (e) => {
  if (e.pos !== "noun" || !e.gender) return e.lemma;
  if (e.pluralOnly && ["el", "la"].includes(e.gender)) return `${pluralArticle(e)} ${e.plural ?? e.lemma}`;
  // el/la estudiante: the voice says one article, the masculine, as a dictionary lists it.
  return `${e.gender === "el/la" ? "el" : e.gender} ${e.lemma}`;
};

/** los or las for a Spanish noun: from the article, except that el agua is feminine (las aguas). */
export const pluralArticle = (e) => (e.genus === "f" || e.gender === "la" ? "las" : "los");

// Which lexicon nouns a gender drill may ask about, and the article of their plural.
//
// A drill needs one right answer. So out go: common-gender person nouns ("el/la"), plural-only
// nouns (no singular article to ask for), and the nouns below, which take either article, or
// change meaning with it, or which Spain really says both ways (la final / el final,
// el parte / la parte, el azúcar / la azúcar). They stay in the lexicon, just not in a drill.
export const AMBIGUOUS = new Set([
  "azúcar", "internet", "mar", "maratón", "parte", "final", "terminal", "editorial", "moral",
  "orden", "margen", "cometa", "pendiente", "corte", "coma", "frente", "capital", "cura",
  "guía", "modelo", "cólera", "papa", "AMPA",
]);

/** May this noun be asked as "el or la?" */
export const isDrillNoun = (e) =>
  (e.gender === "el" || e.gender === "la") && !e.pluralOnly && !AMBIGUOUS.has(e.lemma);

/** los or las: comes from the gender, not from the singular article (el agua → las aguas). */
export const drillPluralArticle = (e) => ((e.article ?? e.gender) === "la" || e.genus === "f" ? "las" : "los");

export default definePlugin("articles", {
  list: GENDERS,
  spokenForm,
  pluralArticle,
  isDrillNoun,
  drillPluralArticle,
  drillAmbiguous: AMBIGUOUS,
});
