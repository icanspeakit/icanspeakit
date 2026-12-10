// Every learner language the site knows, in one place (SPRACHEN-NESTED-TIERED-PROMPT.md).
// The registry below is this course's data; the helpers (langsFor …) are the shared engine's
// (@icanspeak/core/languages.js, where SURFACES and GATES are documented).
//
// Before this file the list was copied about twelve times — the UI menu, the flashcard tabs,
// the help texts, the legal pages, the worksheets, the Berufe and Fahrschul decks, the live
// quiz, the printable games — and adding one language meant finding all of them. Now each of
// those derives its list from here with `langsFor(surface)` and keeps its old export name.
//
// A language is offered on a surface only when its entry names that surface. `status` says
// whether the translation there is a machine draft or has been read by a native speaker.
//
// Plain ESM with a JSON import, like lexicon.js: the pages, the client bundles and the Node
// scripts (scripts/check-*.mjs, scripts/lang-coverage.mjs) all load it.
// Coverage per language and surface (% of the base keys), written by `pnpm lang:coverage`.
// Commit the file with every translation batch: the `ui` gate below reads it.
import coverage from "../../docs/lang-coverage.json" with { type: "json" };
import course from "../course/config.js";
import { createLanguages } from "@icanspeak/core/languages.js";

// A language added from here on starts as { status: "draft" } until a native speaker has
// read it. A flashcard language can carry `fetch: true` to load its glosses on demand.
const reviewed = { status: "reviewed" };
const draft = { status: "draft" };
// Translated but held back: the file exists and the checks measure it, but no surface offers it
// until a native speaker has read it and it moves to draft or reviewed (passesGate below).
const review = { status: "review" };

/* Order is the order lists come out in: English first, Ukrainian before Russian (Ukrainian
   learners are not sent to Russian). A surface whose list has always had a different order
   carries `order` on its entry, so nothing a learner sees moves in this tier.
   `region` is the group in „Alle Sprachen": europa · nahost · afrika · asien · amerika.
   `word` is "language" in that language: the header button's name adds it for a visitor
   whose browser asks for that language, so the button is findable without reading German.
   `script` (ISO 15924) picks the Noto face src/lib/scriptFonts.js loads once the language
   is chosen; `fontFamily` is the stack for text in it ("DA Script" is that face).
   `hreflang` and `urlPrefix` (SPRACHEN-REICHWEITE-TIERED-PROMPT.md): the languages whose
   entry pages get their own URL, /<urlPrefix>/…, server-rendered in that language and linked
   with <link rel="alternate" hreflang>. The others are switched in the browser only. */
export const LANGUAGE_REGISTRY = [
  {
    code: "en", native: "English", de: "Englisch", en: "English", word: "Language",
    dir: "ltr", script: "Latn", region: "europa", fontFamily: null,
    // The source language: the interface and every text exist in English first.
    surfaces: { ui: { ...reviewed, order: 0 }, cards: reviewed, help: reviewed, legal: { ...reviewed, order: 0 }, sheets: reviewed, berufe: reviewed },
  },
  {
    code: "de", native: "Deutsch", de: "Deutsch", en: "German", word: "Sprache",
    dir: "ltr", script: "Latn", region: "europa", fontFamily: null, hreflang: "de", urlPrefix: "de",
    // Named only where German text exists (docs/content-plan.md §10.4). Help texts and the
    // profession decks fall back to English; the legal pages are German already.
    // `fetch` keeps `de` out of the surfaces that inline glosses (live quiz, printable games):
    // there, `de` on a question or option still means the French being learnt.
    surfaces: { ui: draft, cards: { ...draft, fetch: true } },
  },
  {
    code: "fr", native: "Français", de: "Französisch", en: "French", word: "Langue",
    dir: "ltr", script: "Latn", region: "europa", fontFamily: null,
    // The course's own language as an interface language (2026-11-14): the fallback for a first
    // visit whose browser asks for none of the others (COURSE_LANG below), and a choice in the
    // menu for teachers and learners who want the interface in French. UI only: no entry page
    // (no urlPrefix), no cards (the cards are the French being learnt).
    // Under review since 2026-11-15: the draft has strings written for English speakers (false
    // friends, sound comparisons) that read oddly in French; not offered until they are reworked.
    surfaces: { ui: draft },
  },
  {
    code: "es", native: "Español", de: "Spanisch", en: "Spanish", word: "Idioma",
    dir: "ltr", script: "Latn", region: "europa", fontFamily: null, hreflang: "es", urlPrefix: "es",
    // Spanish of Spain, tú (docs/content-plan.md §10.4). Same shape as German: named only where
    // Spanish text exists (public/i18n/es.json, the lexicon and Redemittel sidecars). Help texts,
    // the legal pages and the profession decks fall back to English: the old `es` blocks in
    // src/data/uebersetzungen/ come from the Spanish course and aren't used.
    surfaces: { ui: draft, cards: { ...draft, fetch: true } },
  },
  {
    code: "pt", native: "Português", de: "Portugiesisch", en: "Portuguese", word: "Idioma",
    dir: "ltr", script: "Latn", region: "europa", fontFamily: null, hreflang: "pt-BR", urlPrefix: "pt",
    // Brazilian Portuguese: the code and URL say pt, <html lang> and hreflang say pt-BR. Same
    // shape as German and French. Help texts, the legal pages and the profession decks fall
    // back to English (the old pt blocks in src/data/uebersetzungen/ aren't used).
    surfaces: { ui: draft, cards: { ...draft, fetch: true } },
  },
  {
    code: "it", native: "Italiano", de: "Italienisch", en: "Italian", word: "Lingua",
    dir: "ltr", script: "Latn", region: "europa", fontFamily: null, hreflang: "it", urlPrefix: "it",
    // Same shape as German, Spanish and Portuguese. Help texts, the legal pages and the profession
    // decks fall back to English.
    surfaces: { ui: draft, cards: { ...draft, fetch: true } },
  },
  // Russian UI (ui-lang-ru): machine draft, ты-form, not yet read by a native speaker. Same gating as the
  // others. Counts are phrased so the noun never depends on the number (docs/russian-ui-plan.md §5).
  {
    code: "ru", native: "Русский", de: "Russisch", en: "Russian", word: "Язык",
    dir: "ltr", script: "Cyrl", region: "europa", fontFamily: null, hreflang: "ru", urlPrefix: "ru",
    surfaces: { ui: draft },
  },
  // Entry-only languages (ar, id, vi, hi, tr, uk): no interface language, no picker entry. Only the
  // server-rendered download page /<code>/downloads exists, from a partial dictionary
  // public/i18n/entry/<code>.json (see downloadLanguages in packages/core/src/languages.js). Machine
  // draft, not read by a native speaker.
  {
    code: "ar", native: "العربية", de: "Arabisch", en: "Arabic", word: "اللغة",
    dir: "rtl", script: "Arab", region: "nahost", fontFamily: null,
    hreflang: "ar", urlPrefix: "ar", entryOnly: true,
    surfaces: {},
  },
  {
    code: "id", native: "Bahasa Indonesia", de: "Indonesisch", en: "Indonesian", word: "Bahasa",
    dir: "ltr", script: "Latn", region: "asien", fontFamily: null,
    hreflang: "id", urlPrefix: "id", entryOnly: true,
    surfaces: {},
  },
  {
    code: "vi", native: "Tiếng Việt", de: "Vietnamesisch", en: "Vietnamese", word: "Ngôn ngữ",
    dir: "ltr", script: "Latn", region: "asien", fontFamily: null,
    hreflang: "vi", urlPrefix: "vi", entryOnly: true,
    surfaces: {},
  },
  {
    code: "hi", native: "हिन्दी", de: "Hindi", en: "Hindi", word: "भाषा",
    dir: "ltr", script: "Deva", region: "asien", fontFamily: null,
    hreflang: "hi", urlPrefix: "hi", entryOnly: true,
    surfaces: {},
  },
  {
    code: "tr", native: "Türkçe", de: "Türkisch", en: "Turkish", word: "Dil",
    dir: "ltr", script: "Latn", region: "europa", fontFamily: null,
    hreflang: "tr", urlPrefix: "tr", entryOnly: true,
    surfaces: {},
  },
  {
    code: "uk", native: "Українська", de: "Ukrainisch", en: "Ukrainian", word: "Мова",
    dir: "ltr", script: "Cyrl", region: "europa", fontFamily: null,
    hreflang: "uk", urlPrefix: "uk", entryOnly: true,
    surfaces: {},
  },
  // To add a language: copy the entry above, set code/native/dir/script (and fontFamily for
  // non-Latin scripts, hreflang/urlPrefix for its own entry-page URLs), start every surface
  // as { status: "draft" }, and add public/i18n/<code>.json. RTL (dir: "rtl") is already
  // handled site-wide by postcss-rtlcss (astro.config.mjs) and src/lib/i18n.js.
];

/** The language this course teaches: the interface language of a first visit whose browser
 *  asks for no interface language the course has (Layout.astro, i18n.js getLang). From
 *  `courseLang` in src/course/config.js. */
// Only takes effect once that language is offered on the ui surface (not while under review).
export const COURSE_LANG = course.courseLang;

/* The helpers over the registry (shared engine, @icanspeak/core/languages.js): SURFACES, GATES,
 * BASE (the base language, uiBaseLang in src/course/config.js), languageOf, isRtl, coverageOf,
 * languagesFor, entryLanguages, htmlLang, langsFor. */
export const { SURFACES, GATES, BASE, languageOf, isRtl, coverageOf, languagesFor, entryLanguages, downloadLanguages, htmlLang, langsFor } =
  createLanguages({ registry: LANGUAGE_REGISTRY, coverage, base: course.uiBaseLang });
