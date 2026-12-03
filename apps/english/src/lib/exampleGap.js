// The flashcard's example sentence with the word blanked out. Shared by the trainer
// (wortschatz-app.js) and the check (scripts/check-karten.mjs), so the check sees exactly the
// sentences the page would have to hide. The engine is createExampleGap
// (@icanspeak/core/language.js); this course's matcher is src/course/gap.js.
import gap from "../course/gap.js";
import { createExampleGap } from "@icanspeak/core/language.js";

export const { gapTokens } = createExampleGap(gap);
