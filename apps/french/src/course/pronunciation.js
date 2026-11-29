// The pronunciation plugin (docs/shared-engine/PLAN.md §2): the French question words that decide
// a question's melody (src/lib/satzmelodie.js melodyType, via melodyTypeOf in
// @icanspeak/core/language.js). Moved from src/lib/satzmelodie.js unchanged. The drill patterns
// (src/lib/pronunciation/patterns.ts) and the sound tips stay where they are for now.
import { definePlugin } from "@icanspeak/core/language.js";

// French question words. est-ce que after one of them still falls (Où est-ce que tu habites ?).
export const W_WORDS = /^(qui|que|qu|quoi|quel|quelle|quels|quelles|où|quand|comment|combien|pourquoi|lequel|laquelle|lesquels|lesquelles)$/i;
// A question word often comes after a preposition: D'où viens-tu ? À quelle heure ? Depuis quand ?
export const W_PREPOSITIONS = /^(à|a|de|d|depuis|en|avec|pour|jusqu|sur|sans|vers|chez|dans|par)$/i;

export default definePlugin("pronunciation", {
  questionWords: W_WORDS,
  questionPrepositions: W_PREPOSITIONS,
  // how the first words are split off (an apostrophe also splits: D'où → D, où)
  wordSplit: /[\s'’]+/,
});
