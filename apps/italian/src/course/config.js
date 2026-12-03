// @ts-check
/* This course's config for the shared engine (@icanspeak/core, docs/shared-engine/PLAN.md §2).
 * Plain JS with no Vite or Astro imports: astro.config.mjs, Node scripts and browser code can
 * all import it; engine components read it as `virtual:icanspeak/course`. The keys are
 * documented in packages/core/src/course.js. src/lib/paths.js is built from
 * siteOrigin/basePath/uiBaseLang here (change the base here, nowhere else). */
import { defineCourse } from '@icanspeak/core/course.js';

export default defineCourse({
  id: 'italian',
  code: 'it',
  locale: 'it-IT',
  name: 'Italian',
  native: 'Italiano',
  siteOrigin: 'https://icanspeak.it',
  basePath: '/italiano',
  uiBaseLang: 'en',
  // The course's own language as an interface language (COURSE_LANG in src/lib/languages.js).
  courseLang: null,
  // Switches documented in packages/core/src/course.js (CourseFeatures).
  features: {},
  // Entry pages per language (packages/core/src/integrations/entry-pages.mjs).
  entryPages: {
    ogLocale: { de: 'de_DE', fr: 'fr_FR', pt: 'pt_BR', es: 'es_ES', ru: 'ru_RU' },
    h1Langs: ['de', 'es'],
  },
  // The layout shell (@icanspeak/ui): the course pill, the footer logo (the <Wordmark/>
  // component, as before), the favicon version, the default title and share card, the level
  // fragment on the grammar hub (/grammatica#livello-a1).
  brand: { pill: 'italiano', pillLang: 'it', footerLogo: 'wordmark', faviconVersion: '5' },
  seo: {
    title: 'icanspeak Italian – learn Italian for free, A1 to C1: CILS, CELI, PLIDA, CERT.IT',
    description: 'Learn standard Italian from A1 to C1 for life, work and citizenship in Italy: free grammar, vocabulary and practice for CILS, CELI, PLIDA and CERT.IT.',
    ogAlt: 'icanspeak Italian – learn Italian for free',
  },
  levelAnchor: 'livello-',
});
