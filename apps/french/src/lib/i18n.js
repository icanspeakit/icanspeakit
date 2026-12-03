// The interface-language loader: the shared engine's (@icanspeak/core/i18n.js) applied to this
// course's language registry, script fonts, translation CSS and paths, with the review banner.
// The per-course switches (autoUiLang, reviewBanner, i18nAttrVars) are `features` in
// src/course/config.js. Exports: LANGUAGES, getLang, uiLocale, translate, applyLang, setLang,
// loadDict, onLangChange, retranslate, initI18n.
import course from "../course/config.js";
import { createI18n } from "@icanspeak/core/i18n.js";
import { languagesFor, htmlLang, BASE } from "./languages.js";
import { loadScriptFont } from "./scriptFonts.js";
import { applyLangCss } from "./langCss.js";
import { withBase, stripBase, currentPath, rebaseHtml } from "./paths.js";
import { showReviewBanner } from "./reviewBanner.js";

export const { LANGUAGES, getLang, uiLocale, translate, applyLang, setLang, loadDict, onLangChange, retranslate, initI18n } = createI18n({
  languagesFor, htmlLang, BASE,
  loadScriptFont, applyLangCss,
  withBase, stripBase, currentPath, rebaseHtml,
  showReviewBanner,
  features: course.features,
});
