// The pronunciation plugin (docs/shared-engine/PLAN.md §2): the Spanish question words that decide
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

// The word a lexicon text is filed under ("la mesa" → "mesa").
export const bareWord = (t) => t.replace(/^(el|la|los|las|un|una)\s+/i, "").trim().toLowerCase();

// Spanish question words carry a written accent, which tells them from que, como, cuando.
export const W_WORDS = /^(qué|quién|quiénes|cuál|cuáles|cómo|cuándo|dónde|adónde|cuánto|cuánta|cuántos|cuántas)$/i;
// A question word often comes after a preposition: ¿De dónde eres? ¿A qué hora? ¿Por qué?
export const W_PREPOSITIONS = /^(a|de|desde|en|con|para|por|hasta|sobre|sin|hacia)$/i;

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
