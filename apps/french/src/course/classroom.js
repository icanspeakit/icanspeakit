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
// /pronoms-complements is a page of its own, not in grammarCatalog ([id] route): the plan links it too.
const AKKUSATIV = { key: "akkusativ", name: "Direct object pronouns", href: "/pronoms-complements", level: "A2" };

const VIDEOS = Object.fromEntries(["A1", "A2", "B1", "B2", "C1"].map((l) => [l, [videoSearch(`Videos in French for ${l} (YouTube search)`, `learn French ${l} with subtitles`)]]));

// Grammar words: a closed set of French words the learner chooses among by grammar alone.
// Checked word by word, lower case ("à la", "est-ce que", "-ent").
const GRAMMAR_WORD = new RegExp(`^(?:${[
  "-?(?:e|es|s|x|ent|ons|ez|ais|ait|aient|ions|iez|ai|a|as|é|ée|és|ées|i|ie|is|it|u|ue|us|ant|ment|er|ir|re|aux|al|ale|eux|euse|if|ive)",
  "le|la|l'|les|un|une|des|du|de|d'|au|aux|ce|cet|cette|ces|ça|cela|ceci|quel|quelle|quels|quelles|chaque|tout|toute|tous|toutes|autre|autres|même|mêmes|plusieurs|quelques|aucun|aucune|beaucoup|peu|trop|assez|très|plus|moins|aussi|si|tant|autant|certains|certaines",
  "je|j'|tu|il|elle|on|nous|vous|ils|elles|me|m'|te|t'|se|s'|lui|leur|leurs|y|en|moi|toi|soi|eux|mon|ma|mes|ton|ta|tes|son|sa|ses|notre|nos|votre|vos|mien|mienne|miens|miennes|tien|tienne|tiens|tiennes|sien|sienne|siens|siennes|nôtre|nôtres|vôtre|vôtres|celui|celle|ceux|celles|celui-ci|celle-ci|celui-là|celle-là|quelqu'un|quelque|chose|personne|rien|lequel|laquelle|lesquels|lesquelles|auquel|auxquels|auxquelles|duquel|desquels|desquelles",
  "qui|que|qu'|quoi|où|dont|quand|comment|combien|pourquoi|est-ce",
  "à|chez|dans|sur|sous|devant|derrière|avant|après|avec|sans|pour|par|contre|entre|depuis|pendant|vers|jusqu'à|jusque|côté|face|près|loin|ici|là|dessus|dessous|dedans|dehors|au-dessus|au-dessous|malgré|selon",
  "et|ou|mais|donc|or|ni|car|parce|puisque|lorsque|quoique|bien|mal|mieux|pire|meilleur|meilleure|meilleurs|meilleures|pourtant|cependant|alors|ainsi|ne|n'|pas|jamais|toujours|souvent|déjà|encore|non|oui",
  "suis|es|est|sommes|êtes|sont|étais|était|étions|étiez|étaient|été|serai|sera|sois|soit|soyons|soyez|soient|ai|as|a|avons|avez|ont|avais|avait|avions|aviez|avaient|eu|aurai|aura|aie|aies|ait|ayons|ayez|aient|vais|vas|va|allons|allez|vont|allais|allait|allé|allée|allés|allées",
].join("|")})$`);

export default defineClassroom({
  lang: "fr",
  siteTitle: "icanspeak French",
  paths: {
    classes: "/enseignants/classes",
    klass: "/enseignants/classes/classe",
    tests: "/enseignants/tests",
    testResult: "/enseignants/tests/resultat",
    surveyResult: "/enseignants/sondages/resultat",
    teacherGames: "/enseignants/jeux",
    partnerSheets: "/enseignants/fiches/binomes",
    speaking: "/expression-orale",
    pronunciationCheck: "/verification-prononciation",
    cardSet: "/jeu-de-cartes",
    cardsLearn: "/enseignants/cartes/apprendre",
    cardsPhoto: "/enseignants/cartes/photo",
    // The teacher signpost (LkWegweiser.astro).
    syllabus: "/programme",
    worksheets: "/enseignants/fiches",
    worksheetFolder: "/enseignants/fiches/classeur",
    surveys: "/enseignants/sondages",
    explainGame: "/enseignants/jeux/expliquer",
  },
  articleHint: "le or la (un or une before a vowel)",

  // The Einstieg screens of the lesson mode (from src/lib/unterricht/einstieg.js).
  einstieg: {
    bild: {
      fragen: ["Qui est sur la photo ?", "Où sont les personnes ?", "Qu'est-ce qu'elles font ou qu'est-ce qu'elles disent ?"],
      redemittel: ["Je vois …", "Sur la photo, il y a …", "Je crois qu'elles disent : « … »"],
    },
    wortigel: ["Je pense à …", "Le mot … va bien avec le thème.", "Dans ma langue, on dit …"],
    wiederholung: ["Usamos … cuando …", "Por ejemplo: …", "Mi frase: …"],
  },

  // One word of a Wortfeld in the lesson's Wortschatz step (from src/lib/unterricht/seitenDaten.js).
  wortfeldWort(t, lexikon) {
    // "la carte Vitale": a noun written with its article. The article is split off only when the
    // rest is an A1 word, so phrases like "une bouteille d'eau" or "la semaine dernière" stay whole.
    // A noun that elides (l'adresse) shows un / une, so the gender stays visible (content-plan §1.4).
    const [, art, wort] = /^(le |la |les |l')(\S.*)$/.exec(t) ?? [, null, t];
    const w = lexikon.get(t) ?? lexikon.get(wort);
    if (!w) return { text: t, artikel: null };
    const g = w.gender ?? art?.trim() ?? null;
    const artikel = g === "l'" ? (w.genus === "f" ? "une" : w.genus === "m" ? "un" : null) : g;
    return { text: w.lemma, artikel, plural: w.plural ?? null, beispiel: w.example ?? null };
  },

  // The timetable (from src/lib/stundenplan.js and src/lib/stundenplanLinks.js).
  plan: {
    // Grammar strings of the course plan → grammar topic pages (keys of grammarCatalog).
    grammarRules: [
      // C1
      [/^Subjonctif passé|Review: subjunctive and tense/, ["konjunktiv-1"]],
      [/^Cleft sentences/, ["es-korrelat"]],
      [/^Conditions without si/, ["passiversatz"]],
      [/^Futur antérieur/, ["futur-2"]],
      [/^comme si/, ["irreale-vergleiche"]],
      [/^Modal nuance/, ["subjektive-modalverben"]],
      [/^Formal connectors/, ["nominale-praepositionen"]],
      [/Nominalisation/, ["nominalisierung"]],
      [/^Participle clauses/, ["partizipialattribute"]],
      [/^Cohesion/, ["textkohaerenz"]],
      [/^Passé simple/, ["verbpraefixe"]],
      [/^Review: formal style/, ["nominalisierung", "nominale-praepositionen"]],
      // B2
      [/^Si clauses|Review: subjunctive and si clauses/, ["konjunktiv2"]],
      [/^Plus-que-parfait/, ["modalsaetze"]],
      [/^Passive/, ["passiv"]],
      [/^lequel/, ["relativsaetze-was-wo"]],
      [/[Rr]eported speech/, ["zumal-wohingegen"]],
      [/^Subjunctive after opinion/, ["zweiteilige-konnektoren"]],
      [/^Concession/, ["konsekutivsaetze"]],
      [/^Participle agreement/, ["partizip-als-adjektiv"]],
      [/^n'importe/, ["irgend"]],
      [/^Gérondif/, ["fokuspartikeln"]],
      [/^Discourse markers/, ["modalpartikeln"]],
      [/^Adjectives \+ prepositions/, ["adjektive-mit-praepositionen"]],
      [/^Collocations/, ["nomen-verb-verbindungen"]],
      [/connecteurs$/, ["konnektoren-grund-gegengrund"]],
      // B1
      [/^Passé composé or imparfait|Review: past tenses/, ["praeteritum-plusquamperfekt"]],
      [/^Futur simple/, ["futur"]],
      [/^Conditionnel/, ["funktionen-von-werden"]],
      [/^Subjonctif présent/, ["infinitiv-mit-zu"]],
      [/^Subjunctive after wishes/, ["verben-als-nomen"]],
      [/^Infinitive or subjunctive/, ["infinitiv-ohne-zu"]],
      [/^Purpose/, ["finalsaetze"]],
      [/[Tt]ime clauses/, ["temporale-nebensaetze"]],
      [/^Real conditions/, ["konditionalsaetze"]],
      [/^quand or si/, ["als-oder-wenn"]],
      [/^depuis, il y a/, ["temporale-praepositionen-b1"]],
      [/^Relative pronouns/, ["relativpronomen"]],
      [/^Indirect questions/, ["indirekte-fragen"]],
      [/^faire \+ infinitive/, ["lassen"]],
      [/^Linkers/, ["konnektoren-grund-gegengrund"]],
      [/^Possessive pronouns/, ["genitiv"]],
      [/^Double object pronouns/, ["zustandspassiv"]],
      [/^Demonstrative pronouns/, ["passiv-b1"]],
      [/^Adjective position/, ["adjektivdeklination"]],
      [/^Verbs \+ à and de/, ["verben-praepositionen"]],
      [/^y and en/, ["da-wo-woerter"]],
      [/^savoir or connaître/, ["nutzen-benutzen"]],
      [/^Verbs like plaire/, ["positionsverben"]],
      [/^Word formation/, ["wortbildung-nomen"]],
      [/^ce qui, ce que/, ["adjektive-als-nomen"]],
      [/^Review: subjunctive and conditions/, ["infinitiv-mit-zu", "konditionalsaetze"]],
      // A2
      [/^Passé composé with avoir|^Passé composé: first steps|^Passé composé with être and avoir/, ["perfekt"]],
      [/^Passé composé with être/, ["zusammengesetzte-verben"]],
      [/^Imparfait/, ["n-deklination"]],
      [/^Futur proche/, ["trennbare-verben"]],
      [/^être en train de|^venir de, être en train de/, ["komposita"]],
      [/^Reflexive verbs/, ["reflexive-verben"]],
      [/^Direct object pronouns/, ["akkusativ"]],
      [/^Indirect object pronouns/, ["dativ"]],
      [/^pouvoir|^devoir/, ["modalverben"]],
      [/^Imperative/, ["imperativ"]],
      [/^Comparatives/, ["komparativ-superlativ"]],
      [/^Saying where/, ["lokale-praepositionen"]],
      [/^Towns and countries/, ["wechselpraepositionen"]],
      [/^Indefinites/, ["indefinitpronomen"]],
      [/^Partitive articles/, ["satzstellung"]],
      [/^Negation: ne … (plus|jamais)/, ["negationswoerter"]],
      [/^parce que/, ["nebensaetze-weil-dass"]],
      [/^Polite requests/, ["konjunktiv2-hoeflich"]],
      [/^Frequency|^Saying how often/, ["positionsadverbien"]],
      [/^Adverbs/, ["adjektivdeklination-a2"]],
      [/^Article or no article/, ["artikel-oder-nicht"]],
      [/^Ordinal numbers/, ["ordinalzahlen"]],
      // A1
      [/^Subject pronouns/, ["personalpronomen"]],
      [/^être and avoir/, ["praeteritum-sein-haben"]],
      [/^Nouns and gender/, ["nomen"]],
      [/^Articles/, ["artikel"]],
      [/^Plurals/, ["plural"]],
      [/^Numbers/, ["zahlen"]],
      [/^Yes\/no questions/, ["ja-nein-fragen"]],
      [/^Question words/, ["w-fragen"]],
      [/^Present of -er verbs/, ["praesens"]],
      [/^Present of -ir and -re verbs/, ["verb-position-2"]],
      [/^Key irregular verbs/, ["konjugation"]],
      [/^Negation: ne … pas/, ["negation"]],
      [/^il y a or c'est|^c'est or il est/, ["berufe-mit-in"]],
      [/^Possessives/, ["possessivartikel"]],
      [/^Demonstratives/, ["welcher-dieser"]],
      [/^aimer/, ["gern"]],
      [/^Telling the time/, ["temporale-praepositionen"]],
      [/^Linking words/, ["aduso"]],
      [/^Adjectives:/, ["adjektive-nach-sein"]],
    ],
    videoQuery: (level, name) => `French grammar ${level} ${name} explained`,
    examHref(text) {
      // The exam pages keep their old slots until the routes run (docs/content-plan.md §2):
      // TCF = /tcf (telc slot), TEF = /tef (testdaf slot), DELF / DALF = /delf-dalf (goethe slot).
      if (/TCF/.test(text)) return "/tcf";
      if (/TEF/.test(text)) return "/tef";
      if (/DELF|DALF/.test(text)) return "/delf-dalf";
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
    fold: (w) => String(w).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
    collation: "fr",
  },
});
