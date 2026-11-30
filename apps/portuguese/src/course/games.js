// @ts-check
/* This course's game settings for the shared engine (@icanspeak/games, extract-games-kit). The keys
 * are documented in packages/games/src/config.js. The voice locale and the course name come from
 * src/course/config.js. Plain JS: the functions are this course's article rules for the printable
 * games, read through its articles plugin (./articles.js). */
import { defineGames } from '@icanspeak/games/config.js';
import { isDrillNoun, drillPluralArticle } from './articles.js';

export default defineGames({
  features: { safariTopUp: true },
  print: {
    collation: 'pt',
    dominoArticleLabel: 'o / a',
    dominoArticleNoun: (w) => isDrillNoun(w),
    dominoPlural: (w) => (isDrillNoun(w) && w.plural ? [`${w.gender} ${w.lemma}`, `${drillPluralArticle(w)} ${w.plural}`] : null),
  },
  safari: {
    page: '/jogos/safari-auditivo',
    board: 'classificacao',
    articles: ['o', 'a'],
    articlePrompt: 'o or a?',
    voiceLang: 'voiceRaw',
  },
  satzregen: {
    lang: 'pt-PT',
    rule: {
      v2: "Usually subject, verb, object. Time and place can go at the front: Ao sábado, o Tiago joga futebol.",
      w: "Question word first, then straight to the verb: Onde moras tu? There is no do or does.",
      janein: "A yes/no question is built like a statement. Only the ? and your voice show the question: Tu falas inglês?",
      klammer: "The pronoun goes after the verb with a hyphen (ligo-te, deu-me), but before it after não, já, nunca, também, sempre and ainda: não me deu.",
      nebensatz: "After onde, quando, como or se the verb and the subject can come in either order: não sei onde fica a estação.",
    },
  },
});
