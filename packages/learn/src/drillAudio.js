// File names for the pronunciation drills by native language (sections of src/course/routes.js:
// the culture "mistakes" page): one mp3 per word or sentence, shared between the drills that use
// it. Shared engine (@icanspeak/learn, docs/shared-engine/PLAN.md); plain ESM with no imports, so
// scripts/generate-muttersprache-audio.mjs, scripts/check-aussprache.mjs and the page compute the
// same name. The course's letters are the `drillLetters` / `drillCapital` members of its audioSlug
// plugin (src/course/audioSlug.js); src/lib/drillAudio.js applies this factory to them.
// Changing them renames the drill recordings: never edit them for a live course.
export const DRILL_AUDIO_DIR = "/audio/muttersprache";

/**
 * @param {{ drillLetters: Readonly<Record<string, string>>, drillCapital: RegExp }} audioSlug
 *   drillLetters: lower-case letters replaced after lower-casing (an accent changes a word, so it
 *   stays in the name: pêcheur / pécheur, papa / papà); drillCapital: a text it matches is a
 *   capitalised word and gets its own name (`-c`).
 */
export function createDrillAudio(audioSlug) {
  const map = audioSlug.drillLetters;
  const keys = Object.keys(map);
  const letters = keys.length ? new RegExp(`[${keys.join("")}]`, "g") : null;
  const capital = audioSlug.drillCapital;

  function drillSlug(text) {
    const lower = text.toLowerCase();
    const base = (letters ? lower.replace(letters, (c) => map[c]) : lower)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60);
    return capital.test(text) ? `${base}-c` : base;
  }

  return { DRILL_AUDIO_DIR, drillSlug, drillTexts };
}

/** Every text a drill speaks: both words of each pair, the single words, the sentence. */
export function drillTexts(drill) {
  return [...(drill.pairs ?? []).flat(), ...(drill.words ?? []), drill.sentence].filter(Boolean);
}
