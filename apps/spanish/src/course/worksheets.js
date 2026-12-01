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
  printSlugs: { vocabulary: "imprimir", work: "imprimir" },
  wholeLevel: (level) => `Whole level ${level}, mixed`,

  // The grammar sheet (from src/lib/arbeitsblatt/grammatik.js).
  grammarSheet: { paperHint: "replace", answerColumn: "Answer", matchIndex: true },

  // The vocabulary sheet (from src/lib/arbeitsblatt/wortschatz.js).
  vocabSheet: {
    clean: (s) => String(s).toLowerCase().replace(/[^a-záéíóúüñäöß]/g, ""),
    token: /^([¿¡«„"(]*)(.*?)([.,!?;:»“")]*)$/,
    nounArticle: (w) => (isDrillNoun(w) ? w.gender : false),
  },

  // Partner B's room: the five differences (from src/lib/arbeitsblatt/zimmerSzene.js).
  room: {
    katze: ["El gato está debajo de la mesa.", "El gato está en la cama."],
    vase: ["El jarrón está en la mesa.", "El jarrón está en el alféizar."],
    schuhe: ["Los zapatos están delante del armario.", "Los zapatos están debajo de la cama."],
    ball: ["La pelota está entre el armario y la cama.", "La pelota está delante de la puerta."],
    uhr: ["El reloj está encima de la puerta.", "El reloj está encima del escritorio."],
  },

  // The partner sheets and Tandembögen (from src/lib/partneruebungen/render.js and schema.js).
  partner: {
    lang: "es",
    punct: /[.,!?¿¡;:„“"«»…]/g,
    trimStart: (s) => s.replace(/^[¿¡]+/, ""),
    infinitiveOpens: (head, first) => /(ar|er|ir|ír)(se)?$/.test(head) && head.length >= 4 && head.slice(0, 2) === first.slice(0, 2),
    question: { open: "¿", close: "?" },
    strip: { number: (n) => `Número ${n}: `, think: "Creo que: …" },
    kitchen: {
      answerHint: "Follow the arrow with that number and answer: “Pone …”.",
      askHint: "Ask: “¿Dónde está … ahora?” Check with your picture.",
      tiles: (it) => ["dónde", it.verb, "Bruno", it.ding],
      buildHint: "Build the question from the tiles and put the blue verb in the right form. Write down A's answer.",
      answerExample: "Answer from your notes: “Pone la olla en la vitrocerámica” becomes “La olla está en la vitrocerámica”.",
      keyHead: ["Part 1: poner", "Part 2: estar"],
    },
  },

  // The Tandembogen's phrases (from src/lib/partneruebungen/tandem.js).
  tandem: {
    choice: [
      { p1: "Número 1: … ¿Qué es correcto?", p2: "Creo que es: …" },
      { p1: "Yo creo que es: … ¿Y tú?", p2: "Mi respuesta es: …" },
      { p1: "Perdona, ¿puedes repetir, por favor?", p2: "Número 2: …" },
    ],
    questions: [
      { p1: "Número 1: ¿…?", p2: "Un momento … Creo que: …" },
      { p1: "¿Está bien?", p2: "Creo que sí. / No, mejor: …" },
      { p1: "Perdona, ¿puedes repetir, por favor?", p2: "Número 2: ¿…?" },
    ],
  },

  // The grammar sheet's "New version" bar (worksheet/version.js).
  versions: true,
});
