// This course's part of the grammar workspace family in @icanspeak/learn (grammarWorkspace,
// practiceWorkspace, GrammarActions, TopicRail): the lang attributes and the few words of the
// course language those modules write, and the rail's exam links. Browser and Astro code only
// (Vite: the engine imports it as `virtual:icanspeak/app/course/workspace.js`). Paths are without
// the base path. Shape: WorkspaceCourse in packages/learn/src/workspaceCourse.js.

export default {
  // lang of the course-language sentences and words (practiceWorkspace: the prompt, the done
  // table's word), of the learner's wrong pick and the focus card's plural.
  textLang: "it",
  pickLang: "it",
  // The done table's plural article, and what goes before the plural on the focus card.
  pluralArticle: "die",
  focusPluralPrefix: "",
  // "Also right: …" under a fill-in item: the line's lang and how one answer is quoted.
  alsoRight: { lang: "it", quote: (html) => `„${html}“` },
  // Where "Sign in and save" leads.
  signIn: "/account",
  // GrammarActions: the worksheet button's label (this course has no ga.worksheet keys yet).
  print: { key: "pr.open", text: "Print / PDF", titleKey: "pr.open" },
  // TopicRail: the exams pane.
  exams: [
    { label: "Italian A1 practice test", icon: "document", href: "/cils/a1", meta: "A1" },
    { label: "B1 mock for citizenship", icon: "book-open", href: "/cittadinanza/prova-b1/esercitazione", meta: "B1" },
    { label: "PLIDA practice set", icon: "graduation-cap", href: "/plida/esercitazione", meta: "B1" },
    { label: "Civic knowledge test", icon: "map-pin", href: "/cultura-civica/test", meta: "Test" },
  ],
};
