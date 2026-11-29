// The audioSlug plugin (docs/shared-engine/PLAN.md §2): the letters a English word is
// transliterated with before it becomes an audio file name. The engine (slugify, satzSlug,
// solvedHint) is createAudioSlug in @icanspeak/core/language.js; src/lib/audioSlug.js applies
// it to this file. Moved from src/lib/audioSlug.js unchanged. Changing the map renames audio
// files (and SRS keys built from slugs): never edit it for a live course.
import { definePlugin } from "@icanspeak/core/language.js";

export const LETTER_MAP = { "ä": "ae", "ö": "oe", "ü": "ue", "Ä": "Ae", "Ö": "Oe", "Ü": "Ue", "ß": "ss" };

// The pronunciation drills' file names (createDrillAudio, @icanspeak/learn/drillAudio.js), moved
// from src/lib/drillAudio.js unchanged: the German letters of the original, and a capitalised word
// gets its own name.
export const DRILL_LETTERS = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };
export const DRILL_CAPITAL = /^[A-ZÄÖÜ]/;

export default definePlugin("audioSlug", { letterMap: LETTER_MAP, drillLetters: DRILL_LETTERS, drillCapital: DRILL_CAPITAL });
