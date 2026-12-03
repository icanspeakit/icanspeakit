// The conjugation plugin (docs/shared-engine/PLAN.md §2): the English verb tables' persons and
// regular forms. Moved from src/lib/verbtabellen.js unchanged; it imports and re-exports them.
import { definePlugin } from "@icanspeak/core/language.js";

export const PERSONS = ["I", "you", "he/she/it", "we", "you", "they"];
export const AUX = {
  have: ["have", "have", "has", "have", "have", "have"],
};

// he/she/it: -es after s, sh, ch, x, z, o (watches, goes); consonant + y → -ies (studies).
export const thirdPerson = (inf) =>
  /[^aeiou]y$/.test(inf) ? `${inf.slice(0, -1)}ies` : /(s|sh|ch|x|z|o)$/.test(inf) ? `${inf}es` : `${inf}s`;
// -ed: -e → -d (liked); consonant + y → -ied (studied); one vowel + one consonant in a
// one-syllable verb doubles it (stopped); British English doubles a final l after a single
// vowel (travelled). Verbs with stress-driven doubling (prefer) are not stored as regular.
export function pastEd(inf) {
  if (/e$/.test(inf)) return `${inf}d`;
  if (/[^aeiou]y$/.test(inf)) return `${inf.slice(0, -1)}ied`;
  if (/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(inf) || /[^aeiou][aeiou]l$/.test(inf)) return `${inf}${inf.slice(-1)}ed`;
  return `${inf}ed`;
}
export function regularPraes(inf) {
  return [inf, inf, thirdPerson(inf), inf, inf, inf];
}
export function regularPraet(inf) {
  return Array(6).fill(pastEd(inf));
}
export const regularP2 = (inf) => pastEd(inf);

// The conjugation trainer's verb engine (forms, slots, checking, explanations): conjugationTrainer.js.
import { trainer } from "./conjugationTrainer.js";

export default definePlugin("conjugation", { persons: PERSONS, regularPraes, regularPraet, regularP2, trainer });
