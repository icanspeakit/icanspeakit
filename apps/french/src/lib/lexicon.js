// One canonical lexicon behind every vocabulary trainer (docs/wortschatz-programm-v1.md).
// The engine is @icanspeak/learn/lexicon.js (createLexicon); this course's part is here: its
// level files and sidecars, and its noun rules for the cards. Plain ESM with import
// attributes, so pages and plain `node` scripts load it alike (scripts/ relies on the latter).
import { createLexicon } from "@icanspeak/learn/lexicon.js";
import { slugify } from "./audioSlug.js";
import { wortBild } from "./wortBild.js";
import { langsFor } from "./languages.js";
import { GENDERS, genderOf, indefinite, pluralArticle, withArticle, spokenForm } from "../course/articles.js";
import a1 from "../content/lexicon/a1.json" with { type: "json" };
import a2 from "../content/lexicon/a2.json" with { type: "json" };
import b1 from "../content/lexicon/b1.json" with { type: "json" };
import b2 from "../content/lexicon/b2.json" with { type: "json" };
import c1 from "../content/lexicon/c1.json" with { type: "json" };
import c2 from "../content/lexicon/c2.json" with { type: "json" };
// Translations live beside the lexicon rather than in it, keyed by word id (why:
// src/content/lexicon/i18n/README.md). `en` ships inline with the word. The fetched card
// languages (es, pt, it …) are read by src/lib/glossen.js, not joined here. The empty
// ar/ru/uk/tr sidecars that used to be imported here were removed by `cleanup`; a language
// that gets real glosses (Arabic later) adds its import back.
// German glosses: a plain German translation of the word (the trainer's German tab). Kept as
// `deHint` on the word, not `de`, and outside TRANSLATION_LANGS, because `de` on a card is its
// own tab. Why a sidecar: i18n/README.md.
import deHint from "../content/lexicon/i18n/de.json" with { type: "json" };

const lexicon = createLexicon({
  files: { A1: a1, A2: a2, B1: b1, B2: b2, C1: c1, C2: c2 },
  sidecars: { deHint },
  translationLangs: langsFor("cards"),
  slugify,
  wortBild,
  spokenForm,
  // A plural-only noun already carries "les" (les lunettes).
  cardGender: (e) => e.gender ?? (e.pluralOnly ? "les" : null),
  cardNounExtra: (e) => ({
    // The plural article: always les in French.
    ...(GENDERS.includes(e.gender) ? { pluralArt: pluralArticle(e) } : {}),
    // l'école is feminine, l'hôtel masculine: the card keeps what the article hides.
    ...(e.genus ? { genus: e.genus } : {}),
  }),
});

export const {
  LEVELS, LEVEL_NAMES, TRANSLATION_LANGS, CARD_LANGS,
  select, all, nouns, verbs, adjectives, byTopic, byUnit, byId, units, unitById, counts,
  asArtikelRows, langsIn, langsOf, asVokabelCards, toVokabelCards, asAudioItems,
} = lexicon;

// The article helpers (content-plan §1.4) live in articles.js, which has no imports, so client
// scripts and validators can use them without the lexicon bundle. Re-exported here.
// spokenForm too (what the voice says for a word).
export { spokenForm, withArticle, genderOf, indefinite, pluralArticle };
