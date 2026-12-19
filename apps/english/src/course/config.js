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
  // Switches documented in packages/core/src/course.js (CourseFeatures).
  // The *NoBase switches are all off: without the base path their links were 404s (icanspeak.it/…
  // instead of icanspeak.it/english/…). htmlDataBase, routeWithBase: English's layout shell as it
  // was (data-base is harmless; the canonical is built with the base).
  features: {
    entrySwitcher: true, entrySlashFree: true, entryLd: true,
    htmlDataBase: true, routeWithBase: true,
    // mistakesNoLang: English's progress family as it was (extract-progress report).
    mistakesNoLang: true,
    // cardsFork: English's flashcard trainer as it was (extract-cards-srs report).
    cardsFork: true,
    // searchFork: English's search overlay as it was (extract-search report).
    searchFork: true,
    // pronunciationLegacy: English's pronunciation family as it was (extract-pronunciation report).
    pronunciationLegacy: true,
    // componentsFork: English's small shared components as they were (extract-components-rest report).
    componentsFork: true,
  },
  // Entry pages per language (packages/core/src/integrations/entry-pages.mjs).
  entryPages: {
    ogLocale: { es: 'es_LA', pt: 'pt_BR', vi: 'vi_VN', hi: 'hi_IN', id: 'id_ID', ru: 'ru_RU' },
    h1Langs: ['de'],
  },
  // The layout shell (@icanspeak/ui). English kept the fork's logo (public/assets/logo.png) in
  // the header and the phone drawer, preloads Fraunces first, and strips only its own suffix
  // from page titles; its palette stays in src/styles/global.css + the theme rules in the
  // shell CSS stubs (nav, site-nav, mobile, mobile3).
  brand: { pill: 'english', pillLang: 'en', forkLogo: true, fontPreload: ['fraunces-latin-900-normal', 'inter-latin-400-normal'] },
  seo: {
    title: 'icanspeak English – practise English for free: Cambridge, IELTS, Trinity',
    description: 'Learn English with real classroom material: free practice for Cambridge English, IELTS, Trinity ISE and the Life in the UK test.',
    ogAlt: 'icanspeak English – learn English for free',
    titleSuffixes: ['icanspeak English'],
  },
  levelAnchor: 'level-',
});
