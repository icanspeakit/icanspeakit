// Audio file names. The engine is createAudioSlug (@icanspeak/core/language.js); the letter
// map this course transliterates is src/course/audioSlug.js. Used by the audio generators
// (scripts/generate-*-audio.mjs) and by the pages that look the files up, so both build the
// same name.
import audioSlug from "../course/audioSlug.js";
import { createAudioSlug } from "@icanspeak/core/language.js";

export const { satzSlug, slugify, solvedHint } = createAudioSlug(audioSlug);
