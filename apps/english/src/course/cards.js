// This course's part of the cards family in @icanspeak/learn (wortschatz-app, deckSwap,
// LernsetPicker, VokabelTrainer, vokabelFoto): the slugs those modules link to and the few
// language details of the flashcards. Browser and Astro code only (Vite: the engine imports it
// as `virtual:icanspeak/app/course/cards.js`). Paths are without the base path. Shape: CardsCourse
// in packages/learn/src/cardsCourse.js. English's older trainer (the German fork's) is kept by
// the switches features.cardsFork / cardsNoBase in config.js.

export default {
  // deckSwap: the trainer routes a side-list link may swap to without a page load.
  trainerRoute: /^\/(vocabulary(\/(?!print\/|glosses\/)[^/]+(\/[^/]+)?)?|english-for-work\/[^/]+\/[^/]+)\/?$/,
  paths: {
    vocabulary: "/vocabulary",
    glosses: "/vocabulary/glosses",
    phrases: "/vocabulary/phrases",
    progress: "/progress",
    work: "/english-for-work",
    wordClasses: "/grammar/parts-of-speech",
    // The teachers' own card sets (Vokabeln vom Foto) and where they lead. The sign-in link is
    // the German fork's /anmelden, kept as it was.
    cards: "/teachers/cards",
    cardsPhoto: "/teachers/cards/photo",
    cardsLearn: "/teachers/cards/learn",
    cardsLexicon: "/teachers/cards/lexikon",
    cardsPrint: "/teachers/cards/print",
    sharedSet: "/card-set",
    signIn: "/anmelden",
    quiz: "/teachers/quiz",
    quizCreate: "/teachers/quiz/create",
    classes: "/teachers/classes",
  },
  // LernsetPicker: no driving or business decks in English; the fold tab has no i18n key.
  picker: {
    special: null,
    business: null,
    foldLabel: "Collapse the list",
    foldKey: null,
  },
  // "(auch: …)" after a noun's second article.
  altLabel: "auch:",
  // A phrasal verb (the lexicon's `separable` flag) gets its own chip, line and link.
  separable: { label: "phrasal verb", say: "The particle can move to the end of the clause.", href: "/phrasal-verbs", more: "Phrasal verbs" },
};
