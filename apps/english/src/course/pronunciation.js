// The pronunciation plugin (docs/shared-engine/PLAN.md §2): the English question words that decide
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

// The word a lexicon text is filed under ("a table" → "table", "der Tisch" → "tisch"; the German
// articles are a leftover of the fork, kept as they were).
export const bareWord = (t) => t.replace(/^(der|die|das|a|an|the)\s+/i, "").trim().toLowerCase();

// English wh-words, with the contracted forms: the first word is read without its
// apostrophe ("What's" → "Whats").
export const W_WORDS = /^(what|whats|when|whens|where|wheres|who|whos|whom|whose|which|why|whys|how|hows)$/i;

export default definePlugin("pronunciation", {
  questionWords: W_WORDS,
  questionPrepositions: null,
  // how the first words are split off
  wordSplit: /\s+/,
  // how a scored word is lined up with the sentence, and the punctuation stripped from a shown word
  alignNorm: (w) => w.toLowerCase().replace(/[^a-zäöüß0-9]/g, ""),
  alignPunct: /[.,!?;:„“"]/g,
  bareWord,
  drillPatterns: DRILL_PATTERNS,
  detectPatterns,
  sounds: SOUNDS,
  tipFor,
  soundLabel,
});
