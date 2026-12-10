// The interface-language loader (shared engine, docs/shared-engine/PLAN.md §2). Each course's
// src/lib/i18n.js applies createI18n() to its languages.js, scriptFonts.js, langCss.js, paths.js
// (and reviewBanner.js) and keeps the old exports, so every caller imports it unchanged.
//
// The per-course differences that existed when the five copies were merged are switches in the
// course config's `features`:
//   autoUiLang    (Spanish, French) a first visit with no stored choice uses the language
//                 Layout.astro picked before the first paint (`data-lang-auto` on <html>: the
//                 browser's language, else the course's own one, COURSE_LANG)
//   reviewBanner  (Spanish, French) applyLang() shows/hides the "needs a native speaker's
//                 review" note (reviewBanner.js) on every switch
//   i18nAttrVars  (French) [data-i18n-attr] strings get the element's own data-i18n-vars on top
//                 of the page globals, like [data-i18n] and [data-i18n-html] do

/**
 * @param {object} deps
 * @param {(surface: string) => Array<{ code: string, native: string, dir: string }>} deps.languagesFor
 * @param {(code: string) => string} deps.htmlLang
 * @param {string} deps.BASE                     the base interface language
 * @param {(code: string) => void} deps.loadScriptFont
 * @param {(code: string) => void} deps.applyLangCss
 * @param {(path: string) => string} deps.withBase
 * @param {(pathname: string) => string} deps.stripBase
 * @param {() => string} deps.currentPath
 * @param {(html: string) => string} deps.rebaseHtml
 * @param {((code: string) => void) | null} [deps.showReviewBanner]  needed with features.reviewBanner
 * @param {{ autoUiLang?: boolean, reviewBanner?: boolean, i18nAttrVars?: boolean }} [deps.features]
 */
export function createI18n({
  languagesFor, htmlLang, BASE,
  loadScriptFont, applyLangCss,
  withBase, stripBase, currentPath, rebaseHtml,
  showReviewBanner = null,
  features = {},
}) {
  const AUTO_UI_LANG = !!features.autoUiLang;
  const ATTR_VARS = !!features.i18nAttrVars;
  const reviewBanner = features.reviewBanner ? showReviewBanner : null;
  if (features.reviewBanner && typeof showReviewBanner !== "function")
    throw new Error("i18n: features.reviewBanner needs showReviewBanner (src/lib/reviewBanner.js)");

  /** The interface languages, from the registry (src/lib/languages.js), in menu order. */
  // `htmlLang` is what <html lang> says: the code, or its hreflang where the registry has one
  // (a regional tag such as pt-BR, so screen readers and hyphenation pick the right variety).
  const LANGUAGES = languagesFor("ui").map((l) => ({ code: l.code, label: l.native, dir: l.dir, htmlLang: htmlLang(l.code) }));

  const STORAGE_KEY = "da_lang";
  // The base file (public/i18n/en.json) is the source of truth: every key exists there, and
  // the built HTML is English (scripts/prerender-i18n.mjs). Other languages are layered over
  // it. See mergedDict().
  const BASE_LANG = BASE;
  const dictCache = {};
  const mergedCache = {};
  const listeners = new Set();

  function getLang() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && LANGUAGES.some((l) => l.code === saved)) return saved;
    } catch {}
    if (AUTO_UI_LANG) {
      // No choice yet: what Layout.astro picked before the first paint (the browser's language,
      // else the course's own one). Not stored, so it is not a choice.
      const auto = typeof document !== "undefined" ? document.documentElement.getAttribute("data-lang-auto") : null;
      if (auto && LANGUAGES.some((l) => l.code === auto)) return auto;
    }
    return BASE_LANG;
  }

  /** The BCP 47 locale for Intl date and number display in the current interface language
   *  (ru → «20 ноября»). English stays en-GB, the courses' own convention. Machine formats
   *  (sv-SE / en-CA for YYYY-MM-DD keys) must not use this. */
  const uiLocale = () => {
    const code = getLang();
    return code === "en" ? "en-GB" : htmlLang(code);
  };

  // The promise is what is cached, not the result: several scripts ask for the same language
  // while the page loads, and each of them used to download its own copy of the file
  // (port of deutschacademy 57474b75).
  function loadDict(code) {
    dictCache[code] ??= fetch(withBase(`/i18n/${code}.json`)).then((res) => res.json()).catch(() => ({}));
    return dictCache[code];
  }

  function interpolate(str, vars) {
    if (!vars) return str;
    return str.replace(/\{(\w+)\}/g, (m, key) => (key in vars ? String(vars[key]) : m));
  }

  function translate(dict, key, vars) {
    const str = dict[key];
    if (str == null) return key;
    return interpolate(str, vars);
  }

  // Numbers the site derives from its data (src/lib/inventory.js), set on <html> by Layout:
  // any string may say {grammarTopics} without each element carrying the value. Named, not
  // {n}: {n} is every counter's own per-element var, and a global one would mask a missing one.
  function globalVars() {
    try {
      return JSON.parse(document.documentElement.dataset.i18nGlobals || "{}");
    } catch {
      return {};
    }
  }

  function varsOf(el, globals) {
    return el.dataset.i18nVars ? { ...globals, ...JSON.parse(el.dataset.i18nVars) } : globals;
  }

  function applyToDom(dict) {
    const globals = globalVars();
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const vars = varsOf(el, globals);
      const val = translate(dict, key, vars);
      if (dict[key] == null) return;
      // Markup in the server text (an underlined article) stays while the words are the same:
      // German repaints the German it already has, and comes back after a switch away.
      if (el.__i18nHtml === undefined) el.__i18nHtml = el.firstElementChild ? [el.textContent, el.innerHTML] : null;
      if (el.__i18nHtml && val === el.__i18nHtml[0]) { if (el.innerHTML !== el.__i18nHtml[1]) el.innerHTML = el.__i18nHtml[1]; }
      else el.textContent = val;
    });
    // Same as [data-i18n], but sets innerHTML instead of textContent — for the rare string that
    // must keep an embedded tag (e.g. a link) in place across languages. Dict values here are
    // authored by us, never user input, so trusting them as HTML is safe.
    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
      const key = el.getAttribute("data-i18n-html");
      const vars = varsOf(el, globals);
      // rebaseHtml: dictionary links are written as site paths ("/grammar"); they live under the base.
      if (dict[key] != null) el.innerHTML = rebaseHtml(translate(dict, key, vars));
    });
    document.querySelectorAll("[data-i18n-attr]").forEach((el) => {
      el.getAttribute("data-i18n-attr").split(";").forEach((pair) => {
        const [attr, key] = pair.split(":").map((s) => s.trim());
        if (!attr || !key || dict[key] == null) return;
        el.setAttribute(attr, translate(dict, key, ATTR_VARS ? varsOf(el, globals) : globals));
      });
    });
  }

  // A translation file that is missing a key used to mean "leave the element alone", which
  // only looks right on a first paint, when the element still holds its server text. After one
  // switch it is stale. Layering the target language over the base makes the fallback the base
  // language wherever it is, no matter what was painted before.
  async function mergedDict(code) {
    if (mergedCache[code]) return mergedCache[code];
    if (code === BASE_LANG) {
      mergedCache[code] = await loadDict(BASE_LANG);
      return mergedCache[code];
    }
    const [base, own] = await Promise.all([loadDict(BASE_LANG), loadDict(code)]);
    mergedCache[code] = { ...base, ...own };
    return mergedCache[code];
  }

  async function applyLang(code) {
    const lang = LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];
    document.documentElement.lang = lang.htmlLang ?? lang.code;
    document.documentElement.dir = lang.dir;
    // Arabic, Tigrinya, Hindi …: the Noto face for that script, declared only now.
    loadScriptFont(lang.code);
    // Which translation spans show for this language (langCss.js).
    applyLangCss(lang.code);
    // The course's own language is a draft until a native speaker has read it (reviewBanner.js).
    if (reviewBanner) reviewBanner(lang.code);
    const dict = await mergedDict(lang.code);
    applyToDom(dict);
    listeners.forEach((fn) => fn(lang.code, dict));
    return dict;
  }

  function setLang(code) {
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {}
    // An entry page with its own URL per language (/es/, /pt-br/preise …, see
    // src/integrations/entry-pages.mjs) lists its siblings as <link rel="alternate" hreflang>:
    // choosing a language there goes to that language's page instead of repainting this one.
    const lang = LANGUAGES.find((l) => l.code === code);
    const sibling = lang && document.querySelector(`link[rel="alternate"][hreflang="${lang.htmlLang ?? code}"]`);
    if (sibling) {
      const target = new URL(sibling.getAttribute("href"), location.href);
      if (stripBase(target.pathname).replace(/\/$/, "") !== currentPath().replace(/\/$/, "")) {
        location.assign(target.pathname + location.search + location.hash);
        return Promise.resolve(null);
      }
    }
    return applyLang(code);
  }

  function onLangChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /** Translate markup that arrived after the language was applied (a deck swapped in place). */
  function retranslate() {
    return mergedDict(getLang()).then(applyToDom);
  }

  function initI18n() {
    // An entry-only copy (/vi/downloads …, registry `entryOnly`) is already rendered in its language
    // at build time and has no full dictionary to repaint it from: leave it as it is.
    const entry = typeof document !== "undefined" ? document.documentElement.getAttribute("data-entry-lang") : null;
    if (entry && !LANGUAGES.some((l) => l.code === entry)) return Promise.resolve(null);
    return applyLang(getLang());
  }

  return { LANGUAGES, getLang, uiLocale, translate, applyLang, setLang, loadDict: mergedDict, onLangChange, retranslate, initI18n };
}
