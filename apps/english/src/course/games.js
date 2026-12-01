// @ts-check
/* This course's game settings for the shared engine (@icanspeak/games, extract-games-kit). The keys
 * are documented in packages/games/src/config.js. The voice locale and the course name come from
 * src/course/config.js. Plain JS: the functions are this course's article rules for the printable
 * games, read through its articles plugin (./articles.js). */
import { defineGames } from '@icanspeak/games/config.js';

export default defineGames({
  features: {
    voiceClipNoBase: true,
    quakiLangEn: true,
    safariLegacyVoice: true,
    safariGlossDeEn: true,
    safariImgNoBase: true,
    safariLoginLegacy: true,
    printCurrentPath: true,
    impostorNoBase: true,
    impostorLangDe: true,
  },
  print: {
    collation: 'en',
    dominoArticleLabel: 'a / an / some',
    dominoArticleNoun: (w) => ['a', 'an', 'some'].includes(w.gender),
    dominoPlural: (w) => (w.gender && w.plural && w.plural !== w.lemma ? [`${w.gender} ${w.lemma}`, w.plural] : null),
    explainNorm: (s) => s.toLowerCase().replace(/[^a-zäöüß]/g, ''),
  },
  safari: {
    page: '/games/listening-safari',
    board: 'leaderboard',
    articles: ['a', 'an'],
    articlePrompt: 'a or an?',
    inline: ['en', 'ar', 'uk', 'tr'],
  },
  satzregen: {
    lang: null,
    v2Sub: 'Statements and wh-questions',
    rule: {
      v2: "Subject, verb, object – then place, then time. Time can also go at the front.",
      w: "Wh-question: question word, then do/does or be, then the subject.",
      janein: "Yes/no question: do/does, be, can or have first, then the subject.",
      klammer: "Subject, then the auxiliary or modal verb, then the main verb.",
      nebensatz: "Indirect question: subject before the verb, and no do/does.",
      adverb: "Always, often, never, already … go before the main verb, but after be, a modal verb or have.",
    },
    // English word-order modes (port-satzregen-modes); the sentences: src/data/satzregen/quelle.txt.
    modes: [
      { id: 'v2', level: 'A1', name: 'Word order', sub: 'Statements and wh-questions' },
      { id: 'janein', level: 'A1', name: 'Yes/no questions', sub: 'do, be, can or have first' },
      { id: 'adverb', level: 'A2', name: 'Adverbs', sub: 'always, never, already …' },
      { id: 'klammer', level: 'A2', name: 'Verb groups', sub: 'modal verbs, perfect, going to' },
      { id: 'nebensatz', level: 'B1', name: 'Clauses', sub: 'indirect questions, who, which, that' },
    ],
  },
  // Bruno sucht den Hochstapler (hochstapler/host.js, party.js).
  impostor: {
    words: '/games/impostor',
    join: '/game/hochstapler',
    bareLemma: (de) => de.replace(/^(a|an) /, ''),
    fold: (s) => s.toLowerCase(),
  },
});
