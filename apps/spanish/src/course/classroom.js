// @ts-check
/* This course's part of the classroom tools (@icanspeak/classroom: klassen*, klassentest/*,
 * umfrage/*, unterricht/*, stundenplan*; keys documented in packages/classroom/src/course.js).
 * Plain JS, no imports beyond defineClassroom. Moved here unchanged from the course's own
 * copies of those modules (extract-classroom). */
import { defineClassroom } from "@icanspeak/classroom/course.js";

// The timetable's videos and the page of its own it links as a topic (from src/lib/stundenplanLinks.js).
// Video for the level, shown in Stunde 1's Einstieg: a YouTube search, not a fixed series, so
// it never goes dead and Edgar can swap in hand-picked channels later (none are checked yet).
const videoSearch = (name, q) => ({ name, href: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`, ext: true });
// /pronombres-de-objeto is a page of its own, not in grammarCatalog ([id] route): the plan links it too.
const AKKUSATIV = { key: "akkusativ", name: "Direct object pronouns", href: "/pronombres-de-objeto", level: "A2" };

const VIDEOS = Object.fromEntries(["A1", "A2", "B1", "B2", "C1"].map((l) => [l, [videoSearch(`Videos in Spanish for ${l} (YouTube search)`, `learn Spanish from Spain ${l} with subtitles`)]]));

// Grammar words: a closed set of Spanish words the learner chooses among by grammar alone.
// Checked word by word, lower case ("en la", "por qué", "-ando").
const GRAMMAR_WORD = new RegExp(`^(?:${[
  "-?(?:o|a|os|as|e|es|s|n|ar|er|ir|ado|ada|ido|ida|ando|iendo|mente|ísimo|ísima)",
  "el|la|los|las|lo|un|una|unos|unas|al|del|este|esta|estos|estas|esto|ese|esa|esos|esas|eso|aquel|aquella|aquellos|aquellas|aquello|cada|todo|toda|todos|todas|otro|otra|otros|otras|mucho|mucha|muchos|muchas|poco|poca|pocos|pocas|muy|bastante|bastantes|demasiado|demasiada|demasiados|demasiadas|más|menos|tan|tanto|tanta|tantos|tantas|algún|alguno|alguna|algunos|algunas|ningún|ninguno|ninguna|varios|varias|ambos|ambas",
  "yo|tú|él|ella|usted|nosotros|nosotras|vosotros|vosotras|ellos|ellas|ustedes|me|te|se|nos|os|le|les|mí|ti|sí|conmigo|contigo|consigo|mi|mis|tu|tus|su|sus|nuestro|nuestra|nuestros|nuestras|vuestro|vuestra|vuestros|vuestras|mío|mía|míos|mías|tuyo|tuya|tuyos|tuyas|suyo|suya|suyos|suyas|alguien|nadie|algo|nada",
  "qué|quién|quiénes|cuál|cuáles|dónde|adónde|cuándo|cómo|cuánto|cuánta|cuántos|cuántas|que|quien|quienes|cual|cuales|cuyo|cuya|cuyos|cuyas|donde|cuando|como|cuanto",
  "a|ante|bajo|con|contra|de|desde|durante|en|entre|hacia|hasta|mediante|para|por|según|sin|sobre|tras|encima|debajo|delante|detrás|enfrente|cerca|lejos|dentro|fuera|lado|aquí|ahí|allí|allá",
  "y|e|o|u|pero|sino|porque|aunque|si|ni|pues|así|luego|mientras|además|también|tampoco|embargo|ya|todavía|aún|siempre|nunca|jamás|no|bien|mal|mejor|peor|mayor|menor",
  "soy|eres|es|somos|sois|son|era|eras|éramos|erais|eran|fui|fuiste|fue|fuimos|fuisteis|fueron|sea|seas|seamos|seáis|sean|estoy|estás|está|estamos|estáis|están|estaba|estabas|estábamos|estabais|estaban|estuve|estuviste|estuvo|estuvimos|estuvisteis|estuvieron|esté|estés|estén|he|has|ha|hemos|habéis|han|había|habías|habíamos|habíais|habían|hay|hubo|voy|vas|va|vamos|vais|van|iba|ibas|íbamos|ibais|iban",
].join("|")})$`);

export default defineClassroom({
  lang: "es",
  siteTitle: "icanspeak Spanish",
  paths: {
    classes: "/profesores/clases",
    klass: "/profesores/clases/clase",
    tests: "/profesores/pruebas",
    testResult: "/profesores/pruebas/resultado",
    surveyResult: "/profesores/encuestas/resultado",
    teacherGames: "/profesores/juegos",
    partnerSheets: "/profesores/fichas/parejas",
    speaking: "/expresion-oral",
    pronunciationCheck: "/comprobar-pronunciacion",
    cardSet: "/juego-de-tarjetas",
    cardsLearn: "/profesores/tarjetas/aprender",
    cardsPhoto: "/profesores/tarjetas/foto",
    // The teacher signpost (LkWegweiser.astro).
    syllabus: "/programa",
    worksheets: "/profesores/fichas",
    worksheetFolder: "/profesores/fichas/carpeta",
    surveys: "/profesores/encuestas",
    explainGame: "/profesores/juegos/explicar",
  },
  articleHint: "el or la",

  // The Einstieg screens of the lesson mode (from src/lib/unterricht/einstieg.js).
  einstieg: {
    bild: {
      fragen: ["¿Quién está en la foto?", "¿Dónde están las personas?", "¿Qué hacen o qué dicen?"],
      redemittel: ["Veo …", "En la foto hay …", "Creo que dicen: «…»"],
    },
    wortigel: ["Pienso en …", "La palabra … va bien con el tema.", "En mi idioma se dice …"],
    wiederholung: ["Usamos … cuando …", "Por ejemplo: …", "Mi frase: …"],
  },

  // One word of a Wortfeld in the lesson's Wortschatz step (from src/lib/unterricht/seitenDaten.js).
  wortfeldWort(t, lexikon) {
    // "la carta": a noun written with its article. The article is split off only when the rest
    // is an A1 word, so phrases like "una botella de agua" or "la semana pasada" stay whole.
    const [, artikel, wort] = /^(el|la|los|las) (\S.*)$/.exec(t) ?? [, null, t];
    const w = lexikon.get(t) ?? lexikon.get(wort);
    return w
      ? { text: w.lemma, artikel: w.gender ?? artikel, plural: w.plural ?? null, beispiel: w.example ?? null }
      : { text: t, artikel: null };
  },

  // The timetable (from src/lib/stundenplan.js and src/lib/stundenplanLinks.js).
  plan: {
    // Grammar strings of the course plan → grammar topic pages (keys of grammarCatalog).
    grammarRules: [
      // C1
      [/Sequence of tenses|subjunctive and sequence/, ["konjunktiv-1"]],
      [/Emphasis and cleft/, ["es-korrelat"]],
      [/Conditions without si/, ["passiversatz"]],
      [/Non-finite clauses/, ["futur-2"]],
      [/^como si/, ["irreale-vergleiche"]],
      [/Modal periphrases/, ["subjektive-modalverben"]],
      [/Formal connectors/, ["nominale-praepositionen"]],
      [/Nominalisation/, ["nominalisierung"]],
      [/Formal relatives/, ["partizipialattribute"]],
      [/Cohesion/, ["textkohaerenz"]],
      [/Prefixes and derivation/, ["verbpraefixe"]],
      [/Review: formal style/, ["nominalisierung", "nominale-praepositionen"]],
      // B2
      [/Imperfect subjunctive/, ["konjunktiv2"]],
      [/Unreal conditions/, ["modalsaetze"]],
      [/Passive and se/, ["passiv"]],
      [/Relative clauses with (subjunctive|prepositions)/, ["relativsaetze-was-wo"]],
      [/[Rr]eported speech/, ["zumal-wohingegen"]],
      [/Subjunctive in opinion/, ["zweiteilige-konnektoren"]],
      [/Concession and consequence/, ["konsekutivsaetze"]],
      [/Probability/, ["negationswoerter"]],
      [/Accidental se/, ["irgend"]],
      [/Verbs of change/, ["fokuspartikeln"]],
      [/Discourse markers/, ["modalpartikeln"]],
      [/Adjectives \+ prepositions/, ["adjektive-mit-praepositionen"]],
      [/Collocations/, ["nomen-verb-verbindungen"]],
      [/Review: subjunctive and conditions/, ["infinitiv-mit-zu", "konditionalsaetze", "modalsaetze"]],
      [/linkers$/, ["konnektoren-grund-gegengrund"]],
      // B1
      [/Perfecto or indefinido/, ["zustandspassiv"]],
      [/Indefinido or imperfecto|Review: past tenses/, ["praeteritum-plusquamperfekt"]],
      [/Pluscuamperfecto/, ["passiv-b1"]],
      [/Futuro simple/, ["futur"]],
      [/Condicional simple/, ["funktionen-von-werden"]],
      [/^Imperative/, ["imperativ"]],
      [/Present subjunctive/, ["infinitiv-mit-zu"]],
      [/Subjunctive after wishes/, ["verben-als-nomen"]],
      [/Infinitive or subjunctive/, ["infinitiv-ohne-zu"]],
      [/^Purpose/, ["finalsaetze"]],
      [/Time clauses|time clauses/, ["temporale-nebensaetze"]],
      [/Real conditions/, ["konditionalsaetze"]],
      [/por or para/, ["als-oder-wenn"]],
      [/^Time: desde/, ["temporale-praepositionen-b1"]],
      [/^Relative clauses:/, ["relativpronomen"]],
      [/Indirect questions/, ["indirekte-fragen"]],
      [/Verbal periphrases/, ["lassen"]],
      [/^Linkers/, ["konnektoren-grund-gegengrund"]],
      [/Possessive pronouns/, ["genitiv"]],
      [/Adjective position and short forms/, ["adjektivdeklination"]],
      [/estar \+ participle/, ["partizip-als-adjektiv"]],
      [/Verbs \+ prepositions/, ["verben-praepositionen"]],
      [/Pronouns after prepositions/, ["da-wo-woerter"]],
      [/ser and estar: when the meaning/, ["nutzen-benutzen"]],
      [/Verbs like gustar/, ["positionsverben"]],
      [/Word formation/, ["wortbildung-nomen"]],
      [/lo \+ adjective/, ["adjektive-als-nomen"]],
      // A2
      [/Pretérito perfecto/, ["perfekt"]],
      [/[Pp]retérito indefinido/, ["zusammengesetzte-verben"]],
      [/Pretérito imperfecto/, ["n-deklination"]],
      [/^ir a \+ infinitive/, ["trennbare-verben"]],
      [/^estar \+ gerund/, ["komposita"]],
      [/^Reflexive verbs/, ["reflexive-verben"]],
      [/^Direct object pronouns/, ["akkusativ"]],
      [/^Indirect object pronouns/, ["dativ"]],
      [/^tener que|^deber/, ["modalverben"]],
      [/^Comparatives/, ["komparativ-superlativ"]],
      [/^Saying where/, ["lokale-praepositionen"]],
      [/^a or en/, ["wechselpraepositionen"]],
      [/^Indefinites/, ["indefinitpronomen"]],
      [/^muy, mucho/, ["satzstellung"]],
      [/^Negation/, ["negation"]],
      [/^porque, como/, ["nebensaetze-weil-dass"]],
      [/^Polite requests/, ["konjunktiv2-hoeflich"]],
      [/^Frequency|^Saying how often/, ["positionsadverbien"]],
      [/^Adverbs/, ["adjektivdeklination-a2"]],
      [/^Article or no article/, ["artikel-oder-nicht"]],
      [/^Ordinal numbers/, ["ordinalzahlen"]],
      // A1
      [/^Subject pronouns/, ["personalpronomen"]],
      [/^ser and estar(?!: when)/, ["verb-position-2"]],
      [/^Nouns and gender/, ["nomen"]],
      [/^Articles/, ["artikel"]],
      [/^Plurals/, ["plural"]],
      [/^Numbers/, ["zahlen"]],
      [/^Yes\/no questions/, ["ja-nein-fragen"]],
      [/^Question words/, ["w-fragen"]],
      [/^Present tense/, ["praesens"]],
      [/^Key irregular verbs/, ["konjugation"]],
      [/^Stem-changing/, ["praeteritum-sein-haben"]],
      [/^hay or está/, ["berufe-mit-in"]],
      [/^Possessives/, ["possessivartikel"]],
      [/^Demonstratives/, ["welcher-dieser"]],
      [/^gustar/, ["gern"]],
      [/^Telling the time/, ["temporale-praepositionen"]],
      [/^Linking words/, ["aduso"]],
      [/^Adjectives:/, ["adjektive-nach-sein"]],
    ],
    videoQuery: (level, name) => `Spanish grammar ${level} ${name} explained`,
    examHref(text) {
      // The exam pages keep their old slots until the routes run (docs/content-plan.md §2):
      // SIELE = /siele/niveles, DELE = /dele.
      if (/SIELE/.test(text)) return "/siele/niveles";
      if (/DELE/.test(text)) return "/dele";
      return null;
    },
    objectPronouns: AKKUSATIV,
    videos: VIDEOS,
    wordsName: (cefr) => `Word list ${cefr}`,
    gameName: (cefr) => `Vocabulary bingo ${cefr}`,
  },

  // The class-test question pool (from src/lib/klassentest/pool.js).
  testPool: {
    grammarWord: GRAMMAR_WORD,
    grammarText: (o) => String(o).toLowerCase(),
    fold: (w) => String(w).toLowerCase().normalize("NFD").replace(/[\u0301\u0308]/g, ""),
    collation: "es",
  },
});
