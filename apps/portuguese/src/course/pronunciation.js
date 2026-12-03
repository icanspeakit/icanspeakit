// The pronunciation plugin (docs/shared-engine/PLAN.md §2): the Portuguese question words that decide
// a question's melody (src/lib/satzmelodie.js melodyType, via melodyTypeOf in
// @icanspeak/core/language.js). Moved from src/lib/satzmelodie.js unchanged. Since
// extract-pronunciation also the drill error patterns (./pronunciationPatterns.ts, was
// src/lib/pronunciation/patterns.ts), the sound tips (./pronunciationTips.js, was
// src/lib/ausspracheTipps.js), word alignment and the article-less word, each moved unchanged from
// this course's own code; read by @icanspeak/learn (ausspracheCheck*, ausspracheFuerDich,
// aussprachePatterns, AusspracheRegeln).
import { definePlugin } from "@icanspeak/core/language.js";
import { DRILL_PATTERNS, detectPatterns } from "./pronunciationPatterns.ts";
import { SOUNDS, tipFor, soundLabel } from "./pronunciationTips.js";

// The word a lexicon text is filed under. Still the Spanish articles of the clone (kept as it was;
// Portuguese o/a/os/as/um/uma would be a content fix).
export const bareWord = (t) => t.replace(/^(el|la|los|las|un|una)\s+/i, "").trim().toLowerCase();

// Portuguese question words (no written accent tells them from the same words in a statement,
// but the text only gets here when it ends in a question mark).
export const W_WORDS = /^(que|quem|qual|quais|como|quando|onde|aonde|porquê|porque|quanto|quanta|quantos|quantas)$/i;
// A question word often comes after a preposition or the article o: De onde és? A que horas? O que é?
export const W_PREPOSITIONS = /^(a|de|desde|em|com|para|por|até|sobre|sem|o)$/i;

export default definePlugin("pronunciation", {
  questionWords: W_WORDS,
  questionPrepositions: W_PREPOSITIONS,
  // how the first words are split off
  wordSplit: /\s+/,
  // how a scored word is lined up with the sentence, and the punctuation stripped from a shown word
  alignNorm: (w) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""),
  alignPunct: /[.,!?;:¿¡„“"«»…]/g,
  bareWord,
  drillPatterns: DRILL_PATTERNS,
  detectPatterns,
  sounds: SOUNDS,
  tipFor,
  soundLabel,
});
