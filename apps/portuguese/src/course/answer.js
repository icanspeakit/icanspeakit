// The answer plugin (docs/shared-engine/PLAN.md §2): when a Portuguese answer counts. The engine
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
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss");
}

/* Case is otherwise forgiven ("Wäre" at a sentence start, "wäre" in the pill), but for the
 * Sie-forms it is the meaning: "ihr" (her / you all) and "Ihr" (your, polite) are two
 * pills on /possessives, and either one used to be marked right for both rows. */
export const POLITE = /^(sie|ihr|ihre|ihrem|ihren|ihrer|ihres|ihnen)$/i;

/**
 * In Spanish an accent changes the word (tu/tú, el/él, hablo/habló, esta/está), so `accepts`
 * never folds accents away (content-plan §1.2). This says whether a wrong answer differs from
 * a right one ONLY in its accents, so the page can add "check the accent" to the verdict.
 * ñ is a letter of its own, not an accent: año/ano stays a plain wrong answer.
 */
const ACCENT_MARKS = /[\u0301\u0308]/g; // acute, diaeresis (the tilde of ñ, U+0303, stays)
export const withoutAccents = (s) => String(s || "").trim().toLowerCase().normalize("NFD").replace(ACCENT_MARKS, "").normalize("NFC");

export default definePlugin("answer", { normalize, polite: POLITE, withoutAccents: withoutAccents });
