// This course's part of the cards family in @icanspeak/learn (wortschatz-app, deckSwap,
// LernsetPicker, VokabelTrainer, vokabelFoto): the slugs those modules link to and the few
// language details of the flashcards. Browser and Astro code only (Vite: the engine imports it
// as `virtual:icanspeak/app/course/cards.js`). Paths are without the base path. Shape: CardsCourse
// in packages/learn/src/cardsCourse.js.

export default {
  // deckSwap: the trainer routes a side-list link may swap to without a page load.
  trainerRoute: /^\/(vocabulario(\/(?!imprimir\/|glosses\/)[^/]+(\/[^/]+)?)?|portuguese-for-work\/[^/]+\/[^/]+|imt-vocabulary\/[^/]+|business-portuguese\/[^/]+\/words)\/?$/,
  paths: {
    vocabulary: "/vocabulario",
    glosses: "/vocabulario/glosses",
    phrases: "/vocabulario/expressoes",
    progress: "/progresso",
    work: "/portuguese-for-work",
    wordClasses: "/gramatica/classes-de-palavras",
    // The teachers' own card sets (Vokabeln vom Foto) and where they lead.
    cards: "/professores/cartoes",
    cardsPhoto: "/professores/cartoes/foto",
    cardsLearn: "/professores/cartoes/aprender",
    cardsLexicon: "/professores/cartoes/lexikon",
    cardsPrint: "/conta",
    sharedSet: "/conjunto-de-cartoes",
    signIn: "/conta",
    quiz: "/professores/quiz",
    quizCreate: "/professores/quiz/criar",
    classes: "/professores/turmas",
  },
  // LernsetPicker: the work decks beside the professions (keys of src/lib/berufeCore.js) and
  // their "back" links, and the label of the fold tab.
  picker: {
    special: { key: "IMT", href: "/imt-vocabulary", label: "← IMT driving vocabulary" },
    business: { key: "BUSINESS", href: "/business-portuguese", label: "← Business Portuguese" },
    foldLabel: "Collapse list",
    foldKey: "ap.list.collapse",
  },
  // "(auch: …)" after a noun's second article.
  altLabel: "auch:",
};
