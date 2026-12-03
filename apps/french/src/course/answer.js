// The answer plugin (docs/shared-engine/PLAN.md §2): when a French answer counts. The engine
// (accepts, accentOnly, distinctOptions) is createAnswerMatch in @icanspeak/core/language.js;
// src/lib/answerMatch.js applies it to this file. Moved from src/lib/answerMatch.js unchanged.
//
// When does a learner's pick count as the answer? Shared by the grammar workspaces
// (src/lib/grammarWorkspace.js) and the checker that hunts for pills the check would
// wrongly mark right (scripts/check-pillen.mjs), so both always judge the same way.
//
// French rules (content-plan §1.2, grammar-a1 run 2026-11-08):
// - case is forgiven, accents are not (a/à, ou/où, la/là, sur/sûr are different words);
// - a curly apostrophe counts as the straight one the data uses (l’école = l'école);
// - a non-breaking or narrow space counts as a plain space, runs of spaces as one;
// - typed oe / ae for the ligatures œ / æ are simply accepted (cœur = coeur).
import { definePlugin } from "@icanspeak/core/language.js";

export function normalize(s) {
  return String(s || "")
    .replace(/[’‘ʼ]/g, "'")
    .replace(/[  ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae");
}

/**
 * In French an accent can change the word (a/à, ou/où, du/dû, la/là, sur/sûr), so `accepts`
 * never folds accents away (content-plan §1.2). This says whether a wrong answer differs from
 * a right one ONLY in its accents, so the page can add "Check the accent." to the verdict.
 * The cedilla counts as an accent (ca/ça, francais/français). The tilde is left out: it is no
 * French accent (ñ only appears in loanwords and names, where it is a letter of its own).
 */
const ACCENT_MARKS = /[̧̀́̂̈]/g; // grave, acute, circumflex, diaeresis, cedilla
export const withoutAccents = (s) => normalize(s).normalize("NFD").replace(ACCENT_MARKS, "").normalize("NFC");

export default definePlugin("answer", { normalize, polite: null, withoutAccents: withoutAccents });
