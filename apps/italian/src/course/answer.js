// The answer plugin (docs/shared-engine/PLAN.md §2): when a Italian answer counts. The engine
// (accepts, accentOnly, distinctOptions) is createAnswerMatch in @icanspeak/core/language.js;
// src/lib/answerMatch.js applies it to this file. Moved from src/lib/answerMatch.js unchanged.
//
// When does a learner's pick count as the answer? Shared by the grammar workspaces
// (src/lib/grammarWorkspace.js) and the checker that hunts for pills the check would
// wrongly mark right (scripts/check-pillen.mjs), so both always judge the same way.
import { definePlugin } from "@icanspeak/core/language.js";

export function normalize(s) {
  return String(s || "")
    .trim()
    .toLowerCase()
    // The typographic apostrophe a phone keyboard types is the straight one the content stores
    // (l’amico = l'amico, content-plan §1.2). Spaces are not touched: l' amico stays wrong.
    .replace(/[’‘ʼ`´]/g, "'")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss");
}

/* Case is otherwise forgiven ("Dove" at a sentence start, "dove" in the pill), but for the
 * polite subject pronoun it is the meaning: "lei" (she) and "Lei" (you, polite) can be two
 * pills on one item (/subject-pronouns). Only Lei: the object forms La/Le are also plain
 * articles at a sentence start ("La casa…"), so they are judged without case. Content never
 * puts lei/Lei at the start of a gap sentence. */
export const POLITE = /^lei$/i;

/**
 * In Italian an accent changes the word (e/è, da/dà, la/là, si/sì, ne/né, parlo/parlò), so
 * `accepts` never folds accents away (content-plan §1.2). This says whether a wrong answer
 * differs from a right one ONLY in its accents (missing, or grave for acute: perchè/perché),
 * so the page can add "check the accent" to the verdict.
 */
const ACCENT_MARKS = /\p{Mn}/gu; // combining marks after NFD: the grave and acute of à è é ì ò ù
export const withoutAccents = (s) => String(s || "").trim().toLowerCase().normalize("NFD").replace(ACCENT_MARKS, "").normalize("NFC");

export default definePlugin("answer", { normalize, polite: POLITE, withoutAccents: withoutAccents });
