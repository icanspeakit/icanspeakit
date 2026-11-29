// When does a learner's pick count as the answer? Shared by the grammar workspaces
// (src/lib/grammarWorkspace.js) and the checker that hunts for pills the check would
// wrongly mark right (scripts/check-pillen.mjs), so both always judge the same way.
// The engine is createAnswerMatch (@icanspeak/core/language.js); this course's rules
// (normalisation, polite forms, accents) are src/course/answer.js.
import answer from "../course/answer.js";
import { createAnswerMatch } from "@icanspeak/core/language.js";

export const { normalize, accepts, accentOnly, distinctOptions } = createAnswerMatch(answer);
