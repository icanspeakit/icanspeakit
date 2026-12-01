// @ts-check
/* This course's part of the worksheets (@icanspeak/classroom: arbeitsblatt/*, partneruebungen/*,
 * praesentationDeck.js, worksheet/version.js; keys documented in
 * packages/classroom/src/worksheets/course.js). Plain JS, Node-safe: it imports only
 * defineWorksheets and this course's articles plugin. Moved here unchanged from the course's own
 * copies of those modules (extract-worksheets). */
import { defineWorksheets } from "@icanspeak/classroom/worksheets/course.js";
import { isDrillNoun, drillChoice } from "./articles.js";

// An elided article or pronoun before the word (l'école, d'eau, qu'il) is not part of it.
const ELIDED = /^(?:[ldjmnstc]|qu|jusqu|lorsqu|puisqu)['’]/i;

export default defineWorksheets({
  collation: "fr",
  printSlugs: { vocabulary: "impression", work: "impression" },
  wholeLevel: (level) => `Whole level ${level}, mixed`,

  // The grammar sheet (from src/lib/arbeitsblatt/grammatik.js).
  grammarSheet: { paperHint: "match", answerColumn: "Answer", matchIndex: true },

  // The vocabulary sheet (from src/lib/arbeitsblatt/wortschatz.js).
  vocabSheet: {
    clean: (s) => String(s).toLowerCase().replace(ELIDED, "").replace(/[^a-zàâæçéèêëîïôœùûüÿ-]/g, ""),
    token: /^([«„"(]*(?:(?:[ldjmnstc]|qu|jusqu|lorsqu|puisqu)['’])?)(.*?)([.,!?;:»“")]*)$/i,
    nounArticle: (w) => (isDrillNoun(w) ? drillChoice(w).answer : false),
  },

  // Partner B's room: the five differences (from src/lib/arbeitsblatt/zimmerSzene.js).
  room: {
    katze: ["Le chat est sous la table.", "Le chat est sur le lit."],
    vase: ["Le vase est sur la table.", "Le vase est sur le rebord de la fenêtre."],
    schuhe: ["Les chaussures sont devant l'armoire.", "Les chaussures sont sous le lit."],
    ball: ["La balle est entre l'armoire et le lit.", "La balle est devant la porte."],
    uhr: ["L'horloge est au-dessus de la porte.", "L'horloge est au-dessus du bureau."],
  },

  // The partner sheets and Tandembögen (from src/lib/partneruebungen/render.js and schema.js).
  partner: {
    lang: "fr",
    punct: /[.,!?¿¡;:„“"«»…]/g,
    trimStart: (s) => s.replace(/^[¿¡]+/, ""),
    infinitiveOpens: (head, first, w) => {
        const inf = head === "se" || head === "s'" ? w.split(" ")[1] ?? "" : head;
        return /(er|ir|re|oir)$/.test(inf) && inf.length >= 4 && inf.slice(0, 2) === first.slice(0, 2);
      },
    question: { open: "", close: "&nbsp;?" },
    strip: { number: (n) => `Numéro ${n}&nbsp;: `, think: "Je crois que …" },
    kitchen: {
      answerHint: "Follow the arrow with that number and answer: “Il pose …”, “Il met …”.",
      askHint: "Ask: “Où est … maintenant ?” Check with your picture.",
      tiles: (it) => ["où est-ce que", "Bruno", it.verb, it.ding],
      buildHint: "Build the question from the tiles and put the blue verb in the right form. Write down A's answer.",
      answerExample: "Answer from your notes: “Il pose la casserole sur la plaque” becomes “La casserole est sur la plaque”.",
      keyHead: ["Part 1: where to?", "Part 2: être"],
    },
  },

  // The Tandembogen's phrases (from src/lib/partneruebungen/tandem.js).
  tandem: {
    choice: [
      { p1: "Numéro 1 : … Qu'est-ce qui est juste ?", p2: "Je crois que c'est : …" },
      { p1: "Moi, je pense que c'est : … Et toi ?", p2: "Ma réponse, c'est : …" },
      { p1: "Pardon, tu peux répéter, s'il te plaît ?", p2: "Numéro 2 : …" },
    ],
    questions: [
      { p1: "Numéro 1 : … ?", p2: "Attends … Je crois que : …" },
      { p1: "C'est juste ?", p2: "Je crois que oui. / Non, plutôt : …" },
      { p1: "Pardon, tu peux répéter, s'il te plaît ?", p2: "Numéro 2 : … ?" },
    ],
  },

  // The grammar sheet's "New version" bar (worksheet/version.js).
  versions: true,
});
