// This course's part of the cards family in @icanspeak/learn (wortschatz-app, deckSwap,
// LernsetPicker, VokabelTrainer, vokabelFoto): the slugs those modules link to and the few
// language details of the flashcards. Browser and Astro code only (Vite: the engine imports it
// as `virtual:icanspeak/app/course/cards.js`). Paths are without the base path. Shape: CardsCourse
// in packages/learn/src/cardsCourse.js.
import { withArticle, genderOf } from "./articles.js";

export default {
  // deckSwap: the trainer routes a side-list link may swap to without a page load.
  trainerRoute: /^\/(vocabulaire(\/(?!impression\/|glosses\/)[^/]+(\/[^/]+)?)?|francais-au-travail\/[^/]+\/[^/]+|vocabulaire-code-de-la-route\/[^/]+|francais-des-affaires\/[^/]+\/mots)\/?$/,
  paths: {
    vocabulary: "/vocabulaire",
    glosses: "/vocabulaire/glosses",
    phrases: "/vocabulaire/formules",
    progress: "/progression",
    work: "/francais-au-travail",
    wordClasses: "/grammaire/natures-des-mots",
    // The teachers' own card sets (Vokabeln vom Foto) and where they lead.
    cards: "/enseignants/cartes",
    cardsPhoto: "/enseignants/cartes/photo",
    cardsLearn: "/enseignants/cartes/apprendre",
    cardsLexicon: "/enseignants/cartes/lexikon",
    cardsPrint: "/compte",
    sharedSet: "/jeu-de-cartes",
    signIn: "/compte",
    quiz: "/enseignants/quiz",
    quizCreate: "/enseignants/quiz/creer",
    classes: "/enseignants/classes",
  },
  // LernsetPicker: the work decks beside the professions (keys of src/lib/berufeCore.js) and
  // their "back" links, and the label of the fold tab.
  picker: {
    special: { key: "DGT", href: "/vocabulaire-code-de-la-route", label: "← Code de la route vocabulary" },
    business: { key: "BUSINESS", href: "/francais-des-affaires", label: "← Business French" },
    foldLabel: "Collapse list",
    foldKey: "fortschritt.fold.collapse",
  },
  // "(also: …)" after a noun's second article.
  altLabel: "also:",
  // The noun with its article: l'école without a space (content-plan §1.2, §1.4).
  fullFront: (card) => withArticle(card),
  articleGap: (article) => (article === "l'" ? "" : " "),
  /** The colour class for an article: the gender (m, f, mf), so l'école is coloured feminine and
   *  l'hôtel masculine (content-plan §1.4); a plural-only noun (les lunettes) gets the plural
   *  colour. German-era cards keep their article as the class (der, die …). */
  artClass: (card) => {
    if (card.pluralOnly) return "plural";
    if (["le", "l'", "les", "le/la"].includes(card.gender) || card.genus) return genderOf(card) ?? "plural";
    return card.gender;
  },
};
