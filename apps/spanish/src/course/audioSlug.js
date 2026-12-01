// The audioSlug plugin (docs/shared-engine/PLAN.md §2): the letters a Spanish word is
// transliterated with before it becomes an audio file name. The engine (slugify, satzSlug,
// solvedHint) is createAudioSlug in @icanspeak/core/language.js; src/lib/audioSlug.js applies
// it to this file. Moved from src/lib/audioSlug.js unchanged. Changing the map renames audio
// files (and SRS keys built from slugs): never edit it for a live course.
//
// Spanish letters first (docs/content-plan.md §1.2): ñ is ny, so año is anyo and never ano. The
// German ones stay for leftovers; ü is u because Spanish has it (pingüino).
import { definePlugin } from "@icanspeak/core/language.js";

export const LETTER_MAP = {
  á: "a", é: "e", í: "i", ó: "o", ú: "u", ü: "u", ñ: "ny", Á: "A", É: "E", Í: "I", Ó: "O", Ú: "U", Ü: "U", Ñ: "Ny",
  ä: "ae", ö: "oe", Ä: "Ae", Ö: "Oe", ß: "ss",
};

// The pronunciation drills' file names (createDrillAudio, @icanspeak/learn/drillAudio.js), moved
// from src/lib/drillAudio.js unchanged. An accent changes a Spanish word (hablo, habló; papa,
// papá), so it stays in the name: a recording of one must never be played for the other.
// A capitalised word gets its own name.
export const DRILL_LETTERS = { á: "a1", é: "e1", í: "i1", ó: "o1", ú: "u1", ü: "u2", ñ: "ny" };
export const DRILL_CAPITAL = /^[A-ZÁÉÍÓÚÑ]/;

export default definePlugin("audioSlug", { letterMap: LETTER_MAP, drillLetters: DRILL_LETTERS, drillCapital: DRILL_CAPITAL });
