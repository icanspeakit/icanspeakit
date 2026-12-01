// @ts-check
/* This course's part of the worksheets (@icanspeak/classroom: arbeitsblatt/*, partneruebungen/*,
 * praesentationDeck.js, worksheet/version.js; keys documented in
 * packages/classroom/src/worksheets/course.js). Plain JS, Node-safe: it imports only
 * defineWorksheets and this course's articles plugin. Moved here unchanged from the course's own
 * copies of those modules (extract-worksheets). */
import { defineWorksheets } from "@icanspeak/classroom/worksheets/course.js";
import { isDrillNoun } from "./articles.js";

export default defineWorksheets({
  collation: "es",
  printSlugs: { vocabulary: "stampa", work: "stampa" },
  wholeLevel: (level) => `Whole level ${level}, mixed`,

  // The grammar sheet (from src/lib/arbeitsblatt/grammatik.js).
  grammarSheet: { paperHint: "none", answerColumn: "Lösung", matchIndex: false },

  // The vocabulary sheet (from src/lib/arbeitsblatt/wortschatz.js).
  vocabSheet: {
    clean: (s) => String(s).toLowerCase().replace(/[^a-záéíóúüñäöß]/g, ""),
    token: /^([¿¡«„"(]*)(.*?)([.,!?;:»“")]*)$/,
    nounArticle: (w) => (isDrillNoun(w) ? w.gender : false),
  },

  // Partner B's room: the five differences (from src/lib/arbeitsblatt/zimmerSzene.js).
  room: {
    katze: ["Il gatto è sotto il tavolo.", "Il gatto è sul letto."],
    vase: ["Il vaso è sul tavolo.", "Il vaso è sul davanzale."],
    schuhe: ["Le scarpe sono davanti all'armadio.", "Le scarpe sono sotto il letto."],
    ball: ["La palla è tra l'armadio e il letto.", "La palla è davanti alla porta."],
    uhr: ["L'orologio è sopra la porta.", "L'orologio è sopra la scrivania."],
  },

  // The partner sheets and Tandembögen (from src/lib/partneruebungen/render.js and schema.js).
  partner: {
    lang: "it",
    punct: /[.,!?¿¡;:„“"«»…]/g,
    trimStart: (s) => s.replace(/^[¿¡]+/, ""),
    infinitiveOpens: (head, first) => /(are|ere|ire|arsi|ersi|irsi)$/.test(head) && head.length >= 4 && head.slice(0, 2) === first.slice(0, 2),
    question: { open: "", close: "?" },
    strip: { number: (n) => `Numero ${n}: `, think: "Creo que: …" },
    kitchen: {
      answerHint: "Follow the arrow with that number and answer: “Mette …”.",
      askHint: "Ask: “Dov’è … adesso?” Check with your picture.",
      tiles: (it) => ["dove", it.verb, "Bruno", it.ding],
      buildHint: "Build the question from the tiles and put the blue verb in the right form. Write down A's answer.",
      answerExample: "Answer from your notes: “Mette la pentola sul piano cottura” becomes “La pentola è sul piano cottura”.",
      keyHead: ["Part 1: mettere", "Part 2: essere"],
    },
  },

  // The Tandembogen's phrases (from src/lib/partneruebungen/tandem.js).
  tandem: {
    choice: [
      { p1: "Numero 1: … Qual è giusto?", p2: "Penso che sia: …" },
      { p1: "Io penso che sia: … E tu?", p2: "La mia risposta è: …" },
      { p1: "Scusa, puoi ripetere, per favore?", p2: "Numero 2: …" },
    ],
    questions: [
      { p1: "Numero 1: …?", p2: "Un momento … Penso che sia: …" },
      { p1: "Va bene così?", p2: "Credo di sì. / No, meglio: …" },
      { p1: "Scusa, puoi ripetere, per favore?", p2: "Numero 2: …?" },
    ],
  },

  // The grammar sheet's "New version" bar (worksheet/version.js).
  versions: false,
});
