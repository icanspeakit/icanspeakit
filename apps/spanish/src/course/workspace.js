// This course's part of the grammar workspace family in @icanspeak/learn (grammarWorkspace,
// practiceWorkspace, GrammarActions, TopicRail): the lang attributes and the few words of the
// course language those modules write, and the rail's exam links. Browser and Astro code only
// (Vite: the engine imports it as `virtual:icanspeak/app/course/workspace.js`). Paths are without
// the base path. Shape: WorkspaceCourse in packages/learn/src/workspaceCourse.js.

export default {
  // lang of the course-language sentences and words (practiceWorkspace: the prompt, the done
  // table's word), of the learner's wrong pick and the focus card's plural.
  textLang: "es",
  pickLang: "es",
  // The done table's plural article, and what goes before the plural on the focus card.
  pluralArticle: "die",
  focusPluralPrefix: "",
  // "Also right: …" under a fill-in item: the line's lang and how one answer is quoted.
  alsoRight: { lang: "es", quote: (html) => `„${html}“` },
  // Where "Sign in and save" leads.
  signIn: "/cuenta",
  // GrammarActions: the worksheet button's label and tooltip (i18n key + fallback).
  print: {
    key: "ga.worksheet", text: "Printable worksheet",
    titleKey: "ga.worksheet.title", title: "This topic as a worksheet to print or save as PDF, with the answer key on its own page",
  },
  // TopicRail: the exams pane.
  exams: [
    { label: "DELE A1 practice test", icon: "document", href: "/dele/a1", meta: "A1" },
    { label: "DELE A2 mock for nationality", icon: "book-open", href: "/nacionalidad/dele-a2/practica", meta: "A2" },
    { label: "SIELE practice set", icon: "graduation-cap", href: "/siele/practica", meta: "Score" },
    { label: "CCSE practice test", icon: "map-pin", href: "/ccse/prueba", meta: "Test" },
  ],
};
