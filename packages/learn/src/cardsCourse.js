// The course's part of the cards family (src/course/cards.js in each app), with the engine's
// defaults filled in. Browser and Astro code only (Vite: virtual module).
//
// @typedef {object} CardsCourse
// @property {RegExp} trainerRoute   deckSwap: the trainer routes (path without base) a side-list
//                                   link may swap to without a page load
// @property {Record<string, string>} paths  the pages the family links to, without the base path:
//   vocabulary, glosses (the fetched gloss files), phrases (the Redemittel sets), progress, work
//   (the professions hub), wordClasses (the word-class page the class chip links to), cards,
//   cardsPhoto, cardsLearn, cardsLexicon, cardsPrint, sharedSet (a student's link to a shared set),
//   signIn, quiz, quizCreate, classes
// @property {{ special: { key: string, href: string, label: string } | null,
//              business: { key: string, href: string, label: string } | null,
//              foldLabel: string, foldKey: string | null }} picker
//   LernsetPicker: the work decks beside the professions (`key` = export of src/lib/berufeCore.js)
//   with their "back" link, and the fold tab's label / i18n key
// @property {string} altLabel       "(auch: …)" after a noun's second article
// @property {{ label: string, say: string, href: string, more: string } | null} [separable]
//   a `separable` verb gets its own class chip, mascot line and link (English: phrasal verbs)
// @property {(card: any) => string} [fullFront]   the noun with its article (default "el libro")
// @property {(article: string) => string} [articleGap]  what follows an article (default " ")
// @property {(card: any) => string} [artClass]    the article's colour class (default: the
//                                   article, "plural" for a plural-only noun)
import cards from "virtual:icanspeak/app/course/cards.js";

export const CARDS = cards;
export const CARD_PATHS = cards.paths;
export const fullFront = cards.fullFront ?? ((card) => (card.gender ? `${card.gender} ${card.front}` : card.front));
export const articleGap = cards.articleGap ?? (() => " ");
/** The colour class for an article: gender, except that a Pluraletantum's "die" is a
 *  plural article wearing the feminine's clothes and gets the plural colour. */
export const artClass = cards.artClass ?? ((card) => (card.pluralOnly ? "plural" : card.gender));
