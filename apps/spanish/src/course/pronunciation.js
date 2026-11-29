// The pronunciation plugin (docs/shared-engine/PLAN.md §2): the Spanish question words that decide
// a question's melody (src/lib/satzmelodie.js melodyType, via melodyTypeOf in
// @icanspeak/core/language.js). Moved from src/lib/satzmelodie.js unchanged. The drill patterns
// (src/lib/pronunciation/patterns.ts) and the sound tips stay where they are for now.
import { definePlugin } from "@icanspeak/core/language.js";

// Spanish question words carry a written accent, which tells them from que, como, cuando.
export const W_WORDS = /^(qué|quién|quiénes|cuál|cuáles|cómo|cuándo|dónde|adónde|cuánto|cuánta|cuántos|cuántas)$/i;
// A question word often comes after a preposition: ¿De dónde eres? ¿A qué hora? ¿Por qué?
export const W_PREPOSITIONS = /^(a|de|desde|en|con|para|por|hasta|sobre|sin|hacia)$/i;

export default definePlugin("pronunciation", {
  questionWords: W_WORDS,
  questionPrepositions: W_PREPOSITIONS,
  // how the first words are split off
  wordSplit: /\s+/,
});
