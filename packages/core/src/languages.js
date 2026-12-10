// The learner-language registry engine (shared engine, docs/shared-engine/PLAN.md §2).
//
// Every learner language a course knows sits in one registry, and every list on the site (the UI
// menu, the flashcard tabs, the help texts, the legal pages, the worksheets, the Berufe decks, the
// live quiz, the printable games) derives from it with `langsFor(surface)`. The registry itself is
// course data: each course app keeps it in `src/lib/languages.js`, which applies createLanguages()
// to it and keeps the old export names, so pages, client bundles and Node scripts
// (scripts/check-*.mjs, scripts/lang-coverage.mjs) import that file unchanged.
//
// A language is offered on a surface only when its entry names that surface. `status` says
// whether the translation there is a machine draft ("draft"), has been read by a native speaker
// ("reviewed"), or is translated but held back until it has been read ("review": no surface
// offers it, the checks still measure it).
//
// Entry fields: `code`, `native`, `de`, `en`, `word` ("language" in that language), `dir`,
// `script` (ISO 15924, picks the Noto face scriptFonts.js loads), `region`, `fontFamily`,
// optional `hreflang` + `urlPrefix` (own entry-page URLs), `surfaces: { <surface>: { status,
// order?, fetch? } }`.

/** The surfaces a language can be offered on, and what each one is:
 *  ui            public/i18n/<code>.json — the interface and the header menu
 *  cards         lexicon glosses (src/content/lexicon/i18n/) — flashcards, live quiz, games
 *  help          help texts under the German (src/data/uebersetzungen/*, textHelp.js, grammarUi.js)
 *  legal         translations of the legal pages (src/data/uebersetzungen/rechtliches.json)
 *  sheets        meanings on the Wortschatz worksheets (src/lib/arbeitsblatt/wortschatz.js)
 *  berufe        the profession decks (src/data/berufe/*.json) */
export const SURFACES = ["ui", "cards", "help", "legal", "sheets", "berufe"];

/** Minimum coverage (% of the base keys or words) a language needs before `langsFor` offers
 *  it on a surface. Surfaces without a number here are gated elsewhere:
 *  cards / sheets  per deck by langsIn() in lexicon.js — a tab only when every card has it;
 *  help            per block: a help text only renders in a language that block carries.
 *                  The spec's page rule (100 % of a page's blocks) is reported by
 *                  `pnpm lang:coverage` but not yet enforced. */
export const GATES = { ui: 98 };

/**
 * The registry helpers of one course.
 * @param {{ registry: any[], coverage: { langs?: Record<string, Record<string, number>> }, base?: string }} opts
 *   registry: the course's LANGUAGE_REGISTRY, in list order; coverage: its docs/lang-coverage.json
 *   (written by `pnpm lang:coverage`); base: the base language (every key exists in it first).
 */
export function createLanguages({ registry, coverage, base = "en" }) {
  const LANGUAGE_REGISTRY = registry;
  const BASE = base;
  const BY_CODE = new Map(LANGUAGE_REGISTRY.map((l) => [l.code, l]));

  /** The registry entry for a code, or undefined. */
  const languageOf = (code) => BY_CODE.get(code);

  /** Right-to-left? Unknown codes are left-to-right. */
  const isRtl = (code) => BY_CODE.get(code)?.dir === "rtl";

  /** Coverage in % of one language on one surface, from docs/lang-coverage.json, or null when
   *  `pnpm lang:coverage` has not measured it. */
  const coverageOf = (code, surface) => coverage.langs?.[code]?.[surface] ?? null;

  function passesGate(lang, surface) {
    const gate = GATES[surface];
    if (lang.surfaces[surface]?.status === "review") return false;
    if (gate == null || lang.code === BASE) return true;
    const pct = coverageOf(lang.code, surface);
    return pct != null && pct >= gate;
  }

  /** The registry entries offered on `surface`, in that surface's order. `gated: false` also
   *  returns the ones registered there but below the gate (for the checks that measure them).
   *  `fetched: true` also returns the ones marked `fetch` (flashcard glosses loaded on demand,
   *  see src/lib/glossen.js). Off by default: everything that inlines glosses — the live quiz,
   *  the printable games, the worksheets, the downloads — keeps the languages it had. */
  function languagesFor(surface, { gated = true, fetched = false } = {}) {
    if (!SURFACES.includes(surface)) throw new Error(`languages.js: unknown surface "${surface}"`);
    return LANGUAGE_REGISTRY.map((l, i) => ({ l, i }))
      .filter(({ l }) => l.surfaces[surface] && (fetched || !l.surfaces[surface].fetch) && (!gated || passesGate(l, surface)))
      .sort((a, b) => (a.l.surfaces[surface].order ?? a.i) - (b.l.surfaces[surface].order ?? b.i))
      .map(({ l }) => l);
  }

  /** The languages with their own entry-page URLs (hreflang + urlPrefix), in registry order. */
  const entryLanguages = () => LANGUAGE_REGISTRY.filter((l) => l.urlPrefix && !l.entryOnly);

  /** Entry-only languages (ar, id, vi, hi, tr, uk …): no interface language, no picker entry, no
   *  full dictionary. They exist only as server-rendered copies of the download page
   *  (/<urlPrefix>/downloads), built from a partial dictionary public/i18n/entry/<code>.json laid
   *  over the base one (src/integrations/entry-pages.mjs). `entryOnly: true` in the registry. */
  const downloadLanguages = () => LANGUAGE_REGISTRY.filter((l) => l.urlPrefix);

  /** The `lang` attribute for a code: its hreflang where it has one (pt → pt-BR), else the code. */
  const htmlLang = (code) => BY_CODE.get(code)?.hreflang ?? code;

  /** The codes offered on `surface`, in that surface's order: `langsFor("cards")`. */
  const langsFor = (surface, opts) => languagesFor(surface, opts).map((l) => l.code);

  return { SURFACES, GATES, LANGUAGE_REGISTRY, BASE, languageOf, isRtl, coverageOf, languagesFor, entryLanguages, downloadLanguages, htmlLang, langsFor };
}
