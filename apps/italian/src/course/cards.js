// This course's part of the cards family in @icanspeak/learn (wortschatz-app, deckSwap,
// LernsetPicker, VokabelTrainer, vokabelFoto): the slugs those modules link to and the few
// language details of the flashcards. Browser and Astro code only (Vite: the engine imports it
// as `virtual:icanspeak/app/course/cards.js`). Paths are without the base path. Shape: CardsCourse
// in packages/learn/src/cardsCourse.js.

export default {
  // deckSwap: the trainer routes a side-list link may swap to without a page load.
  trainerRoute: /^\/(vocabolario(\/(?!stampa\/|glosses\/)[^/]+(\/[^/]+)?)?|italiano-per-il-lavoro\/[^/]+\/[^/]+|vocabolario-patente\/[^/]+|italiano-commerciale\/[^/]+\/parole)\/?$/,
  paths: {
    vocabulary: "/vocabolario",
    glosses: "/vocabolario/glosses",
    phrases: "/vocabolario/espressioni",
    progress: "/progressi",
    work: "/italiano-per-il-lavoro",
    wordClasses: "/grammatica/parti-del-discorso",
    // The teachers' own card sets (Vokabeln vom Foto) and where they lead.
    cards: "/insegnanti/carte",
    cardsPhoto: "/insegnanti/carte/foto",
    cardsLearn: "/insegnanti/carte/impara",
    cardsLexicon: "/insegnanti/carte/lexikon",
    cardsPrint: "/account",
    sharedSet: "/set-di-carte",
    signIn: "/account",
    quiz: "/insegnanti/quiz",
    quizCreate: "/insegnanti/quiz/crea",
    classes: "/insegnanti/classi",
  },
  // LernsetPicker: the work decks beside the professions (keys of src/lib/berufeCore.js) and
  // their "back" links, and the label of the fold tab.
  picker: {
    special: { key: "PATENTE", href: "/vocabolario-patente", label: "← Patente vocabulary" },
    business: { key: "BUSINESS", href: "/italiano-commerciale", label: "← Business Italian" },
    foldLabel: "Collapse the list",
    foldKey: "fortschritt.fold.collapse",
  },
  // "(auch: …)" after a noun's second article.
  altLabel: "auch:",
};
