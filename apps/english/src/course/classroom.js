// @ts-check
/* This course's part of the classroom tools (@icanspeak/classroom: klassen*, klassentest/*,
 * umfrage/*, unterricht/*, stundenplan*; keys documented in packages/classroom/src/course.js).
 * Plain JS, no imports beyond defineClassroom. Moved here unchanged from the course's own
 * copies of those modules (extract-classroom). */
import { defineClassroom } from "@icanspeak/classroom/course.js";

// The timetable's videos and the page of its own it links as a topic (from src/lib/stundenplanLinks.js).
// Free video series for the level, shown in Stunde 1's Einstieg. Hand-picked and checked
// (2026-10-26): the DW pages state their level themselves; Easy German is street
// interviews with subtitles, from B1 on. External, so the page opens them in a new tab.
const DW = "https://learngerman.dw.com/de";
const NICO = { name: "Nicos Weg (DW, Videokurs)", href: `${DW}/nicos-weg/c-36519687`, ext: true };
const EASY = { name: "Easy German (YouTube)", href: "https://www.youtube.com/@EasyGerman", ext: true };
const VIDEO_THEMA = { name: "Video-Thema (DW)", href: `${DW}/video-thema/s-55861568`, ext: true };
const NACHRICHTEN = { name: "Langsam gesprochene Nachrichten (DW)", href: `${DW}/langsam-gesprochene-nachrichten/s-60040332`, ext: true };
// /object-pronouns is a page of its own, not in grammarCatalog ([id] route): the plan links it too.
const AKKUSATIV = { key: "akkusativ", name: "Akkusativ", href: "/object-pronouns", level: "A1" };

const VIDEOS = { A1: [NICO], A2: [NICO], B1: [NICO, EASY], B2: [VIDEO_THEMA, EASY], C1: [VIDEO_THEMA, NACHRICHTEN] };

// Grammar words: a closed set of English words the learner chooses among by grammar alone.
// Checked word by word, lower case, curly apostrophes made straight ("in the", "doesn't", "-ing").
const GRAMMAR_WORD = new RegExp(`^(?:${[
  "-?(?:s|es|ed|d|ing|er|est|ly|ier|iest)",
  "a|an|the|some|any|no|this|that|these|those|each|every|all|both|either|neither|enough|much|many|few|little|more|most|less|least|fewer|other|another",
  "i|me|my|mine|myself|you|your|yours|yourself|yourselves|he|him|his|himself|she|her|hers|herself|it|its|itself|we|us|our|ours|ourselves|they|them|their|theirs|themselves|one|someone|somebody|something|anyone|anybody|anything|nobody|nothing|everyone|everything",
  "who|whom|whose|which|what|where|when|why|how|whoever|whatever|whichever|wherever|whenever|however",
  "in|on|at|to|for|from|of|with|without|by|about|into|onto|over|under|since|until|till|during|before|after|between|among|through|across|behind|opposite|near|next|above|below|against|towards|around|up|down|off|out|away|back|like",
  "and|or|but|so|because|although|though|if|unless|while|whereas|despite|spite|whether|as|than|then|nor|not|only|also|even|too|yet|still|already|just|ever|never|once|otherwise|therefore",
  "am|is|are|was|were|be|been|being|have|has|had|having|do|does|did|done|doing|will|would|shall|should|can|could|may|might|must|ought|need|used|going|get|got|gotten",
  "'s|'re|'m|'ve|'d|'ll|(?:is|are|was|were|has|have|had|do|does|did|wo|would|ca|could|should|must|need|might)n't|can't|won't|shan't",
].join("|")})$`);

export default defineClassroom({
  lang: "en",
  siteTitle: "icanspeak English",
  paths: {
    classes: "/teachers/classes",
    klass: "/teachers/classes/class",
    tests: "/teachers/tests",
    testResult: "/teachers/tests/result",
    surveyResult: "/teachers/surveys/result",
    teacherGames: "/teachers/games",
    partnerSheets: "/teachers/worksheets/partner",
    speaking: "/speaking",
    pronunciationCheck: "/pronunciation-check",
    cardSet: "/card-set",
    cardsLearn: "/teachers/cards/learn",
    cardsPhoto: "/teachers/cards/photo",
    // The teacher signpost (LkWegweiser.astro).
    syllabus: "/syllabus",
    worksheets: "/teachers/worksheets",
    worksheetFolder: "/teachers/worksheets/folder",
    surveys: "/teachers/surveys",
    explainGame: "/teachers/games/explain",
  },
  articleHint: "a/an/some",

  // English's classroom links as they were (latent base-path bugs; see legacy.noBaseLinks in
  // packages/classroom/src/course.js). Fix = drop the switch.
  legacy: { noBaseLinks: true },

  // The Einstieg screens of the lesson mode (from src/lib/unterricht/einstieg.js).
  einstieg: {
    bild: {
      fragen: ["Who is in the photo?", "Where are the people?", "What are they doing or saying?"],
      redemittel: ["I can see …", "In the photo there is/are …", "I think they are saying: “…”"],
    },
    wortigel: ["I'm thinking of …", "The word … fits the topic.", "In my language it's called …"],
    wiederholung: ["We use … when …", "For example: …", "My sentence: …"],
  },

  // One word of a Wortfeld in the lesson's Wortschatz step (from src/lib/unterricht/seitenDaten.js).
  wortfeldWort(t, lexikon) {
    // "a menu": a noun written with its article. The article is split off only when the rest
    // is an A1 word, so phrases like "a bottle of water" or "a week ago" stay whole.
    const [, artikel, wort] = /^(a|an|some) (\S.*)$/.exec(t) ?? [, null, t];
    const w = lexikon.get(t) ?? lexikon.get(wort);
    return w
      ? { text: w.lemma, artikel: w.gender ?? artikel, plural: w.plural ?? null, beispiel: w.example ?? null }
      : { text: t, artikel: null };
  },

  // The timetable (from src/lib/stundenplan.js and src/lib/stundenplanLinks.js).
  plan: {
    // Grammar strings of the course plan → grammar topic pages (keys of grammarCatalog).
    grammarRules: [
      [/Modal perfects|should have|must have/, ["subjektive-modalverben"]],
      [/Distancing|distancing|is said to|It is said that|it is said that/, ["konjunktiv-1"]],
      [/Inversion/, ["passiversatz"]],
      [/Cleft/, ["es-korrelat"]],
      [/Future continuous|future perfect/, ["futur-2"]],
      [/Unreal past|as if/, ["irreale-vergleiche"]],
      [/Third conditional|\bwish\b/, ["konjunktiv2"]],
      [/Second conditional|first conditional|conditionals/, ["konditionalsaetze"]],
      [/passive: present simple|passive: present and past/, ["passiv-b1"]],
      [/[Pp]assive/, ["passiv"]],
      [/Narrative tenses|past continuous|past perfect/, ["praeteritum-plusquamperfekt"]],
      [/Present perfect continuous/, ["zustandspassiv"]],
      [/Present perfect(?! continuous)/, ["zusammengesetzte-verben"]],
      [/used to/, ["n-deklination"]],
      [/Past of be/, ["praeteritum-sein-haben"]],
      [/Past simple/, ["perfekt"]],
      [/Future forms|going to|will for predictions/, ["futur"]],
      [/[Pp]resent continuous/, ["konjugation"]],
      [/Present simple/, ["praesens"]],
      [/Subject pronouns|be: am, is, are/, ["personalpronomen"]],
      [/Object pronouns/, ["akkusativ"]],
      [/Possessive/, ["possessivartikel"]],
      [/Wh- questions/, ["w-fragen"]],
      [/Yes\/no questions|Short answers/, ["ja-nein-fragen"]],
      [/Word order/, ["verb-position-2"]],
      [/Plural/, ["plural"]],
      [/Articles: a, an, the|^a \/ an/, ["artikel"]],
      [/the or no article/, ["artikel-oder-nicht"]],
      [/There is \/ there are/, ["berufe-mit-in"]],
      [/Adjectives after be/, ["adjektive-nach-sein"]],
      [/Numbers up to|Telling the time/, ["zahlen"]],
      [/Ordinal numbers/, ["ordinalzahlen"]],
      [/this, that, these, those|this \/ that/, ["welcher-dieser"]],
      [/like \/ love \/ hate/, ["gern"]],
      [/Imperatives/, ["imperativ"]],
      [/Prepositions of time/, ["temporale-praepositionen"]],
      [/for and since|for, since, during/, ["temporale-praepositionen-b1"]],
      [/and, but, or, so/, ["aduso"]],
      [/Prepositions of place and movement/, ["wechselpraepositionen"]],
      [/Prepositions of place/, ["lokale-praepositionen"]],
      [/Adverbs of frequency/, ["positionsadverbien"]],
      [/Adverbs of manner/, ["adjektivdeklination-a2"]],
      [/[Cc]omparatives|[Ss]uperlatives|as … as/, ["komparativ-superlativ"]],
      [/can for ability|must and have to|have to \/ don't have to|should for advice|should and shouldn't|could \/ couldn't/, ["modalverben"]],
      [/Polite requests|Suggestions/, ["konjunktiv2-hoeflich"]],
      [/some, any|somebody, nothing/, ["indefinitpronomen"]],
      [/Countable and uncountable|much, many|How much \/ how many/, ["satzstellung"]],
      [/questions and negatives/, ["negation"]],
      [/Two objects/, ["dativ"]],
      [/because, so and that/, ["nebensaetze-weil-dass"]],
      [/Reflexive pronouns|each other/, ["reflexive-verben"]],
      [/Phrasal verbs/, ["trennbare-verben"]],
      [/Reported speech|reported speech/, ["funktionen-von-werden"]],
      [/Indirect questions/, ["indirekte-fragen"]],
      [/-ing or to/, ["infinitiv-mit-zu"]],
      [/Gerunds/, ["verben-als-nomen"]],
      [/make, let, help/, ["infinitiv-ohne-zu"]],
      [/have something done/, ["lassen"]],
      [/Purpose/, ["finalsaetze"]],
      [/Time clauses|time clauses/, ["temporale-nebensaetze"]],
      [/when or if/, ["als-oder-wenn"]],
      [/Contrast|although/, ["konnektoren-grund-gegengrund"]],
      [/'s or of/, ["genitiv"]],
      [/Order of adjectives/, ["adjektivdeklination"]],
      [/-ed and -ing adjectives/, ["partizip-als-adjektiv"]],
      [/Verbs \+ prepositions/, ["verben-praepositionen"]],
      [/Prepositions at the end/, ["da-wo-woerter"]],
      [/make or do/, ["nutzen-benutzen"]],
      [/Confusing verbs/, ["positionsverben"]],
      [/Noun suffixes/, ["wortbildung-nomen"]],
      [/Defining relative clauses/, ["relativpronomen"]],
      [/Non-defining relative|Relative clauses: whose, where/, ["relativsaetze-was-wo"]],
      [/Modals of deduction/, ["modalsaetze"]],
      [/so … that|such … that|too, enough/, ["konsekutivsaetze"]],
      [/Paired conjunctions/, ["zweiteilige-konnektoren"]],
      [/Formal linkers|whereas|Review: distancing and linkers/, ["zumal-wohingegen"]],
      [/Negative words/, ["negationswoerter"]],
      [/-ever words/, ["irgend"]],
      [/Focus adverbs/, ["fokuspartikeln"]],
      [/Discourse markers/, ["modalpartikeln"]],
      [/Adjectives \+ prepositions/, ["adjektive-mit-praepositionen"]],
      [/[Cc]ollocations/, ["nomen-verb-verbindungen"]],
      [/Formal prepositions/, ["nominale-praepositionen"]],
      [/Nominalisation|nominalisation|formal style/, ["nominalisierung"]],
      [/Participle clauses/, ["partizipialattribute"]],
      [/Cohesion/, ["textkohaerenz"]],
      [/Verb prefixes/, ["verbpraefixe"]],
      [/Review: linkers/, ["konnektoren-grund-gegengrund", "temporale-nebensaetze"]],
      [/Linkers for arguments/, ["konnektoren-grund-gegengrund"]],
      [/Reporting and distancing/, ["konjunktiv-1"]],
    ],
    videoQuery: (level, name) => `English grammar ${level} ${name} explained`,
    examHref(text) {
      // The exam pages keep their old slots until the routes run (docs/content-plan.md §2):
      // Trinity ISE = /trinity, Cambridge English = /cambridge, IELTS = /ielts.
      if (/Trinity/.test(text)) return "/trinity";
      if (/Cambridge/.test(text)) return "/cambridge";
      if (/IELTS/.test(text)) return "/ielts";
      return null;
    },
    objectPronouns: AKKUSATIV,
    videos: VIDEOS,
    wordsName: (cefr) => `Word list ${cefr}`,
    gameName: (cefr) => `Wortschatz-Bingo ${cefr}`,
  },

  // The class-test question pool (from src/lib/klassentest/pool.js).
  testPool: {
    grammarWord: GRAMMAR_WORD,
    grammarText: (o) => String(o).toLowerCase().replace(/[’‘]/g, "'"),
    fold: (w) => String(w).toLowerCase().replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ß/g, "ss"),
    collation: "de",
  },
});
