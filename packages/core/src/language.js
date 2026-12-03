// @ts-check
/* The language-plugin contract (docs/shared-engine/PLAN.md §2, item extract-language-plugins).
 *
 * The engine is the same for every course; what a language does differently lives in nine
 * plugins, one file each in `apps/<course>/src/course/<kind>.js`:
 *
 *   articles      the article / gender rules of a noun (spoken form, plural article, drills)
 *   answer        when a typed or picked answer counts (normalisation, polite forms, accents)
 *   typography    how tiles are joined into a sentence (spacing before ? ! : ;, ¿ ¡)
 *   audioSlug     the letter map that turns a word into an audio file name
 *   conjugation   persons and verb-form builders of the verb tables and the trainer
 *   pronunciation question words that decide a sentence's melody; the drill error patterns, the
 *                 sound tips, word alignment and the article-less word of the pronunciation pages
 *   writing       the writing check's own rules and its LanguageTool language
 *   grammar       grammar-workspace pieces: distance fold, clause swap, article colour
 *   gap           the example-gap matcher (which token of an example sentence is the word)
 *
 * Each plugin file is plain JS (no Vite or Astro imports, so Node scripts load it too) and
 * default-exports `definePlugin(kind, { … })`. Each course's file was built from that course's
 * own code as it was before this item, unchanged, so nothing behaves differently; language
 * logic that a course carried over from the German or Spanish original is kept as it was (and
 * listed in the item report), not fixed here.
 *
 * The defaults below are what a NEW course gets for a member it does not set: neutral, never
 * wrong, usually "does nothing". None of the five courses relies on a default for a member its
 * old code had.
 *
 * Engine factories over the plugins (applied by the app's stubs, so Node scripts keep their
 * imports): createAnswerMatch (src/lib/answerMatch.js), createAudioSlug (src/lib/audioSlug.js),
 * createExampleGap (src/lib/exampleGap.js), melodyTypeOf (src/lib/satzmelodie.js). */

/** @typedef {Record<string, any>} Entry  a lexicon entry or card ({ lemma | front, gender, genus, pluralOnly, plural, pos … }) */

/**
 * @typedef {object} ArticlesPlugin
 * @property {readonly string[]} list            every value a noun's `gender` field may hold ("el", "la", "el/la")
 * @property {(e: Entry) => string} spokenForm   what the voice says for a lexicon entry (a noun with its article)
 * @property {(e: Entry) => string | null} pluralArticle  the plural article of a noun (lexicon / cards), null = none
 * @property {(e: Entry) => boolean} isDrillNoun may a gender drill ask this noun
 * @property {(e: Entry) => string | null} drillPluralArticle  the plural article as the drills and games name it
 * @property {ReadonlySet<string>} drillAmbiguous  lemmas a drill never asks (either gender, or meaning changes)
 * @property {(e: Entry) => string} [withArticle]  the noun written with its article (FR)
 * @property {(e: Entry) => string | null} [genderOf]  "m" | "f" | "mf" (FR)
 * @property {(e: Entry) => string} [indefinite]  the indefinite article (FR)
 * @property {(e: Entry) => string[]} [validate]  the article problems of one lexicon entry, as messages (FR)
 * @property {(e: Entry) => ({ kind: string, options: string[], answer: string } | null)} [drillChoice]  how a drill asks the noun (FR)
 */

/**
 * @typedef {object} AnswerPlugin
 * @property {(s: unknown) => string} normalize  the form two answers are compared in
 * @property {RegExp | null} polite  words whose case is their meaning (Sie/sie, Lei/lei): never folded; null = none
 * @property {((s: unknown) => string) | null} withoutAccents  the answer with its accents removed, for the
 *   "only the accent is wrong" note; null = the course has no such note
 */

/**
 * @typedef {object} TypographyPlugin
 * @property {(words: string[]) => string} joinWords  sentence tiles joined into the written sentence
 */

/**
 * @typedef {object} AudioSlugPlugin
 * @property {Readonly<Record<string, string>>} letterMap  letters transliterated before a slug is made (ñ → ny);
 *   every other non-[a-z0-9] character becomes "-". Changing it renames audio files: never edit it for a live course.
 * @property {Readonly<Record<string, string>>} drillLetters  the pronunciation drills' own letter map
 *   (createDrillAudio in @icanspeak/learn/drillAudio.js), applied after lower-casing; accents stay apart (é → e1)
 * @property {RegExp} drillCapital  a drill text it matches is a capitalised word: its file gets "-c"
 */

/**
 * @typedef {object} ConjugationPlugin
 * @property {readonly string[]} persons  the six persons of a verb table
 * @property {((inf: string) => string[]) | null} regularPraes  present forms of a regular verb
 * @property {((inf: string) => string[]) | null} regularPraet  past (preterite) forms of a regular verb
 * @property {((inf: string) => string) | null} regularP2       past participle of a regular verb
 * @property {((file: any) => any[]) | null} buildAll  every verb of src/data/verbtabellen.json to its table rows (not EN)
 * @property {object | null} trainer  the typed conjugation trainer's verb engine (@icanspeak/learn/conjugation/*):
 *   { lang, speech, keys, persons, gridRows, tenses, buildVerbs, formsOf, slotsOf, slotWeight, check, why,
 *   cardTable, answerText }; null = the course has no typed trainer (EN: src/course/conjugationTrainer.js)
 */

/**
 * @typedef {object} PronunciationPlugin
 * @property {RegExp} questionWords  a question's first word that makes it a question-word question (voice falls)
 * @property {RegExp | null} questionPrepositions  a first word that may come before the question word (¿De dónde …?)
 * @property {RegExp} wordSplit  how the first words of a sentence are split off
 *   (extract-pronunciation, read by @icanspeak/learn ausspracheCheck*, ausspracheFuerDich, aussprachePatterns,
 *   AusspracheRegeln; each course's code moved unchanged:)
 * @property {(w: string) => string} alignNorm  a word as the scored words are lined up with the sentence
 * @property {RegExp} alignPunct  punctuation stripped from a shown word (global)
 * @property {(text: string) => string} bareWord  a lexicon text without its article, to find its recording
 * @property {Record<string, any>} drillPatterns  drill id → error pattern (src/course/pronunciationPatterns.ts)
 * @property {(input: any, opts?: any) => any[]} detectPatterns  the findings of one scored take
 * @property {readonly any[]} sounds  the sound tips ({ id, label, test, tip })
 * @property {(word: string, focus?: string[]) => ({ sound: string | null, label: string | null, text: string })} tipFor
 *   the tip for the word the learner scored worst on
 * @property {(id: string) => string} soundLabel  a focus sound's chip label
 */

/**
 * @typedef {object} WritingPlugin
 * @property {string | null} languageTool  LanguageTool's language code; null = no LanguageTool
 * @property {(text: string, task?: any) => any[]} ownRules  the course's own writing checks, as findings
 * @property {(task: any) => ({ min: number, max: number } | null)} wordRange  "(30–40 words)" in a task's situation
 */

/**
 * @typedef {object} GrammarPlugin
 * @property {(w: unknown) => string} foldForDistance  a word folded for the near-miss choices (edit distance)
 * @property {ReadonlySet<string>} subordinators  conjunctions that open a clause the clause swap may move
 * @property {ReadonlySet<string>} pronouns  subject pronouns the clause swap needs
 * @property {(w: string) => string} lowerWord  a sentence-initial word moved inside the sentence
 * @property {(words: string[], hint: string | undefined, bare: (w: string) => string) => string[] | null} swapClauses
 *   the build-a-sentence task's second right order (main and subordinate clause swapped), or null
 * @property {(q: any) => string} articleColour  the colour class (akk-art--<x>) of an article answer, "" for none
 * @property {string} articleLang  the lang attribute of that article
 */

/**
 * @typedef {object} GapPlugin
 * @property {(card: Entry) => (token: string) => boolean} matcher  is this token of the example sentence the card's word
 */

const lower = (s) => String(s ?? "").trim().toLowerCase();
const textOf = (e) => String(e?.lemma ?? e?.front ?? e?.word ?? "");
const never = /(?!)/;

/** The defaults per kind (see the header: for a new course, never relied on by the five). */
export const DEFAULTS = Object.freeze({
  articles: {
    list: [],
    spokenForm: textOf,
    pluralArticle: () => null,
    isDrillNoun: () => false,
    drillPluralArticle: () => null,
    drillAmbiguous: new Set(),
  },
  answer: { normalize: lower, polite: null, withoutAccents: null },
  typography: { joinWords: (words) => words.join(" ").replace(/\s+([.,!?;:])/g, "$1") },
  audioSlug: { letterMap: {}, drillLetters: {}, drillCapital: /^[A-Z]/ },
  conjugation: { persons: [], regularPraes: null, regularPraet: null, regularP2: null, buildAll: null, trainer: null },
  pronunciation: {
    questionWords: never, questionPrepositions: null, wordSplit: /\s+/,
    alignNorm: (w) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""),
    alignPunct: /[.,!?;:¿¡„“"«»…]/g,
    bareWord: lower,
    drillPatterns: {},
    detectPatterns: () => [],
    sounds: [],
    tipFor: () => ({ sound: null, label: null, text: "Listen to the word again and repeat it slowly, one syllable at a time. Then say the whole sentence at normal speed." }),
    soundLabel: (id) => id,
  },
  writing: {
    languageTool: null,
    ownRules: () => [],
    wordRange: (task) => {
      const m = (task?.situation ?? "").match(/(\d+)\s*[–-]\s*(\d+)\s*words/);
      return m ? { min: +m[1], max: +m[2] } : null;
    },
  },
  grammar: {
    foldForDistance: lower,
    subordinators: new Set(),
    pronouns: new Set(),
    lowerWord: (w) => w[0].toLowerCase() + w.slice(1),
    swapClauses: () => null,
    articleColour: () => "",
    articleLang: "",
  },
  gap: {
    matcher: (card) => {
      const words = new Set([card?.front, card?.plural, ...(card?.forms ?? [])].filter(Boolean).map(lower));
      return (tok) => words.has(lower(tok).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""));
    },
  },
});

export const KINDS = Object.freeze(Object.keys(DEFAULTS));

/* What each member must be: "fn", "fn?" (function or null), "re", "re?", "set", "list", "map",
 * "str", "str?". Members not listed here (the optional FR article helpers) must be functions. */
const SHAPE = {
  articles: { list: "list", spokenForm: "fn", pluralArticle: "fn", isDrillNoun: "fn", drillPluralArticle: "fn", drillAmbiguous: "set" },
  answer: { normalize: "fn", polite: "re?", withoutAccents: "fn?" },
  typography: { joinWords: "fn" },
  audioSlug: { letterMap: "map", drillLetters: "map", drillCapital: "re" },
  conjugation: { persons: "list", regularPraes: "fn?", regularPraet: "fn?", regularP2: "fn?", buildAll: "fn?", trainer: "obj?" },
  pronunciation: {
    questionWords: "re", questionPrepositions: "re?", wordSplit: "re",
    alignNorm: "fn", alignPunct: "re", bareWord: "fn", drillPatterns: "obj", detectPatterns: "fn", sounds: "list", tipFor: "fn", soundLabel: "fn",
  },
  writing: { languageTool: "str?", ownRules: "fn", wordRange: "fn" },
  grammar: { foldForDistance: "fn", subordinators: "set", pronouns: "set", lowerWord: "fn", swapClauses: "fn", articleColour: "fn", articleLang: "str" },
  gap: { matcher: "fn" },
};
const IS = {
  fn: (v) => typeof v === "function",
  re: (v) => v instanceof RegExp,
  set: (v) => v instanceof Set,
  list: (v) => Array.isArray(v),
  map: (v) => v != null && typeof v === "object" && !Array.isArray(v) && Object.values(v).every((x) => typeof x === "string"),
  str: (v) => typeof v === "string",
  obj: (v) => v != null && typeof v === "object" && !Array.isArray(v),
};

/**
 * One course's plugin of one kind: its members over the defaults, shape-checked and frozen.
 * Throws on an unknown kind or a malformed member, so a broken plugin stops the build.
 * @template {keyof typeof DEFAULTS} K
 * @param {K} kind
 * @param {Record<string, any>} impl
 */
export function definePlugin(kind, impl) {
  if (!(kind in DEFAULTS)) throw new Error(`language plugin: unknown kind "${kind}" (one of ${KINDS.join(", ")})`);
  const plugin = { ...DEFAULTS[kind], ...impl };
  const problems = [];
  for (const [key, value] of Object.entries(plugin)) {
    const want = SHAPE[kind][key] ?? "fn";
    const optional = want.endsWith("?");
    const test = IS[optional ? want.slice(0, -1) : want];
    if (!(optional && value === null) && !test(value)) problems.push(`${key}: expected ${want}`);
  }
  if (problems.length) throw new Error(`language plugin "${kind}" invalid:\n  ${problems.join("\n  ")}`);
  return Object.freeze(Object.defineProperty(plugin, "kind", { value: kind, enumerable: false }));
}

/* ------------------------------------------------------------------------------------------
 * Engine factories. Each reproduces the five copies the course apps had: their code was the
 * same apart from the values that are now plugin members.
 * ---------------------------------------------------------------------------------------- */

/**
 * When does a learner's pick count as the answer? (src/lib/answerMatch.js; shared by the grammar
 * workspaces and scripts/check-pillen.mjs, so both always judge the same way.)
 * @param {AnswerPlugin} answer
 */
export function createAnswerMatch(answer) {
  const { normalize, polite, withoutAccents } = answer;
  const politeClash = (a, value) => {
    if (!polite) return false;
    const x = String(a).trim();
    const y = String(value || "").trim();
    return x !== y && polite.test(x);
  };
  /** An answer may be a single string or an array of accepted strings (the first is the model answer). */
  function accepts(a, value) {
    const list = Array.isArray(a) ? a : [a];
    return list.some((x) => normalize(x) === normalize(value) && !politeClash(x, value));
  }
  /** Whether a wrong answer differs from a right one ONLY in its accents ("check the accent"). */
  function accentOnly(a, value) {
    if (!withoutAccents) return false;
    if (!String(value || "").trim() || accepts(a, value)) return false;
    const list = Array.isArray(a) ? a : [a];
    return list.some((x) => withoutAccents(x) === withoutAccents(value));
  }
  /** One pill per word ("Est" and "est" are the same answer); keeps the lower-case form when both
   *  occur. Polite forms stay apart, as in `accepts`. */
  function distinctOptions(options) {
    const byKey = new Map();
    for (const o of options) {
      const key = polite && polite.test(String(o).trim()) ? `=${String(o).trim()}` : normalize(o);
      const had = byKey.get(key);
      if (had === undefined || (had !== had.toLowerCase() && o === o.toLowerCase())) byKey.set(key, o);
    }
    return [...byKey.values()];
  }
  return { normalize, accepts, accentOnly, distinctOptions };
}

/**
 * Audio file names (src/lib/audioSlug.js): used by the audio generators and by the pages that
 * look the files up, so both must build the same name.
 * @param {AudioSlugPlugin} audioSlug
 */
export function createAudioSlug(audioSlug) {
  const map = audioSlug.letterMap;
  const keys = Object.keys(map);
  const letters = keys.length ? new RegExp(`[${keys.join("")}]`, "g") : null;
  function slugify(text) {
    const transliterated = letters ? text.replace(letters, (ch) => map[ch]) : text;
    return transliterated
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }
  /** A sentence's file name: its slug, cut to 70 characters, plus a short hash of the full text
   *  (two long sentences that start alike must not share a file). */
  function satzSlug(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return `${slugify(text).slice(0, 70).replace(/-+$/, "")}-${(h >>> 0).toString(36).slice(0, 5)}`;
  }
  /** A gap sentence solved: "… dir bitte die Jacke an!" + "Zieh". The script that voices it and the
   *  page that finds the file must build the same text. A gap right before the full stop leaves
   *  no space behind. */
  function solvedHint(hint, fill) {
    const at = hint.indexOf("…");
    if (at < 0 || !fill) return null;
    return hint.slice(0, at) + fill + hint.slice(at + 1).replace(/^ (?=[.!?])/, "");
  }
  return { satzSlug, slugify, solvedHint };
}

/**
 * The flashcard's example sentence with the word blanked out (src/lib/exampleGap.js; shared by
 * the trainer and scripts/check-karten.mjs).
 * @param {GapPlugin} gap
 */
export function createExampleGap(gap) {
  /** The example split into tokens (whitespace kept), each marked whether it is the word. `hit`
   *  is false when the word is nowhere in the sentence. */
  function gapTokens(card) {
    if (!card.example) return { hit: false, tokens: [] };
    const isWord = gap.matcher(card);
    const tokens = card.example.split(/(\s+)/).map((text) => ({ text, gap: /\S/.test(text) && isWord(text) }));
    return { hit: tokens.some((t) => t.gap), tokens };
  }
  return { gapTokens };
}

/**
 * A sentence's melody type (src/lib/satzmelodie.js): "ja-nein" (voice goes up), "w-frage" and
 * "aussage" (voice goes down).
 * @param {string} text
 * @param {PronunciationPlugin} p
 */
export function melodyTypeOf(text, p) {
  const t = text.trim();
  if (!t.endsWith("?")) return "aussage";
  const [first, second] = t.split(p.wordSplit).map((w) => w.replace(/[^\p{L}]/gu, ""));
  return p.questionWords.test(first) || (p.questionPrepositions?.test(first) && p.questionWords.test(second ?? "")) ? "w-frage" : "ja-nein";
}
