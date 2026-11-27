// The CSS that shows a translation in the interface language and hides the rest: the shared
// engine's (@icanspeak/core/langCss.js). Layout.astro inlines langRules' source for the first
// paint; applyLang() in i18n.js calls applyLangCss() on every switch.
export { langRules, applyLangCss } from "@icanspeak/core/langCss.js";
