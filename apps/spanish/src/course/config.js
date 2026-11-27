// @ts-check
/* This course's config for the shared engine (@icanspeak/core, docs/shared-engine/PLAN.md §2).
 * Plain JS with no Vite or Astro imports: astro.config.mjs, Node scripts and browser code can
 * all import it; engine components read it as `virtual:icanspeak/course`. The keys are
 * documented in packages/core/src/course.js. siteOrigin/basePath must match src/lib/paths.js
 * (`node scripts/check-engine.mjs` checks it) until paths.js is built from this file. */
import { defineCourse } from '@icanspeak/core/course.js';

export default defineCourse({
  id: 'spanish',
  code: 'es',
  locale: 'es-ES',
  name: 'Spanish',
  native: 'Español',
  siteOrigin: 'https://icanspeak.it',
  basePath: '/espanol',
  uiBaseLang: 'en',
  features: {},
});
