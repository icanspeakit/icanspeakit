// The pronunciation plugin (docs/shared-engine/PLAN.md §2): the French question words that decide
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

// The word a lexicon text is filed under ("la table" → "table"; l' elides with no space).
export const bareWord = (t) => t.replace(/^(?:(?:le|la|les|un|une|des)\s+|l['’])/i, "").trim().toLowerCase();

// French question words. est-ce que after one of them still falls (Où est-ce que tu habites ?).
export const W_WORDS = /^(qui|que|qu|quoi|quel|quelle|quels|quelles|où|quand|comment|combien|pourquoi|lequel|laquelle|lesquels|lesquelles)$/i;
// A question word often comes after a preposition: D'où viens-tu ? À quelle heure ? Depuis quand ?
export const W_PREPOSITIONS = /^(à|a|de|d|depuis|en|avec|pour|jusqu|sur|sans|vers|chez|dans|par)$/i;

export default definePlugin("pronunciation", {
  questionWords: W_WORDS,
  questionPrepositions: W_PREPOSITIONS,
  // how the first words are split off (an apostrophe also splits: D'où → D, où)
  wordSplit: /[\s'’]+/,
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
