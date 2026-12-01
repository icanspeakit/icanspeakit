// The course's part of the step-by-step path's screens (the default export of src/course/einfach.js
// in each app), with the engine's defaults filled in. Browser code only (Vite: virtual module);
// the article rules for einfach-content.js are the same file's named `articles` export.
//
// @typedef {{ text: string, help?: string, lang?: string }} BrunoLine
// @typedef {object} EinfachCourse
// @property {string} textLang     lang of the course-language text on the screens (sentences, cards)
// @property {string|null} chipLang  lang of the answer buttons, sentence chips, listening title and
//                                 transcript, the solution and the speaking tip (default textLang;
//                                 null = no attribute)
// @property {string} speechLang   the voice when a sentence has no recording (default course.locale)
// @property {Record<string, BrunoLine|BrunoLine[]>} bruno  everything Bruno says: right, wrong,
//                                 first, back, hello, hintless, known, skipped, spoke
// @property {string} helpTag      the tag on a bubble while it shows its English help
// @property {RegExp|null} noSpaceAfter  a gap's "before" ending in this gets no space before the gap
// @property {(after: string) => string} spaceBefore  the space between the gap and its "after"
// @property {(answer: string) => string} articleGlue  what goes between a picked article and the noun
// @property {(answer: string, noun: string) => string} articleSolution  an article task's solution
// @property {(text: string, end: string) => string} withEnd  a built sentence with its closing mark
// @property {(end: string) => string} lineEndClass  extra class of the closing mark on the build line
// @property {string[]} articleOptions  the article choices of a lexicon noun without its own set
// @property {string} accountPath  where "Account → Settings" leads (without the base)
// @property {{ high: string, mid: string }} placement  the units the quick check jumps to (5–6 / 3–4 right)
// @property {boolean} noBase      course.features.einfachNoBase: the home button and the "More about
//                                 this in the course" link without the base path (English, kept)
import ec from "virtual:icanspeak/app/course/einfach.js";
import course from "virtual:icanspeak/course";

const textLang = ec.textLang ?? course.brand?.pillLang ?? course.code;

/** @type {EinfachCourse} */
export const EC = Object.freeze({
  textLang,
  chipLang: ec.chipLang === undefined ? textLang : ec.chipLang,
  speechLang: ec.speechLang ?? course.locale,
  bruno: ec.bruno,
  helpTag: ec.helpTag ?? String(course.code).toUpperCase(),
  noSpaceAfter: ec.noSpaceAfter ?? null,
  spaceBefore: ec.spaceBefore ?? ((after) => (/^[.,;:!?]/.test(after) ? "" : " ")),
  articleGlue: ec.articleGlue ?? (() => " "),
  articleSolution: ec.articleSolution ?? ((answer) => answer),
  withEnd: ec.withEnd ?? ((text, end) => text + (end || "")),
  lineEndClass: ec.lineEndClass ?? (() => ""),
  articleOptions: ec.articleOptions,
  accountPath: ec.accountPath ?? "/account",
  placement: ec.placement,
  noBase: !!course.features?.einfachNoBase,
});
