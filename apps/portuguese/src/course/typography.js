// The typography plugin (docs/shared-engine/PLAN.md §2): how Portuguese sentence tiles are joined into
// the written sentence (worksheet answers, tandem cards: src/lib/arbeitsblatt/grammatik.js,
// partneruebungen/tandem.js). Moved from src/lib/arbeitsblatt/grammatik.js unchanged. The other
// punctuation rules of the course are still where they were (see the item report).
import { definePlugin } from "@icanspeak/core/language.js";

export const joinWords = (words) => words.join(" ").replace(/\s+([.,!?;:])/g, "$1").replace(/([¿¡])\s+/g, "$1");

export default definePlugin("typography", { joinWords });
