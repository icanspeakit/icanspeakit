// The timetable's word list (port-stundenplan-words, from deutschacademy's
// /lehrkraefte/stundenplan and /wortschatz/woerter/<id>.json). Build time only.
//
// - planWordSets(): per CEFR level the course's Lernsets grouped by theme, exactly as the
//   vocabulary side nav groups them (LernsetPicker.astro, @icanspeak/learn/lernsets.js), so the
//   plan's word list can be one theme set. Titles in the UI's base language: the side nav
//   shows `ws.module.<id>` / `ws.set.<id>` from public/i18n/<base>.json over the lexicon's
//   own title, and so does this (the page is drawn by script, so it can't use data-i18n).
// - drawerLanguages(): the names for the drawer's translation picker, in registry order. The
//   fetched flashcard languages (glossen.js) are machine drafts: they go under "All languages".
// - setWordsRoute: the GET + getStaticPaths of each app's src/pages/lernset-woerter/[id].json.ts,
//   one small file per Lernset with its words (article, plural, word class, picture, every card
//   language including the fetched ones), so the page fetches only the set a teacher opens
//   instead of carrying the lexicon.
import { modules, lernsets, lernsetCards } from "@icanspeak/learn/lernsets.js";
import { FETCHED_GLOSS_LANGS, glossTable } from "@icanspeak/learn/glossen.js";
import { unitIcon } from "virtual:icanspeak/app/lib/unitIcon.js";
import { LANGUAGE_REGISTRY } from "virtual:icanspeak/app/lib/languages.js";
import baseDict from "virtual:icanspeak/app/../public/i18n/en.json";

/** Where the set files live in every course app (no base path): <SET_WORDS>/<id>.json. */
export const SET_WORDS = "/lernset-woerter";

const CEFR = ["A1", "A2", "B1", "B2", "C1", "C2"];
const label = (key, fallback) => baseDict[key] ?? fallback;

/** { A1: [{ id, title, sets: [{ id, title, icon, words }] }], … }: only sets with words. */
export function planWordSets() {
  return Object.fromEntries(CEFR.map((cefr) => [cefr,
    modules(cefr)
      .map((g) => ({
        id: g.id,
        title: label(`ws.module.${g.id}`, g.title),
        sets: g.sets.filter((x) => x.words > 0).map((x) => ({ id: x.id, title: label(`ws.set.${x.id}`, x.title), icon: unitIcon(x), words: x.words })),
      }))
      .filter((g) => g.sets.length)]));
}

/** [{ code, native, name, rtl, more }] for every registry language (the page shows the ones a set has). */
export function drawerLanguages() {
  return LANGUAGE_REGISTRY.map((l) => ({ code: l.code, native: l.native, name: l.en ?? l.native, rtl: l.dir === "rtl", more: FETCHED_GLOSS_LANGS.includes(l.code) }));
}

/** The words of one Lernset: one row per card. `de` on a card is the target-language hint
 *  (lexicon `deHint`), not a translation, so it stays out; a fetched German gloss comes in
 *  with the other fetched languages. */
export function setWords(id) {
  return lernsetCards(id).map((c) => ({
    lemma: c.front,
    ...(c.gender ? { article: c.gender } : {}),
    ...(c.plural ? { plural: c.plural } : {}),
    ...(c.pos ? { pos: c.pos } : {}),
    ...(c.img ? { img: c.img } : {}),
    translations: {
      ...Object.fromEntries(Object.entries(c.translations ?? {}).filter(([k, v]) => k !== "de" && v)),
      ...Object.fromEntries(FETCHED_GLOSS_LANGS.map((code) => [code, c.id ? glossTable(code)[c.id] : null]).filter(([, v]) => v)),
    },
  }));
}

export const setWordsRoute = {
  getStaticPaths: () => lernsets().filter((s) => s.words > 0).map((s) => ({ params: { id: s.id } })),
  GET: ({ params }) => new Response(JSON.stringify(setWords(params.id)), { headers: { "Content-Type": "application/json" } }),
};
