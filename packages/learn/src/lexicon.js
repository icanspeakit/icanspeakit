// One canonical lexicon behind every vocabulary trainer, replacing the per-trainer data
// silos (src/data/artikel.json, src/data/wortschatz.json). Full rationale, on-disk format
// and the A1–C2 volume plan: docs/wortschatz-programm-v1.md.
//
// On disk each level file groups words by unit and states shared fields (level, unit,
// topics) once. This module flattens that into the runtime shape every selector returns:
// flat fields, no per-part-of-speech nesting, so `nouns().filter((n) => n.plural)` works.
//
// Shared engine (@icanspeak/learn): `createLexicon(options)`, applied by each course's
// src/lib/lexicon.js, which imports the course's level files and sidecars (src/content/lexicon,
// with `with { type: "json" }` so plain `node` scripts can load it) and passes them in with the
// course's noun rules. No imports here: the module is reached from Node scripts.
//
// @param {object} o
// @param {Record<string, any>} o.files        level → level file ({ level, units: [{ id, title, topics, words }] })
// @param {Record<string, Record<string, any>>} o.sidecars  key on the word → { wordId: value } (ar, ru,
//        uk, tr, deHint …: glosses beside the lexicon, joined on the word id)
// @param {string[]} o.translationLangs       every language a card can carry, English first
// @param {(lemma: string) => string} o.slugify  the course's audio slug (the word id when it has none)
// @param {(id: string) => string | null} o.wortBild  the picture of a word, if any
// @param {(e: any) => string} o.spokenForm   what the voice says for a word (articles plugin)
// @param {(e: any) => string | null} o.cardGender   the article a noun's card shows
// @param {(e: any) => object} [o.cardNounExtra]  more noun fields on the card (pluralArt, genus …)
export function createLexicon(o) {
const { slugify, wortBild, spokenForm } = o;
const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

/** A short name per level, in German — the one place it is defined. The UI shows it
 *  through the i18n key `level.name.<LEVEL>` (public/i18n/*.json), with this as the
 *  server-rendered German text. First used by the Artikel rail's tooltips. */
const LEVEL_NAMES = { A1: "Einstieg", A2: "Aufbau", B1: "Ausbau", B2: "Vertiefung" };

/** Every language a card can carry a translation in, English first. Ukrainian stands wherever
 *  Russian does, and before it: Ukrainian learners are not sent to Russian. */
const TRANSLATION_LANGS = o.translationLangs;

const FILES = o.files;
const SIDECARS = o.sidecars;

function flatten(file) {
  const out = [];
  for (const unit of file.units ?? []) {
    for (const word of unit.words ?? []) {
      out.push({
        // Defaults first, the word's own fields override them, then the fields the file
        // structure alone decides (id/level/unit) are applied last so they can't be
        // accidentally shadowed by a stray key in the data.
        topics: unit.topics ?? [],
        rank: null,
        audio: null,
        ...word,
        id: word.id ?? slugify(word.lemma),
        level: file.level,
        unit: unit.id,
      });
      // The sidecar glosses, joined on the id the line above just settled. A language with
      // no entry for this word leaves no key at all, so `w.ar != null` stays the honest
      // test for "this word has an Arabic translation".
      const row = out[out.length - 1];
      for (const [lang, table] of Object.entries(SIDECARS)) {
        const value = table[row.id];
        if (value && (lang !== "syn" || Array.isArray(value))) row[lang] = value;
      }
    }
  }
  return out;
}

const ENTRIES = LEVELS.flatMap((level) => flatten(FILES[level]));

// The unit headers themselves. flatten() spreads a unit's topics onto each word and then
// throws the unit away, but the unit's *title* has no word to live on — and the Lernset
// picker (src/lib/lernsets.js) lists units, not words. So keep the headers alongside.
const UNITS = LEVELS.flatMap((level) =>
  (FILES[level].units ?? []).map((u) => ({
    id: u.id,
    title: u.title ?? null,
    topics: u.topics ?? [],
    level: FILES[level].level,
    words: (u.words ?? []).length,
  }))
);

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------

function toArray(value) {
  if (value == null) return null;
  return Array.isArray(value) ? value : [value];
}

/**
 * The one selector everything else is built on.
 *
 * @param {object} [opts]
 * @param {string|string[]} [opts.level]  "A1" or ["A1","A2"]
 * @param {string|string[]} [opts.topic]  topic slug(s) from the §4 taxonomy
 * @param {string|string[]} [opts.pos]    "noun" | "verb" | "adj" | …
 * @param {string|string[]} [opts.unit]   unit id, e.g. "a1-04"
 * @param {string|string[]} [opts.has]    require these fields to be present and non-null
 * @param {number}          [opts.limit]
 */
function select(opts = {}) {
  const levels = toArray(opts.level);
  const topics = toArray(opts.topic);
  const pos = toArray(opts.pos);
  const units = toArray(opts.unit);
  const has = toArray(opts.has);

  let rows = ENTRIES;
  if (levels) rows = rows.filter((e) => levels.includes(e.level));
  if (pos) rows = rows.filter((e) => pos.includes(e.pos));
  if (units) rows = rows.filter((e) => units.includes(e.unit));
  if (topics) rows = rows.filter((e) => e.topics.some((t) => topics.includes(t)));
  if (has) rows = rows.filter((e) => has.every((f) => e[f] != null));
  return opts.limit ? rows.slice(0, opts.limit) : rows;
}

const all = () => ENTRIES;
const nouns = (opts = {}) => select({ ...opts, pos: "noun" });
const verbs = (opts = {}) => select({ ...opts, pos: "verb" });
const adjectives = (opts = {}) => select({ ...opts, pos: "adj" });
const byTopic = (level, topic) => select({ level, topic });
const byUnit = (unit) => select({ unit });
const byId = (id) => ENTRIES.find((e) => e.id === id) ?? null;

/** Unit headers `{ id, title, topics, level, words }`, in file order. */
function units(opts = {}) {
  const levels = toArray(opts.level);
  return levels ? UNITS.filter((u) => levels.includes(u.level)) : UNITS;
}
const unitById = (id) => UNITS.find((u) => u.id === id) ?? null;

/** Per-level totals for the hub — derived, never hand-typed. */
function counts() {
  const out = {};
  for (const level of LEVELS) {
    const rows = select({ level });
    out[level] = {
      words: rows.length,
      nouns: rows.filter((e) => e.pos === "noun").length,
      verbs: rows.filter((e) => e.pos === "verb").length,
      units: new Set(rows.map((e) => e.unit)).size,
    };
  }
  out.total = ENTRIES.length;
  return out;
}

// ---------------------------------------------------------------------------
// Back-compat adapters — emit the exact shapes the existing trainers already consume,
// so a page swaps its import and changes nothing else.
// ---------------------------------------------------------------------------

/** Shape of src/data/artikel.json: `{ word, gender }`. */
const asArtikelRows = (opts = {}) =>
  nouns({ ...opts, has: "gender" }).map((n) => ({ word: n.lemma, gender: n.gender }));

/**
 * Which of TRANSLATION_LANGS every one of these rows can be quizzed in.
 *
 * `every`, not `some`, and that is the whole point: the trainer renders one tab per
 * language, and a tab that resolves to "Übersetzung folgt" partway through the deck is a
 * promise the content did not keep. So a language appears only once the deck is complete
 * in it — which also makes a half-finished translation pass invisible instead of broken.
 */
function langsIn(rows) {
  if (!rows.length) return ["en"];
  return TRANSLATION_LANGS.filter((lang) => rows.every((r) => r[lang] != null));
}

/** The same question asked of cards rather than lexicon rows — what a page has in hand. */
function langsOf(cards) {
  if (!cards.length) return ["en"];
  return CARD_LANGS.filter((lang) => cards.every((c) => c.translations?.[lang]));
}

/** What a flashcard can be quizzed against: the translations, then the German hints. */
const CARD_LANGS = [...TRANSLATION_LANGS, "de"];

/** Shape of src/data/wortschatz.json: `{ front, note, translations }`. */
const toCard = (e) => {
  const translations = {};
  for (const lang of TRANSLATION_LANGS) if (e[lang] != null) translations[lang] = e[lang];
  if (e.deHint) translations.de = e.deHint;
  return {
    // The stable lexicon id: what the spaced-repetition state is keyed on (src/lib/srs.js).
    id: e.id,
    front: e.lemma,
    note: e.note ?? e.example ?? "",
    translations,
    // Word class and example for the strip under the flashcard. `pos` settles the prompt
    // an English front leaves open ("help": helfen or die Hilfe?); the example shows the
    // word at work once the German side is up.
    ...(e.pos ? { pos: e.pos } : {}),
    ...(e.example ? { example: e.example } : {}),
    // "trennbares Verb" on the class chip: the prefix leaves the verb in the sentence.
    ...(e.separable ? { separable: true } : {}),
    // The verb's forms („tanzt, tanzte, getanzt“): the example sentence under an unflipped
    // card blanks the word out, and „getanzt“ is only found through them (exampleGap.js).
    ...(e.pos === "verb" && e.forms?.length ? { forms: e.forms } : {}),
    // „oder auch: der Müll“ under the word (a `syn` list), and a second article where both
    // are in use („das Pfand, auch: der Pfand“ — `genderAlt` in the lexicon).
    ...(e.syn?.length ? { syn: e.syn } : {}),
    ...(e.genderAlt ? { genderAlt: e.genderAlt } : {}),
    ...(e.deHint && e.deFill && e.deHint.includes("…") ? { deFill: e.deFill } : {}),
    // A German noun without its article is half a word: "Name" is not learnable, "der
    // Name" is. The lexicon has carried `gender` and `plural` all along — 2 577 of the
    // 2 594 nouns — and only the card dropped them, which is why the audio already said "der
    // Name" while the card showed "Name".
    //
    // They stay two fields rather than one string: the Wortliste sorts on `front` and
    // would otherwise file every noun under d, and the test checks against it. The
    // renderers compose them.
    //
    // A Pluraletantum (Eltern, Ferien, Möbel) has no gender of its own and takes the
    // plural article, which is what a dictionary prints: "die Eltern".
    ...(e.pos === "noun"
      ? {
          // The course's rule (its src/lib/lexicon.js): a plural-only noun may show its plural article.
          gender: o.cardGender(e),
          plural: e.plural ?? null,
          pluralOnly: !!e.pluralOnly,
          // The plural article where the card's article alone can't tell (el agua → las aguas).
          ...(o.cardNounExtra ? o.cardNounExtra(e) : {}),
        }
      : {}),
    // Only the words that actually have a file. A deck is partly voiced for as long as
    // the generator has been run over part of the lexicon, and a play button that 404s
    // is worse than no play button — so the card carries the source or carries nothing,
    // and every renderer keys off its presence.
    ...(e.audio ? { audioSrc: `/audio/wortschatz/${e.audio}.mp3`, spoken: spokenForm(e) } : {}),
    // A picture for concrete words (src/data/wort-bilder.json, OpenMoji). The trainer shows
    // it on the German side of the card — "Auf Deutsch" and "Alle Sprachen" — so a word can
    // be understood without any one shared language.
    ...(wortBild(e.id) ? { img: wortBild(e.id) } : {}),
  };
};
const asVokabelCards = (opts = {}) => select({ ...opts, has: "en" }).map(toCard);

/** The same shape for rows a caller has already selected some other way — the frequency
 *  cohorts in lernsets.js pick their words by rank, which `select` has no filter for. One
 *  mapping, so a deck built by query and a deck built by rank can never drift apart. */
const toVokabelCards = (rows) => rows.filter((e) => e.en != null).map(toCard);

/** Shape consumed by src/lib/pronunciation.js via aussprache.astro. The files are the
 *  ones scripts/generate-wortschatz-audio.mjs writes, so every word it voices shows up on
 *  the Aussprache page without further wiring. */
const asAudioItems = (opts = {}) =>
  select({ ...opts, has: "audio" }).map((e) => ({
    text: spokenForm(e),
    audioSrc: `/audio/wortschatz/${e.audio}.mp3`,
    note: [e.ipa ? `/${e.ipa}/` : "", e.example ?? ""].filter(Boolean).join(" · "),
    // The page looks for its recording (scripts/generate-satz-audio.mjs) — "Im Satz hören".
    example: e.example ?? "",
    translations: Object.fromEntries(TRANSLATION_LANGS.filter((l) => e[l]).map((l) => [l, e[l]])),
  }));

return {
  LEVELS, LEVEL_NAMES, TRANSLATION_LANGS, CARD_LANGS,
  select, all, nouns, verbs, adjectives, byTopic, byUnit, byId, units, unitById, counts,
  asArtikelRows, langsIn, langsOf, asVokabelCards, toVokabelCards, asAudioItems,
};
}
