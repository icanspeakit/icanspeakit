// The articles plugin (docs/shared-engine/PLAN.md §2): the English article rules of a noun.
// The engine reads them through the default export (list, spokenForm, pluralArticle, the drill
// members); the old modules re-export the named helpers, so their importers are unchanged.
// English nouns carry their indefinite article in `gender`: a, an or some. Moved unchanged from
// src/lib/lexicon.js (spokenForm).
import { definePlugin } from "@icanspeak/core/language.js";

/** Every value a noun's `gender` may hold. */
export const ARTICLES = ["a", "an", "some"];

/** What the voice says for a word: nouns carry their article, everything else is bare.
 *  One place, because the generator and the page have to agree on the text or the slug
 *  the page asks for is not the slug the file was written under. */
export const spokenForm = (e) => (e.pos === "noun" && e.gender ? `${e.gender} ${e.lemma}` : e.lemma);

export default definePlugin("articles", { list: ARTICLES, spokenForm });
