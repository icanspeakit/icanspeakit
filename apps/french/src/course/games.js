// @ts-check
/* This course's game settings for the shared engine (@icanspeak/games, extract-games-kit). The keys
 * are documented in packages/games/src/config.js. The voice locale and the course name come from
 * src/course/config.js. Plain JS: the functions are this course's article rules for the printable
 * games, read through its articles plugin (./articles.js). */
import { defineGames } from '@icanspeak/games/config.js';
import { isDefiniteDrillNoun, isDrillNoun, pluralArticle, withArticle } from './articles.js';

export default defineGames({
  features: { strictVoice: true, quakiLangEn: true, storyFrSpace: true },
  print: {
    collation: 'fr',
    dominoArticleLabel: 'le / la',
    // le / la only: an elided noun (l'école) has no article tile that shows its gender.
    dominoArticleNoun: (w) => isDefiniteDrillNoun(w),
    dominoPlural: (w) => (isDrillNoun(w) && w.plural ? [withArticle(w), `${pluralArticle(w)} ${w.plural}`] : null),
    display: (w) => withArticle(w),
  },
  safari: {
    page: '/jeux/safari-d-ecoute',
    board: 'classement',
    // le / la only: the pool has no l' nouns (lib/hoerSafari/woerter.js)
    articles: ['le', 'la'],
    articlePrompt: 'le or la?',
    // B1 also plays the A2 words: the lexicon has few B1 nouns with a clear picture (13), too few
    // for a round of five birds. The page's word count does the same.
    b1Levels: ['A2', 'B1', 'B2'],
    voiceLang: 'voice',
  },
  satzregen: {
    lang: 'fr',
    rule: {
      v2: "French word order is quite fixed: subject, verb, object. Adjectives like petit, grand, beau and bon go before the noun, and short adverbs like bien go between avoir and the participle: j'ai bien dormi.",
      w: "Question word first. Then use est-ce que + subject + verb (où est-ce que tu habites ?), invert verb and subject (où habites-tu ?), or keep statement order in casual speech (tu habites où ?). There is no do or does.",
      janein: "Three ways to ask yes/no: est-ce que + statement, verb and subject inverted with a hyphen (parlez-vous anglais ?), or just rising intonation (tu viens ?).",
      klammer: "Object pronouns (me, te, le, la, les, lui, leur, nous, vous, y, en) go right before the verb, or before avoir in the perfect: je le vois, il me l'a donné. Ne … pas wraps the conjugated verb: je ne travaille pas, je n'ai pas mangé.",
      nebensatz: "In an indirect question the order is the same as in a statement: question word, subject, verb. Pouvez-vous me dire où est la gare ? Je ne sais pas où il habite.",
    },
    // The word-order modes (port-satzregen-modes); the sentences: src/data/satzregen/quelle.txt.
    modes: [
      { id: 'v2', level: 'A1', name: 'Word order', sub: 'Statements and questions' },
      { id: 'janein', level: 'A1', name: 'Yes/no questions', sub: 'est-ce que, inversion or intonation' },
      { id: 'klammer', level: 'A2', name: 'Pronouns and negation', sub: 'le, lui, y, en · ne … pas' },
      { id: 'nebensatz', level: 'B1', name: 'Indirect questions', sub: 'je ne sais pas où …' },
    ],
  },
  // Bruno sucht den Hochstapler (hochstapler/host.js, party.js). bareLemma is the Spanish rule the
  // French copy had (a clone leftover: only la is cut off, le/les/l' are not); fixing it is a one-line content change.
  impostor: {
    words: '/jeux/imposteur',
    join: '/jeu/hochstapler',
    bareLemma: (de) => de.replace(/^(el\/la|el|la|los|las) /, ''),
  },
  // The dictation of the articles topic (artikelDiktat.js): l' is written against the noun.
  diktat: {
    lang: 'fr',
    definite: ['le', 'la', "l'", 'les'],
    indefinite: ['un', 'une', 'des'],
    example: 'la maison',
    elided: "l'",
    elidable: ['le', 'la'],
    // Without accents (ç counts as one, content-plan §1.2); œ and æ as oe and ae.
    plain: (s) => s.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/\p{M}/gu, ''),
    // What counts as the same text: lower case, curly apostrophe as straight, oe typed for œ.
    same: (s) => s.toLowerCase().replace(/[’`´]/g, "'").replace(/œ/g, 'oe').replace(/æ/g, 'ae'),
  },
  // Hamstis Nussnacht (nussnacht/main.js, render.js, input.js; the radar is in src/lib/nussnacht/sim.js).
  nussnacht: {
    arts: ['le', 'la', 'un', 'une'],
    artsBase: 2, // un and une come with the L' popper (upgrade id "plural")
    // --info le, --danger la; un and une paler shades of the same two
    colours: [['--info', '#2563eb', 0.38], ['--danger', '#c1462f', 0.38], ['--info', '#2563eb', 0.72], ['--danger', '#c1462f', 0.72]],
    // a compound cracks at its hyphen: the verb and the noun it is made of
    crack: (w, art) => ({ art, first: w.w.slice(0, w.h), rest: w.w.slice(w.h).replace(/^-/, '') }),
  },
  // Article Sprint / Bruno Kart (artikelSprint/main.js, board, challenge, renderer, speak; the questions,
  // the word lists and the glosses stay in src/lib/artikelSprint/).
  sprint: {
    page: '/jeux/sprint-des-genres',
    board: 'classement',
    lang: 'fr',
    // LE and UN blue, LA and UNE red; the trap boxes (L', LES, DES) say nothing about the gender.
    boxColours: { LE: 'der', UN: 'der', LA: 'die', UNE: 'die' },
  },
  // The story games (lindenau, knigge, buergeramt; extract-games-story). The texts stay in
  // src/lib/lindenau/{quests,story}.js, src/lib/knigge/scenes.js and src/lib/buergeramt/;
  // features.storyFrSpace sets their lines with no-break spaces on screen.
  story: {
    town: 'Montbruno',
    lang: 'fr',
    metroSign: 'M',
    punct: /[.,!?;:«»“”"()–]/g,
    capital: /^[A-ZÀÂÇÉÈÊËÎÏÔÛÙÜŒ][a-zàâçéèêëîïôûùüÿœ]+$/,
  },
  // Bruno at the desk (/jeux/prefecture): stamps COMPLET (C) and INCOMPLET (I).
  frontDesk: { today: 'Aujourd’hui', faxHead: 'PHOTOCOPIE · page 1/1', blue: 'bleu', rejectKey: 'i', neutral: ['derivar'] },
});
