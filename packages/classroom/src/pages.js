// @ts-check
/* The classroom pages the engine injects (extract-pages-eval, docs/shared-engine/PLAN.md §6): the
 * teacher's and the phones' side of the picture box, the group poster and the writing board. Every
 * course had the same eight-line page file for each of the six; now there is none, and the course's
 * own paths (src/course/bilderkiste.js, plakat.js, schreibtafel.js: `paths.teacher`, `paths.phone`)
 * are the routes. The app lists them in src/course/pages.js; `@icanspeak/core/integration` calls
 * Astro's injectRoute for each entry, and the checks that read src/pages (check-links, the English
 * redirects) read that list too.
 *
 * Plain Node, no imports: astro.config.mjs and the check scripts load it. */

/** @typedef {{ pattern: string, entrypoint: string }} InjectedPage */

const C = "@icanspeak/classroom/components/";

/**
 * @param {{ bilderkiste: { paths: { teacher: string, phone: string } },
 *           plakat: { paths: { teacher: string, phone: string } },
 *           schreibtafel: { paths: { teacher: string, phone: string } } }} course
 * @returns {InjectedPage[]}
 */
export function classroomPages({ bilderkiste, plakat, schreibtafel }) {
  return [
    { pattern: bilderkiste.paths.teacher, entrypoint: `${C}BilderkisteLehrkraft.astro` },
    { pattern: bilderkiste.paths.phone, entrypoint: `${C}BilderkisteHandy.astro` },
    { pattern: plakat.paths.teacher, entrypoint: `${C}PlakatLehrkraft.astro` },
    { pattern: plakat.paths.phone, entrypoint: `${C}PlakatHandy.astro` },
    { pattern: schreibtafel.paths.teacher, entrypoint: `${C}SchreibtafelLehrkraft.astro` },
    { pattern: schreibtafel.paths.phone, entrypoint: `${C}SchreibtafelHandy.astro` },
  ];
}
