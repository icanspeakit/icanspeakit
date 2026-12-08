// @ts-check
/* The course-config contract (docs/shared-engine/PLAN.md §2). Each course app has one plain-JS
 * object in `src/course/config.js`, wrapped in defineCourse(); astro.config.mjs, Node scripts and
 * browser code can all import it (no Vite or Astro imports here or there). Engine modules get it
 * either as a factory argument (Node-reachable modules, applied by a stub in the app) or from
 * `virtual:icanspeak/course` (browser modules and .astro components, see ./integration.mjs).
 *
 * Keys grow with the extract items: each item adds the keys its family needs and documents
 * them here. `features` holds the per-course switches that keep today's behaviour where the
 * copies had diverged (PLAN.md §4, behaviour policy). */

/**
 * @typedef {object} CourseConfig
 * @property {string} id          app id: "english" | "spanish" | "french" | "italian" | "portuguese"
 * @property {string} code        ISO 639-1 code of the language being learnt ("en", "es" …)
 * @property {string} locale      BCP 47 locale of the course language ("es-ES")
 * @property {string} name        English name of the course language ("Spanish")
 * @property {string} native      the language's own name ("Español")
 * @property {string} siteOrigin  the domain, no trailing slash (SITE_ORIGIN in src/lib/paths.js comes from here)
 * @property {string} basePath    the base path, no trailing slash (BASE_PATH in src/lib/paths.js, `base` in
 *                                astro.config.mjs come from here)
 * @property {string} uiBaseLang  the base interface language, the one without a URL prefix (BASE in languages.js)
 * @property {string | null} [courseLang]  the course's own language as an interface language: the first-visit
 *                                fallback (COURSE_LANG in languages.js, Layout.astro) where `features.autoUiLang`
 *                                is on; null where the course does not offer its own language as UI
 * @property {CourseFeatures} features  per-course switches that keep today's behaviour where the copies diverged
 * @property {EntryPagesConfig} [entryPages]  the entry pages per language (integrations/entry-pages.mjs)
 * @property {BrandConfig} brand  the course lockup and head assets of the layout shell (@icanspeak/ui)
 * @property {SeoConfig} seo      the layout's default title, description and share-card text
 * @property {string} levelAnchor the prefix of a level's fragment on the grammar hub ("nivel-" → /gramatica#nivel-a1)
 *
 * The course's URLs (slug tables and the named section paths such as progress, account, quizHost)
 * are not here but in `src/course/routes.js` (shape: RouteTables in ./routes.js).
 */

/**
 * The switches (all off unless a course sets them). Each one names the course(s) whose copy had the
 * behaviour when the copies were merged (docs/shared-engine/PLAN.md §4).
 * @typedef {object} CourseFeatures
 * @property {boolean} [autoUiLang]    i18n getLang(): with no stored choice, use `data-lang-auto` (set by
 *                                     Layout.astro from the browser language or courseLang). Spanish, French.
 *                                     Also brings the one-time "Show this page in English instead?" row
 *                                     (@icanspeak/ui LanguageBack.astro) on a first visit shown in another language.
 * @property {boolean} [reviewBanner]  i18n applyLang(): show the "needs a native speaker's review" note
 *                                     (src/lib/reviewBanner.js). Spanish, French.
 * @property {boolean} [i18nAttrVars]  i18n: [data-i18n-attr] strings get the element's data-i18n-vars, not
 *                                     only the page globals. French.
 * @property {boolean} [touchpointsNoBase]  touchpoints.js: the hint's link is the bare slug, without the base
 *                                     path (a latent bug: it leaves the course). English. Off = withBase(), as in
 *                                     the other four courses.
 * @property {boolean} [entrySwitcher] entry pages: a build-time language switcher (nav.ep-langs) at the top of
 *                                     every version of an entry page. English, French.
 * @property {boolean} [entrySlashFree] entry pages: hreflang URLs without a trailing slash (the canonical's
 *                                     form; off = the home keeps its slash). English, French.
 * @property {boolean} [entryLd]       entry pages: a copy's JSON-LD gets its language, URL, title and FAQ.
 *                                     English, French, Spanish.
 * @property {boolean} [learnShellNoBase] LearnShell.astro (progress page): the rows' links and rule HTML
 *                                     without the base path, the address bar written without it (latent bugs:
 *                                     the links leave the course). English. Off = withBase()/rebaseHtml().
 * @property {boolean} [routeWithBase] Layout.astro: the canonical / og:url / hub-photo route keeps the base
 *                                     path (the home's canonical without its slash, a canonical on /404).
 *                                     English. Off = the path without the base, as in the other four.
 * @property {boolean} [htmlDataBase]  Layout.astro: `data-base` (the base path) on <html>. English.
 * @property {boolean} [clickNoBaseNet] Layout.astro: the inline click handler without the safety net that
 *                                     puts the base in front of a root-absolute href a script wrote (the older
 *                                     handler). English. Off = with the net, as in the other four.
 * @property {boolean} [navActiveNoBase] SiteNav.astro: the progress / step-by-step icons compare the path WITH
 *                                     the base, so they are never marked aria-current (a latent bug). English.
 *                                     Off = stripBase(), as in the other four.
 * @property {boolean} [progressNoBase] progress family (@icanspeak/learn): nextStep / NextStepCta, the exam
 *                                     dashboard's links and the mistakes page's address bar without the base
 *                                     path (latent bugs: the links leave the course). English. Off =
 *                                     withBase()/stripBase(), as in the other four.
 * @property {boolean} [mistakesNoLang] FehlerSprache.astro: the wrong/right pair gets no lang attribute (off =
 *                                     `brand.pillLang` on it, except pronunciation mistakes). English.
 * @property {boolean} [lernZaehler]   practice counter (@icanspeak/learn lernZaehler.js, lernTageSync.js,
 *                                     LernZaehlerBlock.astro): send the anonymous per-exercise report, read
 *                                     the totals for the home-page block, and merge a signed-in learner's
 *                                     days with public.lern_tage. Off in every course until Edgar applies
 *                                     the lern_zaehler / lern_tage migrations (port-lernzaehler).
 * @property {boolean} [cardsFork]     cards family (@icanspeak/learn wortschatz-app, VokabelTrainer, LernsetPicker,
 *                                     cardLangPicker): the German fork's trainer as it was: the "Erklärung auf
 *                                     Deutsch" toggle (card language "de"), lang="de" and German labels on the
 *                                     course-language text ("oder auch:", the "Deutsch" side), "Level" (not
 *                                     "Stufe") and no i18n key on the side list, the print link based at build
 *                                     time. English. Off = the Romance courses' trainer (lang = brand.pillLang).
 * @property {boolean} [cardsNoBase]   cards family: the gloss/lexicon fetches, deckSwap's fetch and address bar,
 *                                     the trainer's address bar and pictures, the class-chip link, the side
 *                                     list's recent rows and the sign-in `next` without the base path (latent
 *                                     bugs). English. Off = withBase()/stripBase(), as in the other four.
 * @property {boolean} [grammarNoBase] grammar workspace family (@icanspeak/learn practicePicker, TopicRail,
 *                                     practiceWorkspace): the practice picker's resume rows, the topic rail's
 *                                     "continue" link (and its is-this-page check) and the sign-in `next`
 *                                     without the base path (latent bugs). English. Off = withBase()/stripBase()
 *                                     and location.pathname, as in the other four.
 * @property {boolean} [searchNoBase]  search overlay (@icanspeak/learn SiteSearch.astro): the result links without
 *                                     the base path (a latent bug: they leave the course). English. Off = withBase().
 * @property {boolean} [searchFork]    search overlay: lang="de" on the verb preview and the reference rows (the
 *                                     German fork's markup). English. Off = `brand.pillLang` on the verb preview.
 * @property {boolean} [einfachNoBase] step-by-step path (@icanspeak/learn einfach-view): the ⌂ home button and the
 *                                     "More about this in the course" link (`/<unit.grammar>`) without the base
 *                                     path (latent bugs: they leave the course). English. Off = withBase(), and
 *                                     the link only from the page's `grammarPath`, as in the other four.
 * @property {boolean} [examRailNoBase] exam family (@icanspeak/learn ExamRail.astro): the current exam is found
 *                                     by comparing the hrefs with the path WITH the base (a latent bug: no tab is
 *                                     ever marked). English. Off = stripBase(). The exams' texts, slots and
 *                                     slugs are `src/course/exams.js` (packages/learn/src/exam/course.js).
 * @property {boolean} [pronunciationLegacy] pronunciation family (@icanspeak/learn): English's copies as they
 *                                     were. Latent base-path bugs: a finding's practise/why links without the
 *                                     base, the address bar rewritten without it (currentPath), the intonation
 *                                     page's fetch and the pronunciation page's recordings resolved without it;
 *                                     and: the drill words without a lang attribute, the sign-in link's `next`
 *                                     with the base, the rule column's recordings through withBase(). English.
 *                                     Off = as the other four. The pages are `src/course/speaking.js`
 *                                     (packages/learn/src/speakingCourse.js), the language logic the
 *                                     pronunciation plugin.
 * @property {boolean} [componentsFork] the small shared components (@icanspeak/ui CaseMap, MascotComic, VocabList,
 *                                     TextWithTranslation, RwStrip; @icanspeak/learn UiText, ZitatCard): the German
 *                                     fork's markup as it was: lang="de" on the course-language text of CaseMap,
 *                                     MascotComic, VocabList and UiText, no lang on TextWithTranslation and RwStrip,
 *                                     ZitatCard's "easy" label keyed lid.fk.level.easy. English. Off = `brand.pillLang`
 *                                     on that text (ZitatCard: `code`), the label keyed zitate.card.easyLabel. The
 *                                     links these components need are `src/course/components.js`.
 */

/**
 * The course lockup ("i canspeak!" wordmark + the yellow course pill) and the head assets.
 * @typedef {object} BrandConfig
 * @property {string} pill        the pill's text, the course language's own name in lower case ("español")
 * @property {string} pillLang    the pill's lang attribute ("es", "pt-PT")
 * @property {boolean} [forkLogo] the course has no lockup of its own yet: Header shows the German fork's
 *                                logo (public/assets/logo.png), the phone drawer the bare wordmark. English.
 * @property {'lockup' | 'wordmark'} [footerLogo]  SiteFooter's logo: "lockup" (default: light and dark
 *                                wordmark written out, slim footer too, ES/FR/EN) or "wordmark" (the
 *                                <Wordmark/> component, the slim footer with the light wordmark only, IT/PT)
 * @property {string} [faviconVersion]  the `?v=` of the favicon links (default "3"; "5" in IT/PT)
 * @property {string[]} [fontPreload]   the fonts preloaded in <head>, in order (file names under
 *                                public/fonts/icanspeak/, without .woff2); default Inter 400, then Fraunces 900
 */

/**
 * @typedef {object} SeoConfig
 * @property {string} title        Layout's default <title> (pages without their own)
 * @property {string} description  Layout's default meta description
 * @property {string} ogAlt        og:image:alt of the default share card
 * @property {string[]} [titleSuffixes]  the suffixes cut from a title for the page's name in the breadcrumb
 *                                 JSON-LD (default [`icanspeak <name>`, "icanspeak"])
 */

/**
 * @typedef {object} EntryPagesConfig
 * @property {Record<string, string>} [ogLocale]  og:locale per entry language code (else its hreflang)
 * @property {string[]} [h1Langs]  lang attributes removed from an H1 that gets its own text (default: [uiBaseLang])
 */

const REQUIRED = /** @type {const} */ (['id', 'code', 'locale', 'name', 'native', 'siteOrigin', 'basePath', 'uiBaseLang']);

/**
 * Checks the shape of a course config and freezes it. Throws on a missing or malformed key, so
 * a broken config stops the build instead of rendering a half-configured site.
 * @param {CourseConfig} config
 * @returns {Readonly<CourseConfig>}
 */
export function defineCourse(config) {
  const problems = [];
  for (const key of REQUIRED) {
    if (typeof config?.[key] !== 'string' || !config[key]) problems.push(`${key}: missing`);
  }
  if (config?.basePath && (!config.basePath.startsWith('/') || config.basePath.endsWith('/')))
    problems.push(`basePath: "${config.basePath}" must start with / and have no trailing slash`);
  if (config?.siteOrigin && (!/^https?:\/\//.test(config.siteOrigin) || config.siteOrigin.endsWith('/')))
    problems.push(`siteOrigin: "${config.siteOrigin}" must be an origin with no trailing slash`);
  if (config?.courseLang != null && (typeof config.courseLang !== 'string' || !/^[a-z]{2,3}$/.test(config.courseLang)))
    problems.push(`courseLang: "${config.courseLang}" must be a language code or null`);
  for (const key of ['pill', 'pillLang']) if (typeof config?.brand?.[key] !== 'string' || !config.brand[key]) problems.push(`brand.${key}: missing`);
  if (config?.brand?.footerLogo != null && !['lockup', 'wordmark'].includes(config.brand.footerLogo))
    problems.push(`brand.footerLogo: "${config.brand.footerLogo}" must be "lockup" or "wordmark"`);
  for (const key of ['title', 'description', 'ogAlt']) if (typeof config?.seo?.[key] !== 'string' || !config.seo[key]) problems.push(`seo.${key}: missing`);
  if (typeof config?.levelAnchor !== 'string' || !/^[a-z-]+$/.test(config.levelAnchor)) problems.push('levelAnchor: missing (e.g. "nivel-")');
  if (config && 'touchpoints' in config)
    problems.push('touchpoints: moved to sections.progress / sections.vocabulary in src/course/routes.js');
  if (problems.length) throw new Error(`course config invalid:\n  ${problems.join('\n  ')}`);
  return Object.freeze({
    ...config,
    features: Object.freeze({ ...(config.features ?? {}) }),
    brand: Object.freeze({ footerLogo: 'lockup', faviconVersion: '3', fontPreload: ['inter-latin-400-normal', 'fraunces-latin-900-normal'], ...config.brand }),
    seo: Object.freeze({ titleSuffixes: [`icanspeak ${config.name}`, 'icanspeak'], ...config.seo }),
  });
}
