// File names of the pronunciation drills. The engine is createDrillAudio (@icanspeak/learn/drillAudio.js);
// this course's letters are drillLetters / drillCapital in src/course/audioSlug.js. Plain ESM: the
// Node scripts (generate-muttersprache-audio, check-aussprache) import it too.
import audioSlug from "../course/audioSlug.js";
import { createDrillAudio } from "@icanspeak/learn/drillAudio.js";

export const { DRILL_AUDIO_DIR, drillSlug, drillTexts } = createDrillAudio(audioSlug);
