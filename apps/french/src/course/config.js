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
  // The layout shell (@icanspeak/ui): the course pill, the default title and share card,
  // the level fragment on the grammar hub (/grammaire#niveau-a1).
  brand: { pill: 'français', pillLang: 'fr' },
  seo: {
    title: 'icanspeak French – learn the French of France for free: DELF, DALF, TCF, TEF',
    description: 'Learn French as it is spoken in France, from A1 to C1: free grammar, vocabulary and practice for the DELF, the DALF, the TCF and the TEF.',
    ogAlt: 'icanspeak French – learn the French of France for free',
  },
  levelAnchor: 'niveau-',
});
