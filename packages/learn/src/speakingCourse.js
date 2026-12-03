// The course's part of the pronunciation family: src/course/speaking.js in each app (plain data;
// the engine reads it as `virtual:icanspeak/app/course/speaking.js`). Documentation only: the
// keys, and who reads them.
//
// @typedef {object} SpeakingCourse
// @property {string} checkPage     the pronunciation check (aussprachePatterns.js practiceHref:
//                                  a finding's „practise now" link, ?lang=<id>&drill=<drill>)
// @property {string} mistakesPage  the typical mistakes by first language (aussprachePatterns.js
//                                  whyHref, ausspracheCheckFuerDich.js „more mistakes" link)
// @property {string} loginPath     where a drill's „sign in" link leads (AusspracheFuerDich.astro)
//
// The rest comes from elsewhere: the voice is course.locale (and course.code for any voice of the
// language), lang attributes are course.brand.pillLang, the language logic (drill patterns, sound
// tips, word alignment, the article-less word, question words) is the pronunciation plugin
// (src/course/pronunciation.js, @icanspeak/core/language.js), English's differences are
// features.pronunciationLegacy (packages/core/src/course.js).
export {};
