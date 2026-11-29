// The pronunciation plugin (docs/shared-engine/PLAN.md §2): the Italian question words that decide
// a question's melody (src/lib/satzmelodie.js melodyType, via melodyTypeOf in
// @icanspeak/core/language.js). Moved from src/lib/satzmelodie.js unchanged. The drill patterns
// (src/lib/pronunciation/patterns.ts) and the sound tips stay where they are for now.
import { definePlugin } from "@icanspeak/core/language.js";

// Italian question words (the apostrophe is stripped below, so cos'è reads as "cosè"). A
// question word often comes after a preposition: Di dove sei? A che ora? Per quanto tempo?
export const W_WORDS = /^(che|chi|cosa|cos|cosè|come|quando|dove|perché|perchè|quanto|quanta|quanti|quante|quale|quali)$/i;
export const W_PREPOSITIONS = /^(a|di|da|in|con|per|su|tra|fra|fino)$/i;

export default definePlugin("pronunciation", {
  questionWords: W_WORDS,
  questionPrepositions: W_PREPOSITIONS,
  // how the first words are split off
  wordSplit: /\s+/,
});
