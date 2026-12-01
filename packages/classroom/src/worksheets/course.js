// @ts-check
/* The per-course part of the worksheets (shared engine, docs/shared-engine/PLAN.md §2):
 * grammar and vocabulary sheets (arbeitsblatt/*), the partner sheets and Tandembögen
 * (partneruebungen/*), the room picture (arbeitsblatt/zimmerSzene.js), the present mode
 * (praesentationDeck.js) and the sheet versions (worksheet/version.js).
 *
 * Each course app has `src/course/worksheets.js`, a plain-JS module that imports only this file
 * and its own articles plugin (./articles.js), default-exporting `defineWorksheets({ … })`.
 * The Vite-only engine modules read it as `virtual:icanspeak/app/course/worksheets.js`; the
 * modules the Node scripts load (partneruebungen/render.js, schema.js, arbeitsblatt/zimmerSzene.js)
 * are factories, applied by the app's stub at the old path, which imports it relatively.
 * The pages' paths come from the course's routes (sheetBase, grammarSheets, SECTION_PATHS) and
 * from src/course/classroom.js (paths.worksheets, partnerSheets, worksheetFolder).
 *
 * Keys:
 *   collation      locale for sorting topics and choice boxes ("es")
 *   printSlugs     the print pages' last segment, without a slash: { vocabulary: "imprimir" (a frequency
 *                  round, <vocabulary>/<slug>/<id>), work: "imprimir" (a work group, <workPath>/<slug>) }
 *   wholeLevel(L)  the name of a whole level's mixed vocabulary sheet in the Mappe ("A1" → …)
 *   grammarSheet   the grammar sheet (arbeitsblatt/grammatik.js):
 *     paperHint      what happens to a trainer hint "Tap/Click/Drag …" on paper:
 *                    "replace"  its first sentence becomes "Write the letter …", a tip after it stays
 *                    "match"    as "replace", and a matching task's other hints get the
 *                               instruction put in front (French)
 *                    "none"     the hint is printed as it is
 *     answerColumn   the default heading of a table's answer column
 *     matchIndex     the lettered items of a matching task carry `pi` (the pair's index)
 *   vocabSheet     the vocabulary sheet (arbeitsblatt/wortschatz.js):
 *     clean(s)       a token folded for finding the word in its example sentence
 *     token          RegExp with three groups: what stays before the gap, the gap, what follows
 *     nounArticle(w) part B: the article asked for a lexicon noun, or false to leave it out
 *   room           Partner B's room (zimmerSzene.js): the sentences of the five differences,
 *                  { katze: [a, b], vase, schuhe, ball, uhr } (a = room A, b = room B)
 *   partner        the partner sheets drawn as HTML (partneruebungen/render.js, schema.js):
 *     lang           the `lang` of the sheet and of the mascots' speech
 *     punct          RegExp (global): the punctuation dropped when tiles are compared
 *     trimStart(s)   the lower-case sentence before its opening tile is looked for
 *     infinitiveOpens(head, first, tile)  optional: a verb tile in the infinitive opens a sentence
 *                    whose first word is `first` (tener → Tengo)
 *     question       { open, close }: around a question's write-in line ("¿" "?", French "" "&nbsp;?")
 *     strip          the Tandembogen's picture strip: { number(n) (HTML, before the task), think }
 *     kitchen        the kitchen round: { answerHint, askHint, tiles(item), buildHint,
 *                    answerExample, keyHead: [part 1, part 2] } (HTML where the sheet prints HTML)
 *   tandem         the Tandembogen's phrases (partneruebungen/tandem.js):
 *                  { choice: [{ p1, p2 } ×3] (a sheet of choices), questions: [{ p1, p2 } ×3] (Q&A) }
 *   deck           optional: the present mode's words (praesentationDeck.js); see DECK below
 *   versions       the grammar sheet's "New version" (worksheet/version.js) is on the page
 *   legacy         switches that keep one course's earlier behaviour (fix = drop the switch); none yet
 */

/** The present mode's words (the four Romance courses: these defaults). */
export const DECK = {
  listen: "Listen",
  example: (i, n) => `Beispiel ${i} von ${n}`,
  rule: "Die Regel",
  end: "End of the presentation",
  endHint: "Any questions? Then show the whole rule.",
  seeRule: "See the rule",
  backToLesson: "Back to the lesson",
  toExercises: "To the exercises",
  turn: "Now in sentences",
  turnHint: "Listen and repeat.",
  presentation: "presentation",
  fullscreen: "Fullscreen",
  closePresentation: "Close the presentation",
  close: "Close",
  back: "Back",
  next: "Next",
  backToPresentation: "Back to the presentation",
  showPresentation: "Show the presentation",
};

const isFn = (/** @type {unknown} */ f) => typeof f === "function";
const isStr = (/** @type {unknown} */ s) => typeof s === "string";
const ROOM_KEYS = ["katze", "vase", "schuhe", "ball", "uhr"];
const pairs3 = (/** @type {any} */ l) => Array.isArray(l) && l.length === 3 && l.every((r) => isStr(r?.p1) && isStr(r?.p2));

/** Checks a course's worksheet part and fills the defaults. @param {any} c */
export function defineWorksheets(c) {
  const problems = [];
  if (!isStr(c?.collation)) problems.push("collation");
  if (!isStr(c?.printSlugs?.vocabulary) || !isStr(c?.printSlugs?.work)) problems.push("printSlugs");
  if (!isFn(c?.wholeLevel)) problems.push("wholeLevel");
  const g = c?.grammarSheet;
  if (!["replace", "match", "none"].includes(g?.paperHint)) problems.push("grammarSheet.paperHint");
  if (!isStr(g?.answerColumn)) problems.push("grammarSheet.answerColumn");
  const v = c?.vocabSheet;
  if (!isFn(v?.clean) || !(v?.token instanceof RegExp) || !isFn(v?.nounArticle)) problems.push("vocabSheet");
  for (const k of ROOM_KEYS) if (!isStr(c?.room?.[k]?.[0]) || !isStr(c?.room?.[k]?.[1])) problems.push(`room.${k}`);
  const p = c?.partner;
  if (!isStr(p?.lang) || !(p?.punct instanceof RegExp) || !p.punct.global || !isFn(p?.trimStart)) problems.push("partner");
  if (!isStr(p?.question?.open) || !isStr(p?.question?.close)) problems.push("partner.question");
  if (!isFn(p?.strip?.number) || !isStr(p?.strip?.think)) problems.push("partner.strip");
  const k = p?.kitchen;
  if (!k || !isFn(k.tiles) || !["answerHint", "askHint", "buildHint", "answerExample"].every((x) => isStr(k[x])) || !Array.isArray(k.keyHead)) problems.push("partner.kitchen");
  if (!pairs3(c?.tandem?.choice) || !pairs3(c?.tandem?.questions)) problems.push("tandem");
  if (typeof c?.versions !== "boolean") problems.push("versions");
  if (problems.length) throw new Error(`defineWorksheets: missing or wrong ${problems.join(", ")}`);
  return {
    ...c,
    grammarSheet: { matchIndex: true, ...g },
    partner: { infinitiveOpens: null, ...p },
    deck: { ...DECK, ...(c.deck ?? {}) },
    legacy: { ...(c.legacy ?? {}) },
  };
}
