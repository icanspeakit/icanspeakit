// One canonical lexicon behind every vocabulary trainer (docs/wortschatz-programm-v1.md).
// The engine is @icanspeak/learn/lexicon.js (createLexicon); this course's part is here: its
// level files and sidecars, and its noun rules for the cards. Plain ESM with import
// attributes, so pages and plain `node` scripts load it alike (scripts/ relies on the latter).
import { createLexicon } from "@icanspeak/learn/lexicon.js";
import { slugify } from "./audioSlug.js";
import { wortBild } from "./wortBild.js";
import { langsFor } from "./languages.js";
import { spokenForm, pluralArticle } from "../course/articles.js";
import a1 from "../content/lexicon/a1.json" with { type: "json" };
import a2 from "../content/lexicon/a2.json" with { type: "json" };
import b1 from "../content/lexicon/b1.json" with { type: "json" };
import b2 from "../content/lexicon/b2.json" with { type: "json" };
import c1 from "../content/lexicon/c1.json" with { type: "json" };
import c2 from "../content/lexicon/c2.json" with { type: "json" };
// Arabic, Russian and Turkish live beside the lexicon rather than in it, keyed by word id.
// Why: src/content/lexicon/i18n/README.md. `en` is not among them — it ships inline with
// the word because it is part of how the lexicon was compiled.
import ar from "../content/lexicon/i18n/ar.json" with { type: "json" };
import ru from "../content/lexicon/i18n/ru.json" with { type: "json" };
import uk from "../content/lexicon/i18n/uk.json" with { type: "json" };
import tr from "../content/lexicon/i18n/tr.json" with { type: "json" };
// German glosses: a plain German translation of the word (the trainer's German tab). Kept as
// `deHint` on the word, not `de`, and outside TRANSLATION_LANGS, because `de` on a card is its
// own tab. Why a sidecar: i18n/README.md.
import deHint from "../content/lexicon/i18n/de.json" with { type: "json" };

const lexicon = createLexicon({
  files: { A1: a1, A2: a2, B1: b1, B2: b2, C1: c1, C2: c2 },
  sidecars: { ar, uk, ru, tr, deHint },
  translationLangs: langsFor("cards"),
  slugify,
  wortBild,
  spokenForm,
  // los padres, las gafas: a plural-only noun shows its plural article, not el / la.
  cardGender: (e) => (e.pluralOnly && ["el", "la"].includes(e.gender) ? pluralArticle(e) : e.gender ?? (e.pluralOnly ? "die" : null)),
  // las aguas, not los aguas: the card's article alone can't tell (el agua is feminine).
  cardNounExtra: (e) => (["el", "la", "el/la"].includes(e.gender) ? { pluralArt: pluralArticle(e) } : {}),
});

export const {
  LEVELS, LEVEL_NAMES, TRANSLATION_LANGS, CARD_LANGS,
  select, all, nouns, verbs, adjectives, byTopic, byUnit, byId, units, unitById, counts,
  asArtikelRows, langsIn, langsOf, asVokabelCards, toVokabelCards, asAudioItems,
} = lexicon;

/** The levels in Spanish (docs/content-plan.md §1.4): their nouns carry el / la. All six since
 *  `vocab-c1-c2`. */
export const SPANISH_LEVELS = new Set(
  LEVELS.filter((level) => all().some((e) => e.level === level && ["el", "la", "el/la"].includes(e.gender)))
);

// What the voice says for a word (spokenForm) and a noun's plural article are the course's
// article rules (src/course/articles.js).
export { spokenForm, pluralArticle };
