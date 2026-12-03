// @ts-check
/* The per-course part of the live quiz (shared engine, docs/shared-engine/PLAN.md §2).
 * Each course app has `src/course/liveQuiz.js`, a plain-JS module with no imports beyond this
 * file, default-exporting `defineLiveQuiz({ … })`. It is plain so Node scripts can load it
 * (scripts/fetch-openmoji.mjs reaches it through src/lib/liveQuiz/names.js); the Vite-only
 * engine modules read it as `virtual:icanspeak/app/course/liveQuiz.js`.
 *
 * Keys:
 *   lang          the `lang` of the course's own text in the builder's lists (es, fr, pt-PT …)
 *   createPath    the quiz builder page (`sections.quizHost` + the course's "create" slug)
 *   emptySetHint  the article hint in the "no questions from this card set" message
 *   names         default nicknames: { adjectives, animals: [[noun, emoji]…], order }
 *                 order "noun-adj" ("Zorro valiente") or "adj-noun" ("Brave Fox", adjective
 *                 capitalised); the animal is the noun at the start resp. the end of a name
 *   wortfallenArticle  the article stripped from Wortfallen words in a chapter title
 *   verbItems(v, h)    the verb-table questions of one verb (chapters.js verbGroups): returns
 *                 an array of items (null entries are dropped). `h` = { q, g, PERSONS, verbs,
 *                 VERB_KEY }: q(prompt, right, wrong, kind, src) builds one item, `verbs` is the
 *                 course's src/lib/verbtabellen.js module (regularPraes, regularP2 …).
 *   refRow(file, r)    the questions of one row of a Nachschlagewerk list other than
 *                 verben-mit-praepositionen: `r` = { inf, forms, v, example, sec, i, mcq, src,
 *                 verbs }; returns an array of items, or null/[] to skip the row.
 *   prepRegex(prep)    optional: the regex that finds the preposition in an example sentence
 *                 (default: the preposition between non-letters, case-blind).
 *   legacy        switches that keep one course's earlier behaviour (fix = drop the switch):
 *     noBaseLinks       English: the sign-in links go to /anmelden (host: without the base path)
 *                       and /konto, `next` is the path without the base, the join URL / QR code,
 *                       the test-mode iframe and the recap pictures carry no base path, the
 *                       nicknames' avatar URLs come without the base (the player page adds it),
 *                       and the drawer's quiz button links the quiz without the base path
 *     navQuizPaths      French: the paths on which the drawer's quiz button stays hidden
 *                       (French still has the English /teachers/quiz and /game there)
 */

/**
 * @typedef {{
 *   lang: string,
 *   createPath: string,
 *   emptySetHint: string,
 *   names: { adjectives: string[], animals: [string, string][], order: "noun-adj" | "adj-noun" },
 *   wortfallenArticle: RegExp,
 *   verbItems: (v: any, h: any) => any[],
 *   refRow: (file: string, r: any) => any[] | null | undefined,
 *   prepRegex?: (prep: string) => RegExp,
 *   legacy: { noBaseLinks?: boolean, navQuizPaths?: string[] },
 * }} LiveQuizCourse
 */

/** Checks a course's live-quiz part and fills the defaults. @param {any} c @returns {LiveQuizCourse} */
export function defineLiveQuiz(c) {
  const problems = [];
  if (typeof c?.lang !== "string" || !c.lang) problems.push("lang");
  if (typeof c?.createPath !== "string" || !c.createPath.startsWith("/")) problems.push("createPath");
  if (typeof c?.emptySetHint !== "string") problems.push("emptySetHint");
  const n = c?.names;
  if (!Array.isArray(n?.adjectives) || !n.adjectives.length) problems.push("names.adjectives");
  if (!Array.isArray(n?.animals) || !n.animals.every((a) => Array.isArray(a) && a.length === 2)) problems.push("names.animals");
  if (n?.order !== "noun-adj" && n?.order !== "adj-noun") problems.push("names.order");
  if (typeof c?.verbItems !== "function") problems.push("verbItems");
  if (typeof c?.refRow !== "function") problems.push("refRow");
  if (problems.length) throw new Error(`defineLiveQuiz: missing or wrong ${problems.join(", ")}`);
  return {
    wortfallenArticle: /^(el|la) /,
    ...c,
    legacy: { ...(c.legacy ?? {}) },
  };
}
