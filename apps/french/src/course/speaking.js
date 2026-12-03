// The course's part of the pronunciation family (@icanspeak/learn ausspracheCheckFuerDich,
// aussprachePatterns, AusspracheFuerDich; keys in packages/learn/src/speakingCourse.js). Plain data:
// the engine reads it as `virtual:icanspeak/app/course/speaking.js`. The language logic (drill
// patterns, sound tips, word alignment) is the pronunciation plugin, ./pronunciation.js.
export default {
  // the pronunciation check: a finding's „practise now" link (?lang=<id>&drill=<drill>)
  checkPage: "/verification-prononciation",
  // the typical mistakes by first language: a finding's „why" link and the „more mistakes" link
  mistakesPage: "/culture/erreurs",
  // where a drill's „sign in" link leads (?next=<page>)
  loginPath: "/compte",
};
