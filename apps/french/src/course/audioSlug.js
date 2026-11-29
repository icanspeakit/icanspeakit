// The audioSlug plugin (docs/shared-engine/PLAN.md §2): the letters a French word is
// transliterated with before it becomes an audio file name. The engine (slugify, satzSlug,
// solvedHint) is createAudioSlug in @icanspeak/core/language.js; src/lib/audioSlug.js applies
// it to this file. Moved from src/lib/audioSlug.js unchanged. Changing the map renames audio
// files (and SRS keys built from slugs): never edit it for a live course.
//
// French letters (docs/content-plan.md §1.2): accents folded, ç → c, œ → oe, æ → ae; apostrophe
// and space become "-" below (aujourd'hui → aujourd-hui, s'appeler → s-appeler).
// ñ → ny stays from the Spanish course (ids are stable progress keys); French has no ñ, so it
// changes nothing for French words. The German ones stay for leftovers.
import { definePlugin } from "@icanspeak/core/language.js";

export const LETTER_MAP = {
  à: "a", â: "a", é: "e", è: "e", ê: "e", ë: "e", î: "i", ï: "i", ô: "o", ù: "u", û: "u", ÿ: "y", ç: "c",
  À: "A", Â: "A", É: "E", È: "E", Ê: "E", Ë: "E", Î: "I", Ï: "I", Ô: "O", Ù: "U", Û: "U", Ÿ: "Y", Ç: "C",
  œ: "oe", Œ: "Oe", æ: "ae", Æ: "Ae",
  á: "a", í: "i", ó: "o", ú: "u", ü: "u", ñ: "ny", Á: "A", Í: "I", Ó: "O", Ú: "U", Ü: "U", Ñ: "Ny",
  ä: "ae", ö: "oe", Ä: "Ae", Ö: "Oe", ß: "ss",
};

export default definePlugin("audioSlug", { letterMap: LETTER_MAP });
