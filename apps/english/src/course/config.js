// @ts-check
/* This course's config for the shared engine (@icanspeak/core, docs/shared-engine/PLAN.md §2).
 * Plain JS with no Vite or Astro imports: astro.config.mjs, Node scripts and browser code can
 * all import it; engine components read it as `virtual:icanspeak/course`. The keys are
 * documented in packages/core/src/course.js. src/lib/paths.js is built from
 * siteOrigin/basePath/uiBaseLang here (change the base here, nowhere else). */
import { defineCourse } from '@icanspeak/core/course.js';

export default defineCourse({
  id: 'english',
  code: 'en',
  locale: 'en-GB',
  name: 'English',
  native: 'English',
  siteOrigin: 'https://icanspeak.it',
  basePath: '/english',
  uiBaseLang: 'en',
  // The course's own language as an interface language (COURSE_LANG in src/lib/languages.js).
  courseLang: null,
  // Pages the onboarding hints link to (@icanspeak/core/touchpoints.js).
  touchpoints: { progress: '/progress', vocabulary: '/vocabulary' },
  // Switches documented in packages/core/src/course.js (CourseFeatures).
  // touchpointsNoBase: English's hint links had no base path; kept as it was (fix: drop the switch).
  features: { touchpointsNoBase: true },
});
