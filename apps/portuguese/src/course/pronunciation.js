// The pronunciation plugin (docs/shared-engine/PLAN.md §2): the Portuguese question words that decide
// a question's melody (src/lib/satzmelodie.js melodyType, via melodyTypeOf in
// @icanspeak/core/language.js). Moved from src/lib/satzmelodie.js unchanged. The drill patterns
// (src/lib/pronunciation/patterns.ts) and the sound tips stay where they are for now.
import { definePlugin } from "@icanspeak/core/language.js";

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
});
