// "Why not …?" matching bound to this course (whyNotMatch.js): the polite forms whose case
// is their meaning come from the course's answer plugin (src/course/answer.js), the same
// rule answerMatch.js judges answers by. Writing rules: docs/whynot.md.
import answer from "virtual:icanspeak/app/course/answer.js";
import { createWhyNot } from "./whyNotMatch.js";

export const { whyNotKey, whyNotFor, whyNotSaid } = createWhyNot(answer?.polite ?? null);
