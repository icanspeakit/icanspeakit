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
    // The word-order modes (port-satzregen-modes); the sentences: src/data/satzregen/quelle.txt.
    modes: [
      { id: 'v2', level: 'A1', name: 'Word order', sub: 'Statements and questions' },
      { id: 'janein', level: 'A1', name: 'Yes/no questions', sub: 'built like a statement' },
      { id: 'klammer', level: 'A2', name: 'Object pronouns', sub: 'ligo-te or não te ligo' },
      { id: 'nebensatz', level: 'B1', name: 'Indirect questions', sub: 'não sei onde …' },
    ],
  },
  // Bruno sucht den Hochstapler (hochstapler/host.js, party.js). bareLemma is the Spanish rule the
  // Portuguese copy had (a clone leftover: o/a are not cut off); fixing it is a one-line content change.
  impostor: {
    words: '/jogos/impostor',
    join: '/jogo/hochstapler',
    bareLemma: (de) => de.replace(/^(el\/la|el|la|los|las) /, ''),
  },
  // The dictation of the articles topic (artikelDiktat.js).
  diktat: {
    lang: 'pt-PT',
    definite: ['o', 'a', 'os', 'as'],
    indefinite: ['um', 'uma', 'uns', 'umas'],
    example: 'a casa',
    // Without accents and the cedilla (ç → c): only to tell an accent slip from a spelling mistake.
    plain: (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''),
  },
  // Hamstis Nussnacht (nussnacht/main.js, render.js, input.js; the radar is in src/lib/nussnacht/sim.js).
  nussnacht: {
    arts: ['o', 'a', 'os', 'as'],
    artsBase: 2, // os and as come with the Plural popper
    colours: [['--info', '#2563eb', 0.38], ['--danger', '#c1462f', 0.38], ['--info', '#2563eb', 0.72], ['--danger', '#c1462f', 0.72]],
    // o guarda + chuva: the hyphen is the seam, dropped in the popup
    split: '{art} {first} + {rest}',
    crack: (w, art) => ({ art, first: w.w.slice(0, w.h).replace(/-$/, ''), rest: w.w.slice(w.h) }),
  },
  // Article Sprint / Bruno Kart (artikelSprint/main.js, board, challenge, renderer, speak; the questions,
  // the word lists and the glosses stay in src/lib/artikelSprint/).
  sprint: {
    page: '/jogos/sprint-dos-generos',
    board: 'classificacao',
    lang: 'pt-PT',
    // UM (the five-lane decoy) stays neutral.
    boxColours: { O: 'der', OS: 'der', A: 'die', AS: 'die' },
  },
  // The story games (lindenau, knigge, buergeramt; extract-games-story). The texts stay in
  // src/lib/lindenau/{quests,story}.js, src/lib/knigge/scenes.js and src/lib/buergeramt/.
  // punct and capital are the Spanish ones the Portuguese copy had (no ç, ã, õ, â, ê, ô): a clone
  // leftover, kept as it was.
  story: {
    town: 'Vila Bruno',
    lang: 'pt-PT',
    metroSign: 'M',
    punct: /[.,!?¿¡;:“”"()–]/g,
    capital: /^[A-ZÁÉÍÓÚÑ][a-záéíóúñü]+$/,
  },
  // Bruno at the desk (/jogos/aima). today and faxHead are still the Spanish ones the copy had
  // ("Hoy", "Página"): clone leftovers, kept as they were (Portuguese: "Hoje", "Página").
  frontDesk: { today: 'Hoy', faxHead: 'FAX · 07:52 · Página 1/1', blue: 'azul', rejectKey: 'd', neutral: ['derivar'] },
});
