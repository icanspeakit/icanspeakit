// @ts-check
/* This course's part of the worksheets (@icanspeak/classroom: arbeitsblatt/*, partneruebungen/*,
 * praesentationDeck.js, worksheet/version.js; keys documented in
 * packages/classroom/src/worksheets/course.js). Plain JS, Node-safe: it imports only
 * defineWorksheets and this course's articles plugin. Moved here unchanged from the course's own
 * copies of those modules (extract-worksheets). */
import { defineWorksheets } from "@icanspeak/classroom/worksheets/course.js";
import { isDrillNoun } from "./articles.js";

export default defineWorksheets({
  collation: "pt",
  printSlugs: { vocabulary: "imprimir", work: "print" },
  wholeLevel: (level) => `Whole level ${level}, mixed`,

  // The grammar sheet (from src/lib/arbeitsblatt/grammatik.js).
  grammarSheet: { paperHint: "none", answerColumn: "Lösung", matchIndex: false },

  // The vocabulary sheet (from src/lib/arbeitsblatt/wortschatz.js).
  vocabSheet: {
    clean: (s) => String(s).toLowerCase().replace(/[^a-záàâãéêíóôõúüçñäöß]/g, ""),
    token: /^([¿¡«„"(]*)(.*?)([.,!?;:»“")]*)$/,
    nounArticle: (w) => (isDrillNoun(w) ? w.gender : false),
  },

  // Partner B's room: the five differences (from src/lib/arbeitsblatt/zimmerSzene.js).
  room: {
    katze: ["O gato está debaixo da mesa.", "O gato está na cama."],
    vase: ["O vaso está na mesa.", "O vaso está no parapeito."],
    schuhe: ["Os sapatos estão à frente do armário.", "Os sapatos estão debaixo da cama."],
    ball: ["A bola está entre o armário e a cama.", "A bola está à frente da porta."],
    uhr: ["O relógio está em cima da porta.", "O relógio está em cima da secretária."],
  },

  // The partner sheets and Tandembögen (from src/lib/partneruebungen/render.js and schema.js).
  partner: {
    lang: "pt-PT",
    punct: /[.,!?¿¡;:„“"«»…]/g,
    trimStart: (s) => s.replace(/^[¿¡]+/, ""),
    infinitiveOpens: (head, first) => /(ar|er|ir|ôr|or)(-se)?$/.test(head) && head.length >= 4 && head.slice(0, 2) === first.slice(0, 2),
    question: { open: "", close: "?" },
    strip: { number: (n) => `Número ${n}: `, think: "Creo que: …" },
    kitchen: {
      answerHint: "Follow the arrow with that number and answer: “Põe …”.",
      askHint: "Ask: “Onde está … agora?” Check with your picture.",
      tiles: (it) => ["onde", it.verb, "o Bruno", it.ding],
      buildHint: "Build the question from the tiles and put the blue verb in the right form. Write down A's answer.",
      answerExample: "Answer from your notes: “Põe o tacho no fogão” becomes “O tacho está no fogão”.",
      keyHead: ["Part 1: pôr", "Part 2: estar"],
    },
  },

  // The Tandembogen's phrases (from src/lib/partneruebungen/tandem.js).
  tandem: {
    choice: [
      { p1: "Número 1: … O que está certo?", p2: "Acho que é: …" },
      { p1: "Eu acho que é: … E tu?", p2: "A minha resposta é: …" },
      { p1: "Desculpa, podes repetir, por favor?", p2: "Número 2: …" },
    ],
    questions: [
      { p1: "Número 1: …?", p2: "Um momento … Acho que: …" },
      { p1: "Está certo?", p2: "Acho que sim. / Não, é melhor: …" },
      { p1: "Desculpa, podes repetir, por favor?", p2: "Número 2: …?" },
    ],
  },

  // The grammar sheet's "New version" bar (worksheet/version.js).
  versions: false,
});
