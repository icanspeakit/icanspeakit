// @ts-check
/* The per-course part of the picture box (bilderkiste/*, port of deutschacademy 03ee0271,
 * 721faeea, da422281): only its two paths. Each course app has `src/course/bilderkiste.js`,
 * default-exporting `defineBilderkiste({ … })`; the engine reads it as
 * `virtual:icanspeak/app/course/bilderkiste.js`.
 *
 * Keys:
 *   paths    without the base path:
 *     teacher  the teacher's canvas                     /profesores/caja-de-imagenes
 *     phone    the phones' page (QR code, live PIN page) /imagen
 */

/** @typedef {{ paths: { teacher: string, phone: string } }} BilderkisteCourse */

const isPath = (/** @type {unknown} */ v) => typeof v === "string" && v.startsWith("/") && !v.endsWith("/");

/** Checks a course's picture-box part. @param {any} c @returns {BilderkisteCourse} */
export function defineBilderkiste(c) {
  const problems = [];
  for (const k of ["teacher", "phone"]) if (!isPath(c?.paths?.[k])) problems.push(`paths.${k}`);
  if (problems.length) throw new Error(`defineBilderkiste: missing or wrong ${problems.join(", ")}`);
  return c;
}
