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
    },
  },
});
