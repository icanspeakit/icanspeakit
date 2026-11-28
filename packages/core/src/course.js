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
  if (config && 'touchpoints' in config)
    problems.push('touchpoints: moved to sections.progress / sections.vocabulary in src/course/routes.js');
  if (problems.length) throw new Error(`course config invalid:\n  ${problems.join('\n  ')}`);
  return Object.freeze({
    ...config,
    features: Object.freeze({ ...(config.features ?? {}) }),
  });
}
