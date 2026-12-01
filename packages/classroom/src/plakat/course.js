// @ts-check
/* The per-course part of the group poster (plakat/*, port of deutschacademy 03ee0271, 721faeea,
 * da422281). Each course app has `src/course/plakat.js`, a plain-JS module with no imports beyond
 * this file, default-exporting `definePlakat({ … })`. The engine (lehrkraft.js, handy.js,
 * flaeche.js, the two page components) reads it as `virtual:icanspeak/app/course/plakat.js`.
 *
 * Keys:
 *   lang      the `lang` of what is written on the posters ("es", "pt-PT" …)
 *   paths     without the base path:
 *     teacher   the teacher's page                          /profesores/cartel-en-grupo
 *     phone     the phones' page (QR codes, live PIN page)   /cartel
 *   title     the title the teacher's field suggests, in the course language
 *   task      the example task ("Use the example"), in the course language
 *   week      the six row labels of the "Week plan" template (Monday … Friday, the weekend)
 *   weekNote  the line under the week plan ("This is how the lessons go:")
 *   textHint  the placeholder of the phone's text field (an example note)
 */

/**
 * @typedef {{
 *   lang: string,
 *   paths: { teacher: string, phone: string },
 *   title: string, task: string, week: string[], weekNote: string, textHint: string,
 * }} PlakatCourse
 */

const isPath = (/** @type {unknown} */ v) => typeof v === "string" && v.startsWith("/") && !v.endsWith("/");
const isText = (/** @type {unknown} */ v, /** @type {number} */ max) => typeof v === "string" && v.trim().length > 0 && v.length <= max;

/** Checks a course's group-poster part. @param {any} c @returns {PlakatCourse} */
export function definePlakat(c) {
  const problems = [];
  if (typeof c?.lang !== "string" || !c.lang) problems.push("lang");
  for (const k of ["teacher", "phone"]) if (!isPath(c?.paths?.[k])) problems.push(`paths.${k}`);
  if (!isText(c?.title, 60)) problems.push("title");
  if (!isText(c?.task, 400)) problems.push("task");
  if (!Array.isArray(c?.week) || c.week.length !== 6 || !c.week.every((d) => isText(d, 16))) problems.push("week");
  if (!isText(c?.weekNote, 40)) problems.push("weekNote");
  if (!isText(c?.textHint, 60)) problems.push("textHint");
  if (problems.length) throw new Error(`definePlakat: missing or wrong ${problems.join(", ")}`);
  return c;
}
