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
 * @property {string} siteOrigin  the domain, no trailing slash (same as SITE_ORIGIN in src/lib/paths.js)
 * @property {string} basePath    the base path, no trailing slash (same as BASE_PATH in src/lib/paths.js)
 * @property {string} uiBaseLang  the base interface language, the one without a URL prefix
 * @property {Record<string, boolean>} features  per-course switches (filled by later extract items)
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
  if (problems.length) throw new Error(`course config invalid:\n  ${problems.join('\n  ')}`);
  return Object.freeze({ ...config, features: Object.freeze({ ...(config.features ?? {}) }) });
}
