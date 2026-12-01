// This course's part of the grammar workspace family in @icanspeak/learn (grammarWorkspace,
// practiceWorkspace, GrammarActions, TopicRail): the lang attributes and the few words of the
// course language those modules write, and the rail's exam links. Browser and Astro code only
// (Vite: the engine imports it as `virtual:icanspeak/app/course/workspace.js`). Paths are without
// the base path. Shape: WorkspaceCourse in packages/learn/src/workspaceCourse.js.

export default {
  // lang of the course-language sentences and words (practiceWorkspace: the prompt, the done
  // table's word), of the learner's wrong pick and the focus card's plural.
  textLang: "fr",
  pickLang: "fr",
  // The done table's plural article, and what goes before the plural on the focus card.
  pluralArticle: "les",
  focusPluralPrefix: "",
  // "Also right: …" under a fill-in item: each answer in French quotes with its own lang.
  alsoRight: { lang: "", quote: (html) => `<span lang="fr">« ${html} »</span>` },
  // Where "Sign in and save" leads.
  signIn: "/compte",
  // GrammarActions: the worksheet button's label and tooltip (i18n key + fallback).
  print: {
    key: "ga.worksheet", text: "Printable worksheet",
    titleKey: "ga.worksheet.title", title: "This topic as a worksheet to print or save as PDF, with the answer key on its own page",
  },
  // TopicRail: the exams pane.
  exams: [
    { label: "DELF A1 practice test", icon: "document", href: "/delf-dalf/a1", meta: "A1" },
    { label: "TCF IRN practice mock", icon: "book-open", href: "/residence-et-nationalite/tcf-irn/serie-d-entrainement", meta: "A2–B1" },
    { label: "TEF practice set", icon: "graduation-cap", href: "/tef/serie-d-entrainement", meta: "Score" },
    { label: "Civic exam practice test", icon: "map-pin", href: "/examen-civique/test", meta: "Test" },
  ],
};
