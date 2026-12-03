// @ts-check
/* This course's part of the worksheets (@icanspeak/classroom: arbeitsblatt/*, partneruebungen/*,
 * praesentationDeck.js, worksheet/version.js; keys documented in
 * packages/classroom/src/worksheets/course.js). Plain JS, Node-safe: it imports only
 * defineWorksheets and this course's articles plugin. Moved here unchanged from the course's own
 * copies of those modules (extract-worksheets). */
import { defineWorksheets } from "@icanspeak/classroom/worksheets/course.js";

export default defineWorksheets({
  collation: "de",
  printSlugs: { vocabulary: "print", work: "print" },
  wholeLevel: (level) => `Ganze Stufe ${level}, gemischt`,

  // The grammar sheet (from src/lib/arbeitsblatt/grammatik.js).
  grammarSheet: { paperHint: "replace", answerColumn: "Answer", matchIndex: true },

  // The vocabulary sheet (from src/lib/arbeitsblatt/wortschatz.js).
  vocabSheet: {
    clean: (s) => String(s).toLowerCase().replace(/[^a-zäöüß]/g, ""),
    token: /^([„"(]*)(.*?)([.,!?;:“")]*)$/,
    nounArticle: (w) => (["a", "an", "some"].includes(w.gender) && !w.pluralOnly ? w.gender : false),
  },

  // Partner B's room: the five differences (from src/lib/arbeitsblatt/zimmerSzene.js).
  room: {
    katze: ["The cat is under the table.", "The cat is on the bed."],
    vase: ["The vase is on the table.", "The vase is on the windowsill."],
    schuhe: ["The shoes are in front of the wardrobe.", "The shoes are under the bed."],
    ball: ["The ball is between the wardrobe and the bed.", "The ball is in front of the door."],
    uhr: ["The clock is above the door.", "The clock is above the desk."],
  },

  // The partner sheets and Tandembögen (from src/lib/partneruebungen/render.js and schema.js).
  partner: {
    lang: "en",
    punct: /[.,!?;:„“"…]/g,
    trimStart: (s) => s,
    infinitiveOpens: null,
    question: { open: "", close: "?" },
    strip: { number: (n) => `Number ${n}: `, think: "I think: …" },
    kitchen: {
      answerHint: "Follow the arrow with that number and answer with “He …”.",
      askHint: "Ask: “Where is … now?” Check with your picture.",
      tiles: (it) => ["where", it.verb, "Bruno", it.ding],
      buildHint: "Build the question from the tiles (add does). Write down A's answer.",
      answerExample: "Answer from your notes: “He puts the pot on the hob” becomes “The pot is on the hob”.",
      keyHead: ["Part 1: Where to?", "Part 2: Where?"],
    },
  },

  // The Tandembogen's phrases (from src/lib/partneruebungen/tandem.js).
  tandem: {
    choice: [
      { p1: "Number 1: … What's right?", p2: "I think: …" },
      { p1: "I think: … And you?", p2: "My answer is: …" },
      { p1: "Sorry? Can you say that again, please?", p2: "Number 2: …" },
    ],
    questions: [
      { p1: "Number 1: …?", p2: "Just a moment … I think: …" },
      { p1: "Is that right?", p2: "I think so. / No, better: …" },
      { p1: "Sorry? Can you say that again, please?", p2: "Number 2: …?" },
    ],
  },

  // The present mode's words (praesentationDeck.js): English still has the older German ones
  // (moved here unchanged; content work, see the extract-worksheets report).
  deck: {
    listen: "Anhören",
    end: "Ende der Präsentation",
    endHint: "Noch Fragen? Dann zeig die ganze Regel.",
    seeRule: "Regel ansehen",
    backToLesson: "Zurück zur Stunde",
    toExercises: "Zu den Übungen",
    turn: "Jetzt in Sätzen",
    turnHint: "Hört zu und sprecht nach.",
    presentation: "Präsentation",
    fullscreen: "Vollbild",
    closePresentation: "Präsentation schließen",
    close: "Schließen",
    back: "Zurück",
    next: "Weiter",
    backToPresentation: "Zurück zur Präsentation",
    showPresentation: "Präsentation zeigen",
  },

  // The grammar sheet's "New version" bar (worksheet/version.js).
  versions: true,
});
