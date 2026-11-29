// The articles plugin (docs/shared-engine/PLAN.md §2): the Portuguese article rules of a noun.
// The engine reads them through the default export (list, spokenForm, pluralArticle, the drill
// members); the old modules re-export the named helpers, so their importers are unchanged.
// Moved unchanged from src/lib/lexicon.js (spokenForm, pluralArticle) and src/lib/generoDrill.js
// (the drill: AMBIGUOUS, isDrillNoun, and its plural article, there named pluralArticle).
import { definePlugin } from "@icanspeak/core/language.js";

/** Every value a noun's `gender` may hold. */
export const GENDERS = ["o", "a", "o/a"];

/** What the voice says for a word: nouns carry their article, everything else is bare.
 *  One place, because the generator and the page have to agree on the text or the slug
 *  the page asks for is not the slug the file was written under. */
export const spokenForm = (e) => {
  if (e.pos !== "noun" || !e.gender) return e.lemma;
  if (e.pluralOnly && ["o", "a"].includes(e.gender)) return `${pluralArticle(e)} ${e.plural ?? e.lemma}`;
  // o/a estudante: the voice says one article, the masculine, as a dictionary lists it.
  return `${e.gender === "o/a" ? "o" : e.gender} ${e.lemma}`;
};

/** os / as for a noun, from its article. o/a nouns take the masculine plural, as a list does. */
export const pluralArticle = (e) => (e.gender === "a" ? "as" : "os");

// Which lexicon nouns a gender drill may ask about, and the article of their plural.
//
// A drill needs one right answer. So out go: common-gender person nouns ("o/a estudante"),
// plural-only nouns (no singular article to ask for), and the nouns below, which take either
// article with a different meaning (o capital = money / a capital = capital city, o guia = the
// guide (person) / a guia = the form, o polícia = the police officer / a polícia = the police), or
// which speakers really say both ways (o/a personagem, o/a diabetes). They stay in the lexicon,
// just not in a drill.
export const AMBIGUOUS = new Set([
  "capital", "cabeça", "caixa", "guia", "guarda", "polícia", "rádio", "moral", "cura", "final",
  "grama", "cólera", "coma", "lente", "personagem", "diabetes", "praça", "modelo", "cisma",
  "crisma", "sentinela", "omelete", "lama",
]);

/** May this noun be asked as "o or a?" */
export const isDrillNoun = (e) =>
  (e.gender === "o" || e.gender === "a") && !e.pluralOnly && !AMBIGUOUS.has(e.lemma);

/** os or as: from the singular article (o dia → os dias, a mão → as mãos). */
export const drillPluralArticle = (e) => ((e.article ?? e.gender) === "a" ? "as" : "os");

export default definePlugin("articles", {
  list: GENDERS,
  spokenForm,
  pluralArticle,
  isDrillNoun,
  drillPluralArticle,
  drillAmbiguous: AMBIGUOUS,
});
