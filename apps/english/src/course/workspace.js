// This course's part of the grammar workspace family in @icanspeak/learn (grammarWorkspace,
// practiceWorkspace, GrammarActions, TopicRail): the lang attributes and the few words of the
// course language those modules write, and the rail's exam links. Browser and Astro code only
// (Vite: the engine imports it as `virtual:icanspeak/app/course/workspace.js`). Paths are without
// the base path. Shape: WorkspaceCourse in packages/learn/src/workspaceCourse.js.
//
// Kept as the German fork had it (extract-grammar-workspace report): lang="de" and "die" on the
// learner's pick, the focus plural and the "Also right" line, and the sign-in link /anmelden.

export default {
  // lang of the course-language sentences and words (practiceWorkspace: the prompt, the done
  // table's word), of the learner's wrong pick and the focus card's plural.
  textLang: "en-GB",
  pickLang: "de",
  // The done table's plural article, and what goes before the plural on the focus card.
  pluralArticle: "die",
  focusPluralPrefix: "die ",
  // "Also right: …" under a fill-in item: the line's lang and how one answer is quoted.
  alsoRight: { lang: "de", quote: (html) => `„${html}“` },
  // Where "Sign in and save" leads.
  signIn: "/anmelden",
  // GrammarActions: the worksheet button's label and tooltip (i18n key + fallback).
  print: {
    key: "ga.worksheet", text: "Printable worksheet",
    titleKey: "ga.worksheet.title", title: "This topic as a worksheet to print or save as PDF, with the answer key on its own page",
  },
  // TopicRail: the exams pane.
  exams: [
    { label: "A1 English practice test", icon: "document", href: "/a1-test", meta: "A1" },
    { label: "Trinity ISE I mock test", icon: "book-open", href: "/trinity/ise-1/practice-set", meta: "B1" },
    { label: "IELTS Academic", icon: "graduation-cap", href: "/ielts/practice-set", meta: "Band" },
    { label: "Life in the UK", icon: "map-pin", href: "/life-in-the-uk/test", meta: "Test" },
  ],
};
