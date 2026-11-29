// @ts-check
/* This course's config for the shared engine (@icanspeak/core, docs/shared-engine/PLAN.md §2).
 * Plain JS with no Vite or Astro imports: astro.config.mjs, Node scripts and browser code can
 * all import it; engine components read it as `virtual:icanspeak/course`. The keys are
 * documented in packages/core/src/course.js. src/lib/paths.js is built from
 * siteOrigin/basePath/uiBaseLang here (change the base here, nowhere else). */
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
  // The course's own language as an interface language (COURSE_LANG in src/lib/languages.js).
  courseLang: 'es',
  // Switches documented in packages/core/src/course.js (CourseFeatures).
  features: { autoUiLang: true, reviewBanner: true, entryLd: true },
  // Entry pages per language (packages/core/src/integrations/entry-pages.mjs).
  entryPages: {
    ogLocale: { de: 'de_DE', fr: 'fr_FR', pt: 'pt_BR', it: 'it_IT', ru: 'ru_RU' },
    h1Langs: ['de', 'es'],
  },
  // The layout shell (@icanspeak/ui): the course pill, the default title and share card,
  // the level fragment on the grammar hub (/gramatica#nivel-a1).
  brand: { pill: 'español', pillLang: 'es' },
  seo: {
    title: 'icanspeak Spanish – learn the Spanish of Spain for free: DELE, SIELE, CCSE',
    description: 'Learn Spanish as it is spoken in Spain, from A1 to C1: free grammar, vocabulary and practice for the DELE, the SIELE and the CCSE.',
    ogAlt: 'icanspeak Spanish – learn the Spanish of Spain for free',
  },
  levelAnchor: 'nivel-',
});
