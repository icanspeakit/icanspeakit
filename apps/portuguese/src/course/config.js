// @ts-check
/* This course's config for the shared engine (@icanspeak/core, docs/shared-engine/PLAN.md §2).
 * Plain JS with no Vite or Astro imports: astro.config.mjs, Node scripts and browser code can
 * all import it; engine components read it as `virtual:icanspeak/course`. The keys are
 * documented in packages/core/src/course.js. src/lib/paths.js is built from
 * siteOrigin/basePath/uiBaseLang here (change the base here, nowhere else). */
import { defineCourse } from '@icanspeak/core/course.js';

export default defineCourse({
  id: 'portuguese',
  code: 'pt',
  locale: 'pt-PT',
  name: 'Portuguese',
  native: 'Português',
  siteOrigin: 'https://icanspeak.it',
  basePath: '/portugues',
  uiBaseLang: 'en',
  // The course's own language as an interface language (COURSE_LANG in src/lib/languages.js).
  courseLang: null,
  // Switches documented in packages/core/src/course.js (CourseFeatures).
  features: {},
  // Entry pages per language (packages/core/src/integrations/entry-pages.mjs).
  entryPages: {
    ogLocale: { de: 'de_DE', es: 'es_ES', fr: 'fr_FR', pt: 'pt_BR', it: 'it_IT', ru: 'ru_RU' },
    h1Langs: ['de', 'es'],
  },
  // The layout shell (@icanspeak/ui): the course pill, the footer logo (the <Wordmark/>
  // component, as before), the favicon version, the default title and share card, the level
  // fragment on the grammar hub (/gramatica#nivel-a1).
  brand: { pill: 'português', pillLang: 'pt-PT', footerLogo: 'wordmark', faviconVersion: '5' },
  seo: {
    title: 'icanspeak Portuguese – learn European Portuguese for free: CIPLE and the CAPLE exams',
    description: 'Learn Portuguese as it is spoken in Portugal, from A1 to C1: free grammar, vocabulary, practice for CIPLE A2 and the other CAPLE exams, and the Portuguese you need for life in Portugal.',
    ogAlt: 'icanspeak Portuguese – learn European Portuguese for free',
  },
  levelAnchor: 'nivel-',
});
