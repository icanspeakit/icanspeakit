// @ts-check
/* The pages this course gets from the engine instead of a file in src/pages (extract-pages-eval,
 * docs/shared-engine/PLAN.md §6): `@icanspeak/core/integration` injects each { pattern,
 * entrypoint } with Astro's injectRoute. The patterns are this course's own paths, so the
 * localised slugs stay in src/course/. scripts/check-links.mjs (and the English redirects in
 * astro.config.mjs) count these as pages too. Plain Node: astro.config.mjs and the checks load it. */
import { classroomPages } from "@icanspeak/classroom/pages.js";
import bilderkiste from "./bilderkiste.js";
import plakat from "./plakat.js";
import schreibtafel from "./schreibtafel.js";

export default [
  ...classroomPages({ bilderkiste, plakat, schreibtafel }),
];
