// This course's part of the cards family in @icanspeak/learn (wortschatz-app, deckSwap,
// LernsetPicker, VokabelTrainer, vokabelFoto): the slugs those modules link to and the few
// language details of the flashcards. Browser and Astro code only (Vite: the engine imports it
// as `virtual:icanspeak/app/course/cards.js`). Paths are without the base path. Shape: CardsCourse
// in packages/learn/src/cardsCourse.js.

export default {
  // deckSwap: the trainer routes a side-list link may swap to without a page load.
  trainerRoute: /^\/(vocabulario(\/(?!imprimir\/|glosses\/)[^/]+(\/[^/]+)?)?|espanol-para-el-trabajo\/[^/]+\/[^/]+|vocabulario-dgt\/[^/]+|espanol-de-negocios\/[^/]+\/palabras)\/?$/,
  paths: {
    vocabulary: "/vocabulario",
    glosses: "/vocabulario/glosses",
    phrases: "/vocabulario/frases",
    progress: "/progreso",
    work: "/espanol-para-el-trabajo",
    wordClasses: "/gramatica/clases-de-palabras",
    // The teachers' own card sets (Vokabeln vom Foto) and where they lead.
    cards: "/profesores/tarjetas",
    cardsPhoto: "/profesores/tarjetas/foto",
    cardsLearn: "/profesores/tarjetas/aprender",
    cardsLexicon: "/profesores/tarjetas/lexikon",
    cardsPrint: "/cuenta",
    sharedSet: "/juego-de-tarjetas",
    signIn: "/cuenta",
    quiz: "/profesores/cuestionario",
    quizCreate: "/profesores/cuestionario/crear",
    classes: "/profesores/clases",
  },
  // LernsetPicker: the work decks beside the professions (keys of src/lib/berufeCore.js) and
  // their "back" links, and the label of the fold tab.
  picker: {
    special: { key: "DGT", href: "/vocabulario-dgt", label: "← DGT driving vocabulary" },
    business: { key: "BUSINESS", href: "/espanol-de-negocios", label: "← Business Spanish" },
    foldLabel: "Collapse list",
    foldKey: "fortschritt.fold.collapse",
  },
  // "(auch: …)" after a noun's second article.
  altLabel: "auch:",
};
