// @ts-check
/* The per-course part of the classroom tools: classes (klassen*), class tests (klassentest/*),
 * surveys (umfrage/*), the lesson mode (unterricht/*) and the timetable (stundenplan*)
 * (shared engine, docs/shared-engine/PLAN.md §2).
 * Each course app has `src/course/classroom.js`, a plain-JS module with no imports beyond this
 * file, default-exporting `defineClassroom({ … })`. The engine modules (all Vite-only) read it as
 * `virtual:icanspeak/app/course/classroom.js`. The section paths they share with other families
 * (account, join, survey, quizHost, vocabulary, progress, teacherLesson …) come from the
 * course's routes (`SECTION_PATHS`, src/course/routes.js); the keys here are the classroom pages
 * only this family links to.
 *
 * Keys:
 *   lang        the `lang` of the course's own text (test questions, written answers): es, fr, pt-PT …
 *   siteTitle   the site name after the dash in document titles ("icanspeak Spanish")
 *   paths       classroom pages, without the base path:
 *     classes        the teacher's classes            /profesores/clases
 *     klass          one class's dashboard            /profesores/clases/clase
 *     tests          the teacher's tests (also <tests>/fragen.json, <tests>/fertigkeiten.json)
 *     testResult     one test's results and QR code
 *     surveyResult   one survey's results and QR code
 *     teacherGames   the printable games (<teacherGames>/bingo?level=A1)
 *     partnerSheets  the partner worksheets
 *     speaking       the speaking exercises
 *     pronunciationCheck  the pronunciation check
 *     cardSet        the card-set game a "vs:" class task opens (<cardSet>?t=…)
 *     cardsLearn     a teacher's own card set as flashcards (<cardsLearn>?set=<id>); the timetable's word list
 *     cardsPhoto     own vocab from a photo, PDF or Word file (the timetable's "Own list" link)
 *     syllabus       the course plan (<syllabus>/<level id>)                  /programa
 *     worksheets     the worksheet overview                                   /profesores/fichas
 *     worksheetFolder  several grammar sheets in one PDF (<worksheetFolder>?g=a,b)
 *     surveys        the teacher's surveys                                    /profesores/encuestas
 *     explainGame    the printable "explain the word" game (<explainGame>?level=A1)
 *                    (the last five: the teacher signpost, components/LkWegweiser.astro)
 *   articleHint     how the plan names the articles to write down ("el or la", "a/an/some")
 *   einstieg        the Einstieg screens of the lesson mode, in the course language:
 *                   { bild: { fragen, redemittel }, wortigel: [...], wiederholung: [...] }
 *   wortfeldWort(t, lexikon)  one word of a Wortfeld (src/data/unterricht-wortschatz.json) →
 *                   { text, artikel, plural?, beispiel? }; `lexikon` maps A1 lemmas to entries
 *   plan        the timetable (stundenplan.js, stundenplanLinks.js):
 *     grammarRules   [[RegExp, [topic keys]]…]: grammar strings of the course plan → topics
 *     videoQuery(level, name)  the YouTube search for a grammar line's explainer videos
 *     examHref(text) an exam line of the plan → its practice page, or null
 *     objectPronouns the page of its own the plan links as topic `akkusativ`: { key, name, href, level }
 *     videos         per CEFR level the videos of Stunde 1's Einstieg: { A1: [{ name, href, ext }] … }
 *     wordsName(cefr), gameName(cefr)  the names of the level's word list and bingo links
 *   testPool    the class-test question pool (klassentest/pool.js):
 *     grammarWord    RegExp: one lower-case word of the closed set of grammar words
 *     grammarText(o) optional: the option text before it is split into words (default: lower case)
 *     fold(w)        a word folded for the look-alike ranking (accents off)
 *     collation      the locale for sorting options and topics ("es")
 *   legacy      switches that keep one course's earlier behaviour (fix = drop the switch):
 *     noBaseLinks    English: the join, test and survey links / QR codes and the URL the student
 *                    pages put in the address bar carry no base path; the result pages' topic,
 *                    worksheet and quiz links, the lesson mode's links, photos and navigation,
 *                    the class tasks' links and the lesson back-link go without the base; the
 *                    sign-in links go to <base>/anmelden with `next` = the path without the base,
 *                    and the "nobody joined yet" hint names /beitreten
 */

/**
 * @typedef {{
 *   lang: string,
 *   siteTitle: string,
 *   paths: Record<"classes"|"klass"|"tests"|"testResult"|"surveyResult"|"teacherGames"|"partnerSheets"|"speaking"|"pronunciationCheck"|"cardSet"|"cardsLearn"|"cardsPhoto"|"syllabus"|"worksheets"|"worksheetFolder"|"surveys"|"explainGame", string>,
 *   articleHint: string,
 *   einstieg: { bild: { fragen: string[], redemittel: string[] }, wortigel: string[], wiederholung: string[] },
 *   wortfeldWort: (t: string, lexikon: Map<string, any>) => { text: string, artikel: string | null, plural?: string | null, beispiel?: string | null },
 *   plan: {
 *     grammarRules: [RegExp, string[]][],
 *     videoQuery: (level: string, name: string) => string,
 *     examHref: (text: string) => string | null,
 *     objectPronouns: { key: string, name: string, href: string, level: string },
 *     videos: Record<string, { name: string, href: string, ext: true }[]>,
 *     wordsName: (cefr: string) => string,
 *     gameName: (cefr: string) => string,
 *   },
 *   testPool: { grammarWord: RegExp, grammarText: (o: string) => string, fold: (w: string) => string, collation: string },
 *   legacy: { noBaseLinks?: boolean },
 * }} ClassroomCourse
 */

const PATH_KEYS = ["classes", "klass", "tests", "testResult", "surveyResult", "teacherGames", "partnerSheets", "speaking", "pronunciationCheck", "cardSet", "cardsLearn", "cardsPhoto",
  "syllabus", "worksheets", "worksheetFolder", "surveys", "explainGame"];
const isPath = (/** @type {unknown} */ v) => typeof v === "string" && v.startsWith("/") && !v.endsWith("/");
const isFn = (/** @type {unknown} */ f) => typeof f === "function";

/** Checks a course's classroom part and fills the defaults. @param {any} c @returns {ClassroomCourse} */
export function defineClassroom(c) {
  const problems = [];
  if (typeof c?.lang !== "string" || !c.lang) problems.push("lang");
  if (typeof c?.siteTitle !== "string" || !c.siteTitle) problems.push("siteTitle");
  for (const k of PATH_KEYS) if (!isPath(c?.paths?.[k])) problems.push(`paths.${k}`);
  if (typeof c?.articleHint !== "string") problems.push("articleHint");
  const e = c?.einstieg;
  if (!Array.isArray(e?.bild?.fragen) || !Array.isArray(e?.bild?.redemittel) || !Array.isArray(e?.wortigel) || !Array.isArray(e?.wiederholung)) problems.push("einstieg");
  if (!isFn(c?.wortfeldWort)) problems.push("wortfeldWort");
  const p = c?.plan;
  if (!Array.isArray(p?.grammarRules) || !p.grammarRules.every((r) => r?.[0] instanceof RegExp && Array.isArray(r[1]))) problems.push("plan.grammarRules");
  for (const k of ["videoQuery", "examHref", "wordsName", "gameName"]) if (!isFn(p?.[k])) problems.push(`plan.${k}`);
  if (!isPath(p?.objectPronouns?.href)) problems.push("plan.objectPronouns");
  if (typeof p?.videos !== "object" || !p.videos) problems.push("plan.videos");
  const t = c?.testPool;
  if (!(t?.grammarWord instanceof RegExp)) problems.push("testPool.grammarWord");
  if (!isFn(t?.fold)) problems.push("testPool.fold");
  if (typeof t?.collation !== "string") problems.push("testPool.collation");
  if (problems.length) throw new Error(`defineClassroom: missing or wrong ${problems.join(", ")}`);
  return {
    ...c,
    testPool: { grammarText: (/** @type {string} */ o) => String(o).toLowerCase(), ...t },
    legacy: { ...(c.legacy ?? {}) },
  };
}
