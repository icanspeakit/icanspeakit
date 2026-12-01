// @ts-check
/* This course's game settings for the shared engine (@icanspeak/games, extract-games-kit). The keys
 * are documented in packages/games/src/config.js. The voice locale and the course name come from
 * src/course/config.js. Plain JS: the functions are this course's article rules for the printable
 * games, read through its articles plugin (./articles.js). */
import { defineGames } from '@icanspeak/games/config.js';
import { isDrillNoun, drillPluralArticle } from './articles.js';

export default defineGames({
  features: { quakiLangEn: true },
  print: {
    collation: 'es',
    dominoArticleLabel: 'el / la',
    dominoArticleNoun: (w) => isDrillNoun(w),
    dominoPlural: (w) => (isDrillNoun(w) && w.plural ? [`${w.gender} ${w.lemma}`, `${drillPluralArticle(w)} ${w.plural}`] : null),
  },
  safari: {
    page: '/juegos/safari-auditivo',
    board: 'clasificacion',
    articles: ['el', 'la'],
    articlePrompt: 'el or la?',
  },
  satzregen: {
    lang: 'es',
    rule: {
      v2: "Usually subject, verb, object. Time and place can go at the front, and the subject can follow the verb.",
      w: "Question word first, then straight to the verb. There is no do or does, and the question opens with ¿.",
      janein: "A yes/no question is built like a statement. Only ¿ ? and your voice show the question.",
      klammer: "Me, te, lo, la, le, nos and os go right before the verb, and before haber in the perfect: me ha llamado.",
      nebensatz: "After dónde, cómo or cuándo the verb comes first, then the subject: no sé dónde está la estación.",
    },
    // The word-order modes (port-satzregen-modes); the sentences: src/data/satzregen/quelle.txt.
    modes: [
      { id: 'v2', level: 'A1', name: 'Word order', sub: 'Statements and questions' },
      { id: 'janein', level: 'A1', name: 'Yes/no questions', sub: 'built like a statement' },
      { id: 'klammer', level: 'A2', name: 'Object pronouns', sub: 'me, te, lo, la … before the verb' },
      { id: 'nebensatz', level: 'B1', name: 'Indirect questions', sub: 'no sé dónde …' },
    ],
  },
  // Bruno sucht den Hochstapler (hochstapler/host.js, party.js).
  impostor: {
    words: '/juegos/impostor',
    join: '/juego/hochstapler',
    bareLemma: (de) => de.replace(/^(el\/la|el|la|los|las) /, ''),
  },
  // The dictation of the articles topic (artikelDiktat.js).
  diktat: {
    lang: 'es',
    definite: ['el', 'la', 'los', 'las'],
    indefinite: ['un', 'una', 'unos', 'unas'],
    example: 'la casa',
    // Without accents and ü, but ñ stays a letter of its own.
    plain: (s) => s.toLowerCase().replace(/ñ/g, '\u0001').normalize('NFD').replace(/\p{M}/gu, '').replace(/\u0001/g, 'ñ'),
  },
  // Hamstis Nussnacht (nussnacht/main.js, render.js, input.js; the radar is in src/lib/nussnacht/sim.js).
  nussnacht: {
    arts: ['el', 'la', 'los', 'las'],
    artsBase: 2, // los and las come with the Plural popper
    // --info el, --danger la; los and las paler shades of the same two
    colours: [['--info', '#2563eb', 0.38], ['--danger', '#c1462f', 0.38], ['--info', '#2563eb', 0.72], ['--danger', '#c1462f', 0.72]],
  },
  // Article Sprint / Bruno Kart (artikelSprint/main.js, board, challenge, renderer, speak; the questions,
  // the word lists and the glosses stay in src/lib/artikelSprint/).
  sprint: {
    page: '/juegos/sprint-de-genero',
    board: 'clasificacion',
    lang: 'es',
    // "el agua" shows EL in blue: the box is the article.
    boxColours: { EL: 'der', LOS: 'der', LA: 'die', LAS: 'die' },
  },
  // The story games (lindenau, knigge, buergeramt; extract-games-story). The texts stay in
  // src/lib/lindenau/{quests,story}.js, src/lib/knigge/scenes.js and src/lib/buergeramt/.
  story: {
    town: 'Villabruno',
    lang: 'es',
    metroSign: 'M',
    punct: /[.,!?¿¡;:“”"()–]/g,
    capital: /^[A-ZÁÉÍÓÚÑ][a-záéíóúñü]+$/,
  },
  // Bruno at the desk (/juegos/extranjeria).
  frontDesk: { today: 'Hoy', faxHead: 'FAX · 07:52 · Página 1/1', blue: 'azul', rejectKey: 'd', neutral: ['derivar'] },
});
