// @ts-check
/* Where a course site lives (shared engine, docs/shared-engine/PLAN.md §2). Each course app's
 * `src/lib/paths.js` is a stub that applies this factory to its `src/course/config.js`, so
 * astro.config.mjs, the build integrations, Node scripts and browser modules keep importing
 * `src/lib/paths.js` unchanged. Plain JS with no Astro or Vite imports.
 *
 * A course is served under a base path (`base` in astro.config.mjs, from BASE_PATH here); the
 * domain root belongs to another site. So no URL may be root-absolute on its own: every link,
 * asset, fetch, canonical, hreflang, sitemap and llms.txt URL goes through these helpers.
 * With basePath "/espanol":
 *
 *   withBase("/gramatica")          → "/espanol/gramatica"
 *   withBase("/")                   → "/espanol/"
 *   withBase("/espanol/x")          → "/espanol/x"        (idempotent)
 *   stripBase("/espanol/gramatica") → "/gramatica"        (for comparing location.pathname)
 *   currentPath()                   → location.pathname without the base
 *   absoluteUrl("/gramatica")       → "https://icanspeak.it/espanol/gramatica"
 *   langPath("de", "/gramatica")    → "/espanol/de/gramatica" (UI-language prefix after the base)
 *   rebaseHtml(html)                → every root-absolute href/src/action/srcset/url()/refresh
 *                                     in an HTML string moved under the base
 *
 * Change the base in the course's src/course/config.js (and nowhere else).
 * `pnpm check:base` (scripts/check-base.mjs) fails the build output on any root-absolute URL
 * outside the base. */

/* rebaseHtml: the attributes a browser resolves as URLs. data-* attributes are not touched;
 * scripts that navigate with one pass it through withBase() themselves. */
const ATTR_RE = /(\s(?:href|src|action|formaction|poster|xlink:href)\s*=\s*)(["'])(\/(?!\/)[^"']*)\2/gi;
const SRCSET_RE = /(\s(?:srcset|imagesrcset)\s*=\s*)(["'])([^"']*)\2/gi;
const CSS_URL_RE = /url\(\s*(&quot;|["']?)(\/(?!\/)[^)"'&]*)\1\s*\)/gi;
const REFRESH_RE = /(<meta\s[^>]*http-equiv=["']refresh["'][^>]*content=["'][^"']*?url=)(\/(?!\/)[^"']*)/gi;

/** A root-absolute path ("/x", not "//host" or "x" or "https://…"). @param {unknown} p */
export const isRootPath = (p) => typeof p === 'string' && p.startsWith('/') && !p.startsWith('//');

/**
 * The path helpers of one course.
 * @param {{ siteOrigin: string, basePath: string, uiBaseLang: string }} course
 */
export function createPaths({ siteOrigin, basePath, uiBaseLang }) {
  /** The domain, no trailing slash. */
  const SITE_ORIGIN = siteOrigin;
  /** The base path, no trailing slash. */
  const BASE_PATH = basePath;
  /** The base language of the interface (src/lib/languages.js BASE); it has no URL prefix. */
  const BASE_LANG = uiBaseLang;

  /** @param {string} p */
  const isBased = (p) =>
    p === BASE_PATH || p.startsWith(BASE_PATH + '/') || p.startsWith(BASE_PATH + '?') || p.startsWith(BASE_PATH + '#');

  /**
   * The path under the base. Leaves anything that is not root-absolute alone (full URLs,
   * relative paths, "#top", "mailto:"), and a path that already carries the base.
   * @template T @param {T} path @returns {T}
   */
  function withBase(path) {
    if (!isRootPath(path)) return path;
    const p = /** @type {string} */ (/** @type {unknown} */ (path));
    if (isBased(p)) return path;
    return /** @type {T} */ (/** @type {unknown} */ (BASE_PATH + p));
  }

  /** The site path of a pathname that may carry the base: "<base>/x" → "/x", "<base>" and
   *  "<base>/" → "/". Anything else comes back unchanged. @param {string} pathname */
  function stripBase(pathname) {
    if (typeof pathname !== 'string') return pathname;
    if (pathname === BASE_PATH || pathname === BASE_PATH + '/') return '/';
    if (pathname.startsWith(BASE_PATH + '/')) return pathname.slice(BASE_PATH.length);
    return pathname;
  }

  /** location.pathname without the base (browser only; "/" elsewhere). */
  function currentPath() {
    return typeof location === 'undefined' ? '/' : stripBase(location.pathname);
  }

  /** The full public URL of a site path. @param {string} path */
  function absoluteUrl(path = '/') {
    if (/^[a-z][a-z0-9+.-]*:/i.test(path)) return path;
    return SITE_ORIGIN + withBase(isRootPath(path) ? path : '/' + path);
  }

  /**
   * A site path in one interface language: the base language has no prefix, every other one
   * a prefix after the base (`urlPrefix` in src/lib/languages.js, usually the code).
   * @param {string} lang @param {string} [path]
   */
  function langPath(lang, path = '/') {
    const p = stripBase(path.startsWith('/') ? path : '/' + path);
    if (!lang || lang === BASE_LANG) return withBase(p);
    return withBase(`/${lang}${p === '/' ? '/' : p}`);
  }

  /** Moves every root-absolute URL in an HTML (or CSS) string under the base. Idempotent.
   *  @param {string} html */
  function rebaseHtml(html) {
    if (typeof html !== 'string' || !html.includes('/')) return html;
    return html
      .replace(ATTR_RE, (_, pre, q, url) => `${pre}${q}${withBase(url)}${q}`)
      .replace(SRCSET_RE, (_, pre, q, list) =>
        `${pre}${q}${list.replace(/(^|,\s*)(\/(?!\/)\S*)/g, (/** @type {string} */ m, /** @type {string} */ sep, /** @type {string} */ u) => sep + withBase(u))}${q}`)
      .replace(CSS_URL_RE, (_, q, url) => `url(${q}${withBase(url)}${q})`)
      .replace(REFRESH_RE, (_, pre, url) => pre + withBase(url));
  }

  return { SITE_ORIGIN, BASE_PATH, isRootPath, withBase, stripBase, currentPath, absoluteUrl, langPath, rebaseHtml };
}
