// @ts-check
/* This course's config for the shared engine (@icanspeak/core, docs/shared-engine/PLAN.md §2).
 * Plain JS with no Vite or Astro imports: astro.config.mjs, Node scripts and browser code can
 * all import it; engine components read it as `virtual:icanspeak/course`. The keys are
 * documented in packages/core/src/course.js. src/lib/paths.js is built from
 * siteOrigin/basePath/uiBaseLang here (change the base here, nowhere else). */
import { defineCourse } from '@icanspeak/core/course.js';

export default defineCourse({
  id: 'french',
  code: 'fr',
  locale: 'fr-FR',
  name: 'French',
  native: 'Français',
  siteOrigin: 'https://icanspeak.it',
  basePath: '/francais',
  uiBaseLang: 'en',
  // The course's own language as an interface language (COURSE_LANG in src/lib/languages.js).
  courseLang: 'fr',
  // Switches documented in packages/core/src/course.js (CourseFeatures).
  features: { autoUiLang: true, reviewBanner: true, i18nAttrVars: true, entrySwitcher: true, entrySlashFree: true, entryLd: true },
  // Entry pages per language (packages/core/src/integrations/entry-pages.mjs).
  entryPages: {
    ogLocale: { de: 'de_DE', es: 'es_ES', pt: 'pt_BR', it: 'it_IT', ru: 'ru_RU' },
    h1Langs: ['de'],
  },
});
