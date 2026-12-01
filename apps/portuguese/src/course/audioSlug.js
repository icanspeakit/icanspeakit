// The audioSlug plugin (docs/shared-engine/PLAN.md §2): the letters a Portuguese word is
// transliterated with before it becomes an audio file name. The engine (slugify, satzSlug,
// solvedHint) is createAudioSlug in @icanspeak/core/language.js; src/lib/audioSlug.js applies
// it to this file. Moved from src/lib/audioSlug.js unchanged. Changing the map renames audio
// files (and SRS keys built from slugs): never edit it for a live course.
//
// Portuguese letters first (docs/content-plan.md §1.2): á à â ã → a, é ê → e, í → i, ó ô õ → o,
// ú → u, ç → c, so coração is coracao and pão is pao. ñ → ny stays only for the Spanish levels not yet
// converted (año is anyo; no Portuguese word has ñ; `cleanup` drops it). German ones stay for leftovers; ü stays u (
// pingüino).
import { definePlugin } from "@icanspeak/core/language.js";

export const LETTER_MAP = {
  á: "a", à: "a", â: "a", ã: "a", é: "e", ê: "e", í: "i", ó: "o", ô: "o", õ: "o", ú: "u", ü: "u", ç: "c", ñ: "ny",
  Á: "A", À: "A", Â: "A", Ã: "A", É: "E", Ê: "E", Í: "I", Ó: "O", Ô: "O", Õ: "O", Ú: "U", Ü: "U", Ç: "C", Ñ: "Ny",
  ä: "ae", ö: "oe", Ä: "Ae", Ö: "Oe", ß: "ss",
};

// The pronunciation drills' file names (createDrillAudio, @icanspeak/learn/drillAudio.js), moved
// from src/lib/drillAudio.js unchanged: still the Spanish course's letters (ã, õ, â, ê, ô, ç, à
// fall to "-"; fixing it renames recordings, content work). A capitalised word gets its own name.
export const DRILL_LETTERS = { á: "a1", é: "e1", í: "i1", ó: "o1", ú: "u1", ü: "u2", ñ: "ny" };
export const DRILL_CAPITAL = /^[A-ZÁÉÍÓÚÑ]/;

export default definePlugin("audioSlug", { letterMap: LETTER_MAP, drillLetters: DRILL_LETTERS, drillCapital: DRILL_CAPITAL });
