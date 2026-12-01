// @ts-check
/* This course's game settings for the shared engine (@icanspeak/games, extract-games-kit). The keys
 * are documented in packages/games/src/config.js. The voice locale and the course name come from
 * src/course/config.js. Plain JS: the functions are this course's article rules for the printable
 * games, read through its articles plugin (./articles.js). */
import { defineGames } from '@icanspeak/games/config.js';
import { isDrillNoun, drillPluralArticle, withArticle } from './articles.js';

export default defineGames({
  features: { quakiLangEn: true },
  print: {
    // "es" as the Italian copy had it (a clone leftover; "it" would sort a few lemmas differently)
    collation: 'es',
    dominoArticleLabel: "il / lo / la / l'",
    dominoArticleNoun: (w) => isDrillNoun(w),
    dominoPlural: (w) => (isDrillNoun(w) && w.plural ? [withArticle(w.gender, w.lemma), withArticle(drillPluralArticle(w), w.plural)] : null),
  },
  safari: {
    page: '/giochi/safari-d-ascolto',
    board: 'classifica',
    articles: ['il', 'lo', 'la', "l'"],
    articlePrompt: "il, lo, la or l'?",
  },
  satzregen: {
    lang: 'it',
    rule: {
      v2: "Usually subject, verb, object. Time and place can go at the front, and the subject can follow the verb.",
      w: "Question word first, then straight to the verb. There is no do or does: Dove abiti? Come ti chiami?",
      janein: "A yes/no question is built like a statement. Only the question mark and your voice show the question: Parli italiano?",
      klammer: "Mi, ti, lo, la, ci, vi, li, le, gli and ne go right before the verb, and before ho/ha in the passato prossimo: mi ha chiamato.",
      nebensatz: "After dove, come or quando the verb stays in the normal order, with no question mark: non so dove si trova la stazione.",
    },
    // The word-order modes (port-satzregen-modes); the sentences: src/data/satzregen/quelle.txt.
    modes: [
      { id: 'v2', level: 'A1', name: 'Word order', sub: 'Statements and questions' },
      { id: 'janein', level: 'A1', name: 'Yes/no questions', sub: 'built like a statement' },
      { id: 'klammer', level: 'A2', name: 'Object pronouns', sub: 'mi, ti, lo, ne … before the verb' },
      { id: 'nebensatz', level: 'B1', name: 'Indirect questions', sub: 'non so dove …' },
    ],
  },
  // Bruno sucht den Hochstapler (hochstapler/host.js, party.js).
  impostor: {
    words: '/giochi/impostore',
    join: '/gioco/hochstapler',
    bareLemma: (de) => de.replace(/^(?:(?:il|lo|la|i|gli|le) |l')/, ''),
  },
  // The dictation of the articles topic (artikelDiktat.js). The article lists and the accent
  // folding are the Spanish ones the Italian copy had (a clone leftover: il/lo/l'/gli count as
  // "not an article"); fixing them is a content change here, with `elided: "l'"` as in French.
  diktat: {
    lang: 'it',
    definite: ['el', 'la', 'los', 'las'],
    indefinite: ['un', 'una', 'unos', 'unas'],
    example: 'la casa',
    plain: (s) => s.toLowerCase().replace(/ñ/g, '\u0001').normalize('NFD').replace(/\p{M}/gu, '').replace(/\u0001/g, 'ñ'),
  },
  // Hamstis Nussnacht (nussnacht/main.js, render.js, input.js; the radar is in src/lib/nussnacht/sim.js).
  nussnacht: {
    arts: ['il', 'lo', 'la', "l'", 'i', 'gli', 'le'],
    artsBase: 4, // i, gli and le come with the Plural popper
    // --info il, --success lo, --danger la, --warning l'; i, gli, le paler shades of il, lo, la
    colours: [
      ['--info', '#2563eb', 0.38], ['--success', '#2e9a62', 0.38], ['--danger', '#c1462f', 0.38], ['--warning', '#d98a0b', 0.38],
      ['--info', '#2563eb', 0.72], ['--success', '#2e9a62', 0.72], ['--danger', '#c1462f', 0.72],
    ],
    // "l'" sits against the noun: l'amico, not "l' amico".
    withArt: (art, w) => `${art}${art.endsWith("'") ? '' : ' '}${w}`,
    split: '{art}{first} | {rest}',
    crack: (w, art) => ({ art: art + (art.endsWith("'") ? '' : ' '), first: w.w.slice(0, w.h), rest: w.w.slice(w.h) }),
  },
  // Article Sprint / Bruno Kart (artikelSprint/main.js, board, challenge, renderer, speak; the questions,
  // the word lists and the glosses stay in src/lib/artikelSprint/).
  sprint: {
    page: '/giochi/sprint-degli-articoli',
    board: 'classifica',
    lang: 'it',
    // "l'amico" shows L' in green: the box is the article, the gender hides.
    boxColours: { IL: 'der', I: 'der', LO: 'der', GLI: 'der', LA: 'die', LE: 'die', "L'": 'das' },
  },
  // The story games (lindenau, knigge, buergeramt; extract-games-story). The texts stay in
  // src/lib/lindenau/{quests,story}.js, src/lib/knigge/scenes.js and src/lib/buergeramt/.
  story: {
    town: 'Casalbruno',
    lang: 'it',
    metroSign: 'M',
    punct: /[.,!?;:“”"«»()–]/g,
    capital: /^[A-ZÀÈÉÌÒÙ][a-zàèéìòù]+$/,
  },
  // Bruno at the desk (/giochi/questura). "sportello…" cases send the customer to another desk too.
  frontDesk: { today: 'Oggi', faxHead: 'FAX · 07:52 · Pagina 1/1', blue: 'blu', rejectKey: 'd', neutral: ['derivar', 'sportello'] },
});
