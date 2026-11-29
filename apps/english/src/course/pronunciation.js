// The pronunciation plugin (docs/shared-engine/PLAN.md §2): the English question words that decide
// a question's melody (src/lib/satzmelodie.js melodyType, via melodyTypeOf in
// @icanspeak/core/language.js). Moved from src/lib/satzmelodie.js unchanged. The drill patterns
// (src/lib/pronunciation/patterns.ts) and the sound tips stay where they are for now.
import { definePlugin } from "@icanspeak/core/language.js";

// English wh-words, with the contracted forms: the first word is read without its
// apostrophe ("What's" → "Whats").
export const W_WORDS = /^(what|whats|when|whens|where|wheres|who|whos|whom|whose|which|why|whys|how|hows)$/i;

export default definePlugin("pronunciation", {
  questionWords: W_WORDS,
  questionPrepositions: null,
  // how the first words are split off
  wordSplit: /\s+/,
});
