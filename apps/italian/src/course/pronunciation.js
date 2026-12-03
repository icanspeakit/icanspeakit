// The pronunciation plugin (docs/shared-engine/PLAN.md §2): the Italian question words that decide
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

// The word a lexicon text is filed under ("la casa" → "casa", "l'amico" → "amico").
export const bareWord = (t) => t.replace(/^(il|lo|la|i|gli|le|un|uno|una)\s+|^(l|un)['’]/i, "").trim().toLowerCase();

// Italian question words (the apostrophe is stripped below, so cos'è reads as "cosè"). A
// question word often comes after a preposition: Di dove sei? A che ora? Per quanto tempo?
export const W_WORDS = /^(che|chi|cosa|cos|cosè|come|quando|dove|perché|perchè|quanto|quanta|quanti|quante|quale|quali)$/i;
export const W_PREPOSITIONS = /^(a|di|da|in|con|per|su|tra|fra|fino)$/i;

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
