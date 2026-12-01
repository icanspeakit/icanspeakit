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
// /pronomes-complemento is a page of its own, not in grammarCatalog ([id] route): the plan links it too.
const AKKUSATIV = { key: "akkusativ", name: "Direct object pronouns", href: "/pronomes-complemento", level: "A2" };

const VIDEOS = Object.fromEntries(["A1", "A2", "B1", "B2", "C1"].map((l) => [l, [videoSearch(`Videos in European Portuguese for ${l} (YouTube search)`, `learn European Portuguese from Portugal ${l} with subtitles`)]]));

// Grammar words: a closed set of Portuguese words the learner chooses among by grammar alone
// (articles and their contractions, pronouns, prepositions, linkers, ser/estar/ter/haver/ir).
// Checked word by word, lower case ("na", "por que", "-ando").
const GRAMMAR_WORD = new RegExp(`^(?:${[
  "-?(?:o|a|os|as|e|es|s|m|ns|is|ar|er|ir|ado|ada|ados|adas|ido|ida|idos|idas|ando|endo|indo|mente|íssimo|íssima|ão|ões|ães|ãos|inho|inha|zinho|zinha)",
  "o|a|os|as|um|uma|uns|umas|ao|aos|à|às|do|da|dos|das|no|na|nos|nas|num|numa|nuns|numas|dum|duma|pelo|pela|pelos|pelas",
  "este|esta|estes|estas|isto|esse|essa|esses|essas|isso|aquele|aquela|aqueles|aquelas|aquilo|deste|desta|destes|destas|disto|desse|dessa|desses|dessas|disso|daquele|daquela|daqueles|daquelas|daquilo|neste|nesta|nestes|nestas|nisto|nesse|nessa|nesses|nessas|nisso|naquele|naquela|naqueles|naquelas|naquilo|àquele|àquela|àqueles|àquelas|àquilo",
  "cada|todo|toda|todos|todas|tudo|outro|outra|outros|outras|muito|muita|muitos|muitas|pouco|pouca|poucos|poucas|bastante|bastantes|demasiado|demasiada|demasiados|demasiadas|mais|menos|tão|tanto|tanta|tantos|tantas|algum|alguma|alguns|algumas|nenhum|nenhuma|nenhuns|nenhumas|vários|várias|ambos|ambas|qualquer|quaisquer",
  "eu|tu|ele|ela|você|nós|vós|eles|elas|vocês|me|te|se|nos|vos|lhe|lhes|lo|la|los|las|mo|ma|mos|to|ta|lho|lha|lhos|lhas|mim|ti|si|comigo|contigo|consigo|connosco|convosco",
  "meu|minha|meus|minhas|teu|tua|teus|tuas|seu|sua|seus|suas|nosso|nossa|nossos|nossas|vosso|vossa|vossos|vossas|dele|dela|deles|delas|alguém|ninguém|algo|nada",
  "que|quê|quem|qual|quais|onde|aonde|donde|quando|como|quanto|quanta|quantos|quantas|porque|porquê|cujo|cuja|cujos|cujas",
  "ante|após|até|com|contra|de|desde|durante|em|entre|para|perante|por|sem|sob|sobre|trás|atrás|cima|baixo|debaixo|frente|diante|perto|longe|dentro|fora|lado|aqui|aí|ali|lá|cá",
  "e|ou|mas|porém|contudo|embora|nem|pois|portanto|então|assim|logo|enquanto|além|também|já|ainda|sempre|nunca|jamais|não|sim|bem|mal|melhor|pior|maior|menor|caso|conforme|tal",
  "sou|és|é|somos|sois|são|era|eras|éramos|éreis|eram|fui|foste|foi|fomos|fostes|foram|seja|sejas|sejamos|sejais|sejam|estou|estás|está|estamos|estais|estão|estava|estavas|estávamos|estáveis|estavam|estive|estiveste|esteve|estivemos|estivestes|estiveram|esteja|estejas|estejamos|estejam",
  "tenho|tens|tem|temos|tendes|têm|tinha|tinhas|tínhamos|tínheis|tinham|tive|tiveste|teve|tivemos|tivestes|tiveram|há|houve|havia|hei|hás|hão|vou|vais|vai|vamos|ides|vão|ia|ias|íamos|íeis|iam",
].join("|")})$`);

export default defineClassroom({
  lang: "pt-PT",
  siteTitle: "icanspeak Portuguese",
  paths: {
    classes: "/professores/turmas",
    klass: "/professores/turmas/turma",
    tests: "/professores/testes",
    testResult: "/professores/testes/resultado",
    surveyResult: "/professores/inqueritos/resultado",
    teacherGames: "/professores/jogos",
    partnerSheets: "/professores/fichas/pares",
    speaking: "/expressao-oral",
    pronunciationCheck: "/verificar-pronuncia",
    cardSet: "/conjunto-de-cartoes",
    cardsLearn: "/professores/cartoes/aprender",
    cardsPhoto: "/professores/cartoes/foto",
    // The teacher signpost (LkWegweiser.astro).
    syllabus: "/programa",
    worksheets: "/professores/fichas",
    worksheetFolder: "/professores/fichas/pasta",
    surveys: "/professores/inqueritos",
    explainGame: "/professores/jogos/explicar",
  },
  articleHint: "o or a",

  // The Einstieg screens of the lesson mode (from src/lib/unterricht/einstieg.js).
  einstieg: {
    bild: {
      fragen: ["Quem está na fotografia?", "Onde estão as pessoas?", "O que estão a fazer ou a dizer?"],
      redemittel: ["Vejo …", "Na fotografia há …", "Acho que estão a dizer: «…»"],
    },
    wortigel: ["Penso em …", "A palavra … tem a ver com o tema.", "Na minha língua diz-se …"],
    wiederholung: ["Usamos … quando …", "Por exemplo: …", "A minha frase: …"],
  },

  // One word of a Wortfeld in the lesson's Wortschatz step (from src/lib/unterricht/seitenDaten.js).
  wortfeldWort(t, lexikon) {
    // "a carta": a noun written with its article. The article is split off only when the rest
    // is an A1 word, so phrases like "uma garrafa de água" or "a semana passada" stay whole.
    // A plural article ("os pais") keeps the text as written: the lexicon entry is singular.
    const [, artikel, wort] = /^(o|a|os|as) (\S.*)$/.exec(t) ?? [, null, t];
    const w = lexikon.get(t) ?? (artikel === "o" || artikel === "a" ? lexikon.get(wort) : undefined);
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
      [/Conditions without se/, ["passiversatz"]],
      [/Non-finite clauses/, ["futur-2"]],
      [/^como se/, ["irreale-vergleiche"]],
      [/Modal periphrases/, ["subjektive-modalverben"]],
      [/Formal connectors/, ["nominale-praepositionen"]],
      [/Nominalisation/, ["nominalisierung"]],
      [/Formal relatives/, ["partizipialattribute"]],
      [/Cohesion/, ["textkohaerenz"]],
      [/Prefixes and derivation/, ["verbpraefixe"]],
      [/^Mesoclisis/, ["mesoclise"]],
      [/^Simple pluperfect/, ["mais-que-perfeito-simples"]],
      [/Review: formal style/, ["nominalisierung", "nominale-praepositionen"]],
      // B2
      [/Imperfect subjunctive/, ["konjunktiv2"]],
      [/Unreal conditions/, ["modalsaetze"]],
      [/Passive and -?se/, ["passiv"]],
      [/Relative clauses: que saiba|Relative clauses with (subjunctive|prepositions)/, ["relativsaetze-was-wo"]],
      [/[Rr]eported speech/, ["zumal-wohingegen"]],
      [/Subjunctive in opinion/, ["zweiteilige-konnektoren"]],
      [/Concession and consequence/, ["konsekutivsaetze"]],
      [/Personal infinitive/, ["negationswoerter"]],
      [/Accidental dative/, ["irgend"]],
      [/Verbs of change/, ["fokuspartikeln"]],
      [/Discourse markers/, ["modalpartikeln"]],
      [/Adjectives \+ prepositions/, ["adjektive-mit-praepositionen"]],
      [/Collocations/, ["nomen-verb-verbindungen"]],
      [/Review: subjunctive and conditions/, ["infinitiv-mit-zu", "konditionalsaetze", "modalsaetze"]],
      [/linkers$/, ["konnektoren-grund-gegengrund"]],
      // B1
      [/Perfeito composto/, ["zustandspassiv"]],
      [/Perfeito or imperfeito|Review: past tenses/, ["praeteritum-plusquamperfekt"]],
      [/Mais-que-perfeito composto/, ["passiv-b1"]],
      [/^The future/, ["futur"]],
      [/^Condicional/, ["funktionen-von-werden"]],
      [/^Imperative/, ["imperativ"]],
      [/Present subjunctive/, ["infinitiv-mit-zu"]],
      [/Subjunctive after wishes/, ["verben-als-nomen"]],
      [/Infinitive or subjunctive/, ["infinitiv-ohne-zu"]],
      [/^Purpose/, ["finalsaetze"]],
      [/Time clauses|time clauses/, ["temporale-nebensaetze"]],
      [/Real conditions/, ["konditionalsaetze"]],
      [/^por or para/, ["als-oder-wenn"]],
      [/^há… que|^Time: desde/, ["temporale-praepositionen-b1"]],
      [/^Relative clauses:(?! que saiba)/, ["relativpronomen"]],
      [/Indirect questions/, ["indirekte-fragen"]],
      [/^Clitic placement/, ["clitic-placement"]],
      [/Verbal periphrases/, ["lassen"]],
      [/^Linkers/, ["konnektoren-grund-gegengrund"]],
      [/Possessive pronouns/, ["genitiv"]],
      [/Adjective position and short forms/, ["adjektivdeklination"]],
      [/^estar \+ participle/, ["partizip-als-adjektiv"]],
      [/Verbs \+ prepositions/, ["verben-praepositionen"]],
      [/Pronouns after prepositions/, ["da-wo-woerter"]],
      [/ser and estar: when the meaning/, ["nutzen-benutzen"]],
      [/Verbs like apetecer/, ["positionsverben"]],
      [/Word formation/, ["wortbildung-nomen"]],
      [/^O \+ adjective/, ["adjektive-als-nomen"]],
      // A2
      [/Pretérito perfeito simples/, ["perfekt"]],
      [/Pretérito perfeito, irregular/, ["zusammengesetzte-verben"]],
      [/Pretérito imperfeito/, ["n-deklination"]],
      [/^ir \+ infinitive/, ["trennbare-verben"]],
      [/^estar a \+ infinitive/, ["komposita"]],
      [/^Reflexive verbs/, ["reflexive-verben"]],
      [/^Direct object pronouns/, ["akkusativ"]],
      [/^Indirect object pronouns/, ["dativ"]],
      [/^Verb \+ infinitive/, ["modalverben"]],
      [/^Comparatives/, ["komparativ-superlativ"]],
      [/^Saying where/, ["lokale-praepositionen"]],
      [/^a, para or em/, ["wechselpraepositionen"]],
      [/^algo, nada/, ["indefinitpronomen"]],
      [/^muito, pouco/, ["satzstellung"]],
      [/^Negation/, ["negation"]],
      [/^porque, como/, ["nebensaetze-weil-dass"]],
      [/^Polite requests/, ["konjunktiv2-hoeflich"]],
      [/^How often|^Frequency|^Saying how often/, ["positionsadverbien"]],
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
      [/^Verbs that change in the eu form/, ["praeteritum-sein-haben"]],
      [/^há or está/, ["berufe-mit-in"]],
      [/^Possessives/, ["possessivartikel"]],
      [/^Demonstratives/, ["welcher-dieser"]],
      [/^gostar de/, ["gern"]],
      [/^Telling the time/, ["temporale-praepositionen"]],
      [/^Linking words/, ["aduso"]],
      [/^Adjectives:/, ["adjektive-nach-sein"]],
    ],
    videoQuery: (level, name) => `European Portuguese grammar ${level} ${name} explained`,
    examHref(text) {
      // The exam pages keep their old slots until the routes run (docs/content-plan.md §2):
      // The level check = /caple/level-check, the CAPLE exams = /caple.
      if (/SIELE|[Ll]evel check/.test(text)) return "/caple/level-check";
      if (/CAPLE|ACESSO|CIPLE|DEPLE|DIPLE|DAPLE|DUPLE|DELE/.test(text)) return "/caple";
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
    // Accents off for the look-alike ranking (\u00e1 \u00e0 \u00e2 \u00e3 \u00e9 \u00ea \u00ed \u00f3 \u00f4 \u00f5 \u00fa \u00fc \u00e7 \u2192 plain letters).
    fold: (w) => String(w).toLowerCase().normalize("NFD").replace(/[\u0300-\u0308\u0327]/g, ""),
    collation: "pt",
  },
});
