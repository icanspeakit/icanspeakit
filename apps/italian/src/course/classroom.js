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
// /pronomi-complemento is a page of its own, not in grammarCatalog ([id] route): the plan links it too.
const AKKUSATIV = { key: "akkusativ", name: "Direct object pronouns", href: "/pronomi-complemento", level: "A2" };

const VIDEOS = Object.fromEntries(["A1", "A2", "B1", "B2", "C1"].map((l) => [l, [videoSearch(`Videos in Italian for ${l} (YouTube search)`, `learn Italian ${l} with subtitles`)]]));

// Grammar words: a closed set of Italian words the learner chooses among by grammar alone.
// Checked word by word, lower case ("nella", "perché", "-ando"). Elided forms (l', dell', c'è)
// count as one word.
const GRAMMAR_WORD = new RegExp(`^(?:${[
  "-?(?:o|a|i|e|are|ere|ire|ato|ata|ati|ate|ito|ita|iti|ite|uto|uta|uti|ute|ando|endo|mente|issimo|issima|issimi|issime)",
  "il|lo|la|l'|i|gli|le|un|uno|una|un'|del|dello|della|dell'|dei|degli|delle|al|allo|alla|all'|ai|agli|alle|dal|dallo|dalla|dall'|dai|dagli|dalle|nel|nello|nella|nell'|nei|negli|nelle|sul|sullo|sulla|sull'|sui|sugli|sulle|col|coi",
  "questo|questa|questi|queste|quello|quella|quelli|quelle|quel|quei|quegli|quell'|ogni|tutto|tutta|tutti|tutte|altro|altra|altri|altre|molto|molta|molti|molte|poco|poca|pochi|poche|tanto|tanta|tanti|tante|troppo|troppa|troppi|troppe|più|meno|così|alcuni|alcune|qualche|nessun|nessuno|nessuna|ciascuno|ciascuna|entrambi|entrambe|parecchi|parecchie",
  "io|tu|lui|lei|noi|voi|loro|mi|ti|si|ci|vi|li|ne|me|te|se|ce|ve|sé|glielo|gliela|glieli|gliele|gliene|mio|mia|miei|mie|tuo|tua|tuoi|tue|suo|sua|suoi|sue|nostro|nostra|nostri|nostre|vostro|vostra|vostri|vostre|qualcuno|qualcosa|niente|nulla",
  "che|chi|cosa|quale|quali|dove|quando|come|quanto|quanta|quanti|quante|perché|cui",
  "di|a|da|in|con|su|per|tra|fra|senza|verso|durante|dopo|prima|sopra|sotto|davanti|dietro|accanto|vicino|lontano|dentro|fuori|contro|presso|qui|qua|lì|là",
  "e|ed|o|oppure|ma|però|anche|né|quindi|allora|mentre|inoltre|neanche|nemmeno|già|ancora|sempre|mai|non|bene|male|meglio|peggio|migliore|peggiore|maggiore|minore|invece|cioè|poi",
  "sono|sei|è|siamo|siete|ero|eri|era|eravamo|eravate|erano|fui|fosti|fu|fummo|foste|furono|sia|siano|fossi|fosse|fossimo|fossero|sarò|sarà|sarei|sarebbe|stato|stata|stati|state|ho|hai|ha|abbiamo|avete|hanno|avevo|avevi|aveva|avevamo|avevate|avevano|abbia|abbiano|avessi|avesse|avrò|avrà|avrei|avrebbe|avuto|sto|stai|sta|stiamo|stanno|stavo|stava|vado|vai|va|andiamo|andate|vanno|c'è",
].join("|")})$`);

export default defineClassroom({
  lang: "it",
  siteTitle: "icanspeak Italian",
  paths: {
    classes: "/insegnanti/classi",
    klass: "/insegnanti/classi/classe",
    tests: "/insegnanti/test",
    testResult: "/insegnanti/test/risultato",
    surveyResult: "/insegnanti/sondaggi/risultato",
    teacherGames: "/insegnanti/giochi",
    partnerSheets: "/insegnanti/schede/coppie",
    speaking: "/parlato",
    pronunciationCheck: "/verifica-pronuncia",
    cardSet: "/set-di-carte",
    cardsLearn: "/insegnanti/carte/impara",
    cardsPhoto: "/insegnanti/carte/foto",
    // The teacher signpost (LkWegweiser.astro).
    syllabus: "/programma",
    worksheets: "/insegnanti/schede",
    worksheetFolder: "/insegnanti/schede/cartella",
    surveys: "/insegnanti/sondaggi",
    explainGame: "/insegnanti/giochi/spiega",
  },
  articleHint: "el or la",

  // The Einstieg screens of the lesson mode (from src/lib/unterricht/einstieg.js).
  einstieg: {
    bild: {
      fragen: ["Chi c'è nella foto?", "Dove sono le persone?", "Che cosa fanno o che cosa dicono?"],
      redemittel: ["Vedo …", "Nella foto c'è …", "Penso che dicano: «…»"],
    },
    wortigel: ["Penso a …", "La parola … va bene con il tema.", "Nella mia lingua si dice …"],
    wiederholung: ["Usamos … cuando …", "Por ejemplo: …", "Mi frase: …"],
  },

  // One word of a Wortfeld in the lesson's Wortschatz step (from src/lib/unterricht/seitenDaten.js).
  wortfeldWort(t, lexikon) {
    // "la carta" or "l'indirizzo": a noun written with its article. The article is split off
    // only when the rest is an A1 word, so phrases like "una bottiglia di" or "sabato prossimo"
    // stay whole.
    const [, artikel, wort] = /^(il|lo|la|i|gli|le) (\S.*)$/.exec(t) ?? /^(l')(\S.*)$/.exec(t) ?? [, null, t];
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
      [/^Sequence of tenses/, ["konjunktiv-1"]],
      [/^Emphasis and cleft/, ["es-korrelat"]],
      [/^Conditions without se/, ["passiversatz"]],
      [/^Non-finite clauses/, ["futur-2"]],
      [/^come se/, ["irreale-vergleiche"]],
      [/^Passato remoto/, ["subjektive-modalverben"]],
      [/^Formal connectors/, ["nominale-praepositionen"]],
      [/^Nominalisation/, ["nominalisierung"]],
      [/^Formal relatives/, ["partizipialattribute"]],
      [/^Cohesion/, ["textkohaerenz"]],
      [/^Prefixes and derivation/, ["verbpraefixe"]],
      [/Review: formal style/, ["nominalisierung", "nominale-praepositionen"]],
      [/Review: congiuntivo and sequence/, ["konjunktiv-1", "konjunktiv2"]],
      // B2
      [/^Congiuntivo imperfetto/, ["konjunktiv2"]],
      [/^Periodo ipotetico/, ["modalsaetze"]],
      [/^Passive and si/, ["passiv"]],
      [/^Relative clauses with/, ["relativsaetze-was-wo"]],
      [/[Rr]eported speech/, ["zumal-wohingegen"]],
      [/^Congiuntivo in opinion/, ["zweiteilige-konnektoren"]],
      [/^Concession and consequence/, ["konsekutivsaetze"]],
      [/^Probability/, ["negationswoerter"]],
      [/^Gerundio and participle/, ["irgend"]],
      [/^Verbs of change/, ["fokuspartikeln"]],
      [/^Discourse markers/, ["modalpartikeln"]],
      [/^Adjectives \+ prepositions/, ["adjektive-mit-praepositionen"]],
      [/^Collocations/, ["nomen-verb-verbindungen"]],
      [/Review: congiuntivo and conditions/, ["infinitiv-mit-zu", "konditionalsaetze", "modalsaetze"]],
      [/linkers$/, ["konnektoren-grund-gegengrund"]],
      // B1
      [/^Passato prossimo or imperfetto/, ["zustandspassiv"]],
      [/^Trapassato|Review: past tenses/, ["praeteritum-plusquamperfekt"]],
      [/^ci and ne/, ["passiv-b1"]],
      [/^Futuro semplice/, ["futur"]],
      [/^Condizionale/, ["funktionen-von-werden"]],
      [/^Imperative/, ["imperativ"]],
      [/^Congiuntivo presente/, ["infinitiv-mit-zu"]],
      [/^Congiuntivo after/, ["verben-als-nomen"]],
      [/^Infinitive or congiuntivo/, ["infinitiv-ohne-zu"]],
      [/^Purpose/, ["finalsaetze"]],
      [/Time clauses|time clauses/, ["temporale-nebensaetze"]],
      [/^Real conditions/, ["konditionalsaetze"]],
      [/^Combined pronouns/, ["als-oder-wenn"]],
      [/^Time: da/, ["temporale-praepositionen-b1"]],
      [/^Relative clauses:/, ["relativpronomen"]],
      [/Indirect questions/, ["indirekte-fragen"]],
      [/^fare \+ infinitive/, ["lassen"]],
      [/^Linkers/, ["konnektoren-grund-gegengrund"]],
      [/^Verbal periphrases/, ["genitiv"]],
      [/^Adjective position and short forms/, ["adjektivdeklination"]],
      [/^Participles/, ["partizip-als-adjektiv"]],
      [/^Verbs \+ prepositions/, ["verben-praepositionen"]],
      [/^Stressed pronouns/, ["da-wo-woerter"]],
      [/^sapere or conoscere/, ["nutzen-benutzen"]],
      [/^Verbs like piacere/, ["positionsverben"]],
      [/^Word formation/, ["wortbildung-nomen"]],
      [/^il \+ adjective/, ["adjektive-als-nomen"]],
      // A2
      [/^Passato prossimo with avere|^Passato prossimo:|^Passato prossimo and imperfetto/, ["perfekt"]],
      [/^Passato prossimo with essere/, ["zusammengesetzte-verben"]],
      [/^Imperfetto/, ["n-deklination"]],
      [/^Future plans/, ["trennbare-verben"]],
      [/^stare \+ gerundio/, ["komposita"]],
      [/^Reflexive verbs/, ["reflexive-verben"]],
      [/^Direct object pronouns/, ["akkusativ"]],
      [/^Indirect object pronouns/, ["dativ"]],
      [/^Modal verbs/, ["modalverben"]],
      [/^Comparatives/, ["komparativ-superlativ"]],
      [/^Saying where|^a, in or da/, ["lokale-praepositionen"]],
      [/^Prepositions with articles/, ["wechselpraepositionen"]],
      [/^Indefinites/, ["indefinitpronomen"]],
      [/^Quantity/, ["satzstellung"]],
      [/^Negation/, ["negation"]],
      [/^perché, siccome/, ["nebensaetze-weil-dass"]],
      [/^Polite requests/, ["konjunktiv2-hoeflich"]],
      [/^Frequency/, ["positionsadverbien"]],
      [/^Adverbs/, ["adjektivdeklination-a2"]],
      [/^Article or no article/, ["artikel-oder-nicht"]],
      [/^Ordinal numbers/, ["ordinalzahlen"]],
      // A1
      [/^Subject pronouns/, ["personalpronomen"]],
      [/^essere and stare/, ["verb-position-2"]],
      [/^essere and avere/, ["praeteritum-sein-haben"]],
      [/^Nouns and gender/, ["nomen"]],
      [/^Articles/, ["artikel"]],
      [/^Plurals/, ["plural"]],
      [/^Numbers/, ["zahlen"]],
      [/^Yes\/no questions/, ["ja-nein-fragen"]],
      [/^Question words/, ["w-fragen"]],
      [/^Present tense/, ["praesens"]],
      [/^Key irregular verbs/, ["konjugation"]],
      [/^c'è \/ ci sono/, ["berufe-mit-in"]],
      [/^Possessives/, ["possessivartikel"]],
      [/^Demonstratives/, ["welcher-dieser"]],
      [/^piacere/, ["gern"]],
      [/^Telling the time/, ["temporale-praepositionen"]],
      [/^Linking words/, ["aduso"]],
      [/^Adjectives:/, ["adjektive-nach-sein"]],
    ],
    videoQuery: (level, name) => `Italian grammar ${level} ${name} explained`,
    examHref(text) {
      // The exam pages keep their old slots until the routes run (docs/content-plan.md §2):
      // CELI = /celi (the telc slot), CILS = /cils (the goethe slot), PLIDA = /plida (the
      // testdaf slot). CERT.IT has no page of its own yet.
      if (/CELI/.test(text)) return "/celi";
      if (/CILS/.test(text)) return "/cils";
      if (/PLIDA/.test(text)) return "/plida";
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
