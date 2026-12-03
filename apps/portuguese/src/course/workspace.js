// This course's part of the grammar workspace family in @icanspeak/learn (grammarWorkspace,
// practiceWorkspace, GrammarActions, TopicRail): the lang attributes and the few words of the
// course language those modules write, and the rail's exam links. Browser and Astro code only
// (Vite: the engine imports it as `virtual:icanspeak/app/course/workspace.js`). Paths are without
// the base path. Shape: WorkspaceCourse in packages/learn/src/workspaceCourse.js.

export default {
  // lang of the course-language sentences and words (practiceWorkspace: the prompt, the done
  // table's word), of the learner's wrong pick and the focus card's plural.
  textLang: "pt-PT",
  pickLang: "pt-PT",
  // The done table's plural article, and what goes before the plural on the focus card.
  pluralArticle: "die",
  focusPluralPrefix: "",
  // "Also right: …" under a fill-in item: the line's lang and how one answer is quoted.
  alsoRight: { lang: "pt-PT", quote: (html) => `„${html}“` },
  // Where "Sign in and save" leads.
  signIn: "/conta",
  // GrammarActions: the worksheet button's label (this course has no ga.worksheet keys yet).
  print: { key: "pr.open", text: "Print / PDF", titleKey: "pr.open" },
  // TopicRail: the exams pane. Names per docs/content-plan.md §2, slugs per §8.
  exams: [
    { label: "ACESSO A1 practice test", icon: "document", href: "/caple/acesso-a1", meta: "A1" },
    { label: "CIPLE A2 mock for residence and nationality", icon: "book-open", href: "/nationality/ciple-a2/practice-set", meta: "A2" },
    { label: "Level-check practice set", icon: "graduation-cap", href: "/caple/level-check/practice-set", meta: "Score" },
    { label: "Civics practice test", icon: "map-pin", href: "/civics/test", meta: "Test" },
  ],
};
